-- Deploy holds an immediate transaction for the entire upgrade, including the schema version.
-- Never reuse a user's task, even when its title is free because the task is closed.
WITH RECURSIVE Candidates (Suffix, Title) AS (
    VALUES (1, 'Тикеты до миграции')
    UNION ALL
    SELECT Suffix + 1, 'Тикеты до миграции (' || (Suffix + 1) || ')'
    FROM Candidates
    WHERE EXISTS (SELECT 1 FROM Tasks WHERE Tasks.Title = Candidates.Title)
)
INSERT INTO Tasks (Title, State, CreatedAt, UpdatedAt)
SELECT (SELECT Title FROM Candidates ORDER BY Suffix DESC LIMIT 1),
       CASE WHEN MAX(State IN ('NEW', 'IN_PROGRESS')) THEN 'IN_PROGRESS' ELSE 'DONE' END,
       MIN(CreatedAt), strftime('%Y-%m-%dT%H:%M:%f0000Z', 'now')
FROM Tickets
WHERE TaskId IS NULL
HAVING COUNT(*) > 0;

-- UPDATE leaves last_insert_rowid() pointing at the new task. With no unassigned tickets
-- the update changes no rows and the journal stays untouched.
UPDATE Tickets SET TaskId = last_insert_rowid() WHERE TaskId IS NULL;

INSERT INTO Journal (At, Event, Entity, EntityKey, StateAfter)
SELECT UpdatedAt, 'CREATED', 'TASK', Id, State
FROM Tasks WHERE Id = last_insert_rowid() AND changes() > 0;

CREATE TABLE TicketsRequired (
    Number INTEGER PRIMARY KEY AUTOINCREMENT CHECK (Number BETWEEN 1 AND 9999),
    TaskId INTEGER NOT NULL REFERENCES Tasks (Id),
    Role TEXT NOT NULL CHECK (Role IN ('ANALYST', 'CODER', 'TESTER', 'REVIEWER')),
    Name TEXT NOT NULL,
    State TEXT NOT NULL CHECK (State IN ('NEW', 'IN_PROGRESS', 'DONE', 'REJECTED', 'CANCELLED')),
    Outcome TEXT NULL,
    TicketPath TEXT NULL,
    CreatedAt TEXT NOT NULL,
    UpdatedAt TEXT NOT NULL,
    CreatedByClient TEXT NULL
        CHECK (CreatedByClient IS NULL OR (length(CreatedByClient) BETWEEN 1 AND 64 AND CreatedByClient NOT GLOB '*[^a-z0-9-]*')),
    CreatedInSessionId TEXT NULL
        CHECK (CreatedInSessionId IS NULL OR (length(CreatedInSessionId) = 64 AND CreatedInSessionId NOT GLOB '*[^0-9a-f]*')),
    CHECK (State <> 'NEW' OR TicketPath IS NULL),
    CHECK (State IN ('NEW', 'CANCELLED') OR TicketPath IS NOT NULL)
);

INSERT INTO TicketsRequired
SELECT Number, TaskId, Role, Name, State, Outcome, TicketPath, CreatedAt, UpdatedAt, CreatedByClient, CreatedInSessionId
FROM Tickets;

-- Numbers are never reused, also when the last tickets were deleted or the table is empty: the new table gets the
-- counter of the old one, whether or not the copy above created a row for it.
DELETE FROM sqlite_sequence WHERE name = 'TicketsRequired';
INSERT INTO sqlite_sequence (name, seq) SELECT 'TicketsRequired', seq FROM sqlite_sequence WHERE name = 'Tickets';

DROP TABLE Tickets;
ALTER TABLE TicketsRequired RENAME TO Tickets;
CREATE UNIQUE INDEX Tickets_TaskIdName ON Tickets (TaskId, Name) WHERE State IN ('NEW', 'IN_PROGRESS');
