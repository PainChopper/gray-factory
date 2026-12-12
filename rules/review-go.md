# Go for REVIEWER

The examples show possible risks, not ready-made findings: every risk must be backed by the code under review.

## Errors

- If a changed call returns `error`, trace how it is handled or passed up. For an ignored error, show the concrete consequence.
- Check whether `panic` and `recover` replace returning an ordinary error. Explain where the calling code loses the ability to handle the failure; do not treat `panic` by itself as a defect.
- If the calling code distinguishes errors by type or value, check whether the new wrapper preserves that distinction through `errors.Is` or `errors.As`.
- If production code chooses an action by the text of `err.Error()`, point out the dependent branch as a defect and suggest a check through `errors.Is`, `errors.As` or an explicit error code.
- If a function signals failure with an ordinary value (`""`, `0`, `nil`), check whether that value can be a valid result. If it is ambiguous, show where the calling code misinterprets the result, and suggest a separate `error` or `ok`.

Example risk for wrapping and text comparison (adapted from [the Go team's write-up on errors](https://go.dev/blog/go1.13-errors#whether-to-wrap)):

```go
var ErrNotFound = errors.New("not found")

func findUser(id string) error {
    if err := lookup(id); err != nil {
        return fmt.Errorf("lookup user: %v", err)
    }
    return nil
}

func responseCode(id string) int {
    err := findUser(id)
    if err == nil {
        return http.StatusOK
    }
    if err.Error() == ErrNotFound.Error() {
        return http.StatusNotFound
    }
    return http.StatusInternalServerError
}
```

Consequence: if `lookup` returns `ErrNotFound`, the wrapper keeps only the text `lookup user: not found`; the comparison fails, and the result is 500 instead of 404. The original error also becomes unavailable to `errors.Is`. Using `%v` by itself is not a defect if the calling code does not need the original error.

Example risk (adapted from [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments#in-band-errors)):

```go
func Lookup(m map[string]string, key string) string {
    return m[key]
}

func Found(m map[string]string, key string) bool {
    return Lookup(m, key) != ""
}
```

Consequence: an existing entry with an empty value will be taken as missing.

## Context and concurrency

- For a new request-dependent operation, check that `context.Context` is passed down to the called operations. If an existing context is replaced with `context.Background()`, point out where cancellation or the deadline is lost. For a new derived context, check that `cancel` is called.

Example risk (adapted from [the Go documentation on canceling operations](https://go.dev/doc/database/cancel-operations)):

```go
func firstUser(r *http.Request, db *sql.DB) (string, error) {
    var name string
    err := db.QueryRowContext(context.Background(), "SELECT name FROM users LIMIT 1").Scan(&name)
    return name, err
}
```

Consequence: cancellation of the incoming request will not reach the database query; the query may keep running after the client has gone.

- For a new goroutine, find its termination condition and its reaction to cancellation. Flag a path on which it waits on a channel forever or keeps working after the request has completed.

Example risk (adapted from [Go Concurrency Patterns](https://go.dev/blog/pipelines#stopping-short)):

```go
result := make(chan int)
go func() { result <- work() }()

select {
case value := <-result:
    use(value)
case <-ctx.Done():
    return
}
```

Consequence: if the request is canceled before the result is sent, nobody will receive from the channel, and the goroutine will block on the send forever.

- When several goroutines access mutable state, check synchronization and the copying of `sync` values that have already been used. The mere presence of package state or `sync.Once` is not a defect.

Example risk (adapted from [the `sync.Mutex` documentation](https://pkg.go.dev/sync#Mutex) and [Go maps](https://go.dev/blog/maps)):

```go
type Cache struct {
    mu   sync.Mutex
    data map[string]int
}

func (c Cache) Put(key string, n int) {
    c.mu.Lock()
    defer c.mu.Unlock()
    c.data[key] = n
}
```

Consequence: each call locks its own copy of the `Mutex` but writes to the shared `map`; concurrent writes remain unprotected.

## API and values

- When an exported API or interface changes, trace the calls and implementations, including the pointer and value method sets. Justify a finding with a concrete incompatibility.
- Check writes to a potentially `nil` map and the difference between `nil` and an empty slice where it changes the contract, for example `null` versus `[]` in JSON. Do not require a non-nil slice by default.
- If code creates a key, token or other secret, check the source of randomness: this requires `crypto/rand`, not `math/rand`.

## Resources

- For open files, HTTP response bodies and other `io.Closer` values, trace closing on all exit paths. If closing completes a write, check whether its error is lost.

## Database

- If Go code builds SQL, check that values from external input are passed as parameters. Dynamic table names, column names and sort order must be chosen from a limited set.
- For queries that return a set of rows, check the closing of `Rows`, `Scan` errors and `Rows.Err()`.
- If a query looks up a single row, check whether "not found" (`sql.ErrNoRows` for `database/sql`) is distinguished from a technical error where this changes behavior.
- If several dependent operations must be atomic, check that they run in a single transaction and that every branch reaches `Commit` or `Rollback`.

## Idiomatic style

- A justified finding from this section requires a fix and the result `CHANGES_REQUIRED`: show the location and the concrete benefit of the fix. Do not flag cosmetic trifles without a noticeable benefit.
- Suggest an early return on error when it noticeably clarifies the main path instead of deep nesting.
- For a new interface, find its consumer. If a concrete type is enough for the consumer, point out the unnecessary abstraction; if the interface is needed, assess whether it would be simpler to define it at the consumer.
- For a new package or exported name, check whether the combination `pkg.Name` is clear at the call site. Raise a finding about an unclear name or a repeated package name only if it hinders reading the code.
- For a new exported API, check whether the comments explain its purpose and the conditions that matter to the calling code, rather than just repeating the name.
- For a new type, check whether its zero value is usable. If initialization is needed, check whether the constructor or the mandatory usage condition is clear; do not require a usable zero value from every type.
- For new methods, check the choice of value receiver or pointer receiver: mutability, copying and the method set. Flag inconsistency only with a concrete consequence.

## Go tests

- Compare the changed behavior with the tests as text: flag specific untested branches, errors or edge cases without imposing a shape for the test.
- In changed tests, check for dependence on order, time, randomness and shared state.
- If a test compares the exact text of an error, check that it is the message itself that the test verifies. Otherwise suggest checking the fact of the error itself or its type/value.
