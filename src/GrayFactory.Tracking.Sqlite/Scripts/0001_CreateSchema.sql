-- Tasks, tickets and the journal of their changes. The schema checks the values the model allows; the transitions
-- between states are the rules of GrayFactory.Tracking alone.

-- The title is the key of a task while it is not closed, compared exactly, case included. The external ID, when given,
-- is a plain field: it is set when the task is created and may repeat.
CREATE TABLE Tasks (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    ExternalId TEXT NULL CHECK (ExternalId IS NULL OR ExternalId <> ''),
    Title TEXT NOT NULL,
    -- SHA-256 hash of the session that took the task into work, as lowercase hexadecimal; NULL if the session was unknown.
    ClaimedInSessionId TEXT NULL
        CHECK (ClaimedInSessionId IS NULL OR (length(ClaimedInSessionId) = 64 AND ClaimedInSessionId NOT GLOB '*[^0-9a-f]*')),
    State TEXT NOT NULL CHECK (State IN ('NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW', 'DONE', 'CANCELLED')),
    CreatedAt TEXT NOT NULL,
    UpdatedAt TEXT NOT NULL,
    -- A task gets the session hash when it is taken into work; a new task has none.
    CHECK (State <> 'NEW' OR ClaimedInSessionId IS NULL)
);

-- Two tasks that are not closed cannot share a title, and closed tasks (DONE, CANCELLED) may repeat it.
CREATE UNIQUE INDEX Tasks_OpenTitle ON Tasks (Title) WHERE State NOT IN ('DONE', 'CANCELLED');

CREATE TABLE Tickets (
    Number INTEGER PRIMARY KEY AUTOINCREMENT CHECK (Number BETWEEN 1 AND 9999),
    TaskId INTEGER NULL REFERENCES Tasks (Id),
    Role TEXT NOT NULL CHECK (Role IN ('ANALYST', 'CODER', 'TESTER', 'REVIEWER')),
    -- Short name of the ticket, the last part of its file name; the core checks its form.
    Name TEXT NOT NULL,
    State TEXT NOT NULL CHECK (State IN ('NEW', 'IN_PROGRESS', 'DONE', 'REJECTED', 'CANCELLED')),
    Outcome TEXT NULL,
    TicketPath TEXT NULL,
    CreatedAt TEXT NOT NULL,
    UpdatedAt TEXT NOT NULL,
    -- The path is registered when the statement is published, which takes a new ticket into work. A new ticket has
    -- no path; a ticket in work or closed after work has one; a ticket cancelled while new may have none.
    CHECK (State <> 'NEW' OR TicketPath IS NULL),
    CHECK (State IN ('NEW', 'CANCELLED') OR TicketPath IS NOT NULL)
);

-- The task and the name are the key of a ticket while it is not closed: two tickets that are NEW or IN_PROGRESS cannot
-- share a name in one task, and closed tickets may repeat it. A UNIQUE index treats NULLs as distinct, so the tickets
-- without a task get an index of their own.
CREATE UNIQUE INDEX Tickets_TaskIdName ON Tickets (TaskId, Name) WHERE TaskId IS NOT NULL AND State IN ('NEW', 'IN_PROGRESS');

CREATE UNIQUE INDEX Tickets_NameWithoutTask ON Tickets (Name) WHERE TaskId IS NULL AND State IN ('NEW', 'IN_PROGRESS');

-- One line per executed change, written in the same transaction as the change and never deleted.
-- Id gives the order in which the commands ran; At is the UTC time of the change.
-- The state, outcome and path columns hold the entity after the change; StateBefore is empty for a created entity,
-- outcome and path are empty for a task.
CREATE TABLE Journal (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    At TEXT NOT NULL,
    -- SHA-256 hash of the session the command came from, as lowercase hexadecimal; NULL if the session was unknown.
    SessionId TEXT NULL
        CHECK (SessionId IS NULL OR (length(SessionId) = 64 AND SessionId NOT GLOB '*[^0-9a-f]*')),
    Event TEXT NOT NULL CHECK (Event IN ('CREATED', 'STATE_CHANGED', 'PUBLISHED')),
    Entity TEXT NOT NULL CHECK (Entity IN ('TASK', 'TICKET')),
    EntityKey INTEGER NOT NULL,
    StateBefore TEXT NULL,
    StateAfter TEXT NOT NULL,
    Outcome TEXT NULL,
    TicketPath TEXT NULL
);
