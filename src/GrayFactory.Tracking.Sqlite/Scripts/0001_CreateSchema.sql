-- Tasks, tickets and the journal of their changes. The allowed states and transitions repeat TransitionRules of GrayFactory.Tracking.

-- The title is the key of a task; the external ID, when given, belongs to one task only.
-- Titles and external IDs are compared exactly, case included; NULL external IDs do not collide.
CREATE TABLE Tasks (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    ExternalId TEXT NULL UNIQUE CHECK (ExternalId IS NULL OR ExternalId <> ''),
    Title TEXT NOT NULL UNIQUE,
    -- SHA-256 hash of the session that claimed the task, as lowercase hexadecimal; NULL if the session was unknown.
    ClaimedInSessionId TEXT NULL
        CHECK (ClaimedInSessionId IS NULL OR (length(ClaimedInSessionId) = 64 AND ClaimedInSessionId NOT GLOB '*[^0-9a-f]*')),
    State TEXT NOT NULL CHECK (State IN ('NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW', 'DONE', 'CANCELLED')),
    Version INTEGER NOT NULL CHECK (Version >= 1),
    CreatedAt TEXT NOT NULL,
    UpdatedAt TEXT NOT NULL,
    -- A task gets the session hash when it is claimed; a new task has none.
    CHECK (State <> 'NEW' OR ClaimedInSessionId IS NULL)
);

-- Check every update because SQLite also exposes the integer primary key through rowid aliases.
CREATE TRIGGER Tasks_IdImmutable
BEFORE UPDATE ON Tasks
WHEN NEW.Id IS NOT OLD.Id
BEGIN
    SELECT RAISE(ABORT, 'The task ID cannot be changed.');
END;

-- The title and the external ID identify a task for its whole life, as the key fields of a ticket do.
CREATE TRIGGER Tasks_KeyFieldsImmutable
BEFORE UPDATE ON Tasks
WHEN NEW.Title IS NOT OLD.Title OR NEW.ExternalId IS NOT OLD.ExternalId
BEGIN
    SELECT RAISE(ABORT, 'The task title and external ID cannot be changed.');
END;

CREATE TRIGGER Tasks_StateTransition
BEFORE UPDATE OF State ON Tasks
WHEN NOT (
       (OLD.State = 'NEW' AND NEW.State IN ('IN_PROGRESS', 'CANCELLED'))
    OR (OLD.State = 'IN_PROGRESS' AND NEW.State IN ('PAUSED', 'BLOCKED', 'IN_REVIEW', 'CANCELLED'))
    OR (OLD.State IN ('PAUSED', 'BLOCKED') AND NEW.State IN ('IN_PROGRESS', 'CANCELLED'))
    OR (OLD.State = 'IN_REVIEW' AND NEW.State IN ('IN_PROGRESS', 'DONE', 'CANCELLED')))
BEGIN
    SELECT RAISE(ABORT, 'The task state transition is not allowed.');
END;

CREATE TRIGGER Tasks_ClaimedInSessionIdWrittenOnce
BEFORE UPDATE OF ClaimedInSessionId ON Tasks
WHEN NEW.ClaimedInSessionId IS NOT OLD.ClaimedInSessionId AND NOT (OLD.State = 'NEW' AND NEW.State = 'IN_PROGRESS')
BEGIN
    SELECT RAISE(ABORT, 'The session that claimed the task is written once, when the task is claimed.');
END;

CREATE TABLE Tickets (
    Number INTEGER PRIMARY KEY AUTOINCREMENT CHECK (Number BETWEEN 1 AND 9999),
    TaskId INTEGER NULL REFERENCES Tasks (Id),
    Role TEXT NOT NULL CHECK (Role IN ('ANALYST', 'CODER', 'TESTER', 'REVIEWER')),
    Title TEXT NOT NULL,
    State TEXT NOT NULL CHECK (State IN ('NEW', 'IN_PROGRESS', 'DONE', 'REJECTED', 'CANCELLED')),
    Outcome TEXT NULL,
    TicketPath TEXT NULL,
    -- SHA-256 hash of the session the ticket was created in, as lowercase hexadecimal; NULL if the session was unknown.
    CreatedInSessionId TEXT NULL
        CHECK (CreatedInSessionId IS NULL OR (length(CreatedInSessionId) = 64 AND CreatedInSessionId NOT GLOB '*[^0-9a-f]*')),
    Version INTEGER NOT NULL CHECK (Version >= 1),
    CreatedAt TEXT NOT NULL,
    UpdatedAt TEXT NOT NULL,
    -- The path is registered when the statement is published, which takes a new ticket into work. A new ticket has
    -- no path; a ticket in work or closed after work has one; a ticket cancelled while new may have none.
    CHECK (State <> 'NEW' OR TicketPath IS NULL),
    CHECK (State IN ('NEW', 'CANCELLED') OR TicketPath IS NOT NULL)
);

-- The task and the title are the key of a ticket for its whole life. A UNIQUE index treats NULLs as distinct,
-- so the tickets without a task get an index of their own.
CREATE UNIQUE INDEX Tickets_TaskIdTitle ON Tickets (TaskId, Title) WHERE TaskId IS NOT NULL;

CREATE UNIQUE INDEX Tickets_TitleWithoutTask ON Tickets (Title) WHERE TaskId IS NULL;

CREATE TRIGGER Tickets_StateTransition
BEFORE UPDATE OF State ON Tickets
WHEN NOT (
       (OLD.State = 'NEW' AND NEW.State IN ('IN_PROGRESS', 'CANCELLED'))
    OR (OLD.State = 'IN_PROGRESS' AND NEW.State IN ('DONE', 'REJECTED', 'CANCELLED')))
BEGIN
    SELECT RAISE(ABORT, 'The ticket state transition is not allowed.');
END;

CREATE TRIGGER Tickets_PathSetOnPublication
BEFORE UPDATE OF TicketPath ON Tickets
WHEN NEW.TicketPath IS NOT OLD.TicketPath AND NOT (OLD.TicketPath IS NULL AND OLD.State = 'NEW' AND NEW.State = 'IN_PROGRESS')
BEGIN
    SELECT RAISE(ABORT, 'The ticket path is set once, when the ticket is published.');
END;

CREATE TRIGGER Tickets_FixedFields
BEFORE UPDATE ON Tickets
WHEN NEW.Number IS NOT OLD.Number
    OR NEW.TaskId IS NOT OLD.TaskId
    OR NEW.Role IS NOT OLD.Role
    OR NEW.Title IS NOT OLD.Title
    OR NEW.CreatedInSessionId IS NOT OLD.CreatedInSessionId
    OR NEW.CreatedAt IS NOT OLD.CreatedAt
BEGIN
    SELECT RAISE(ABORT, 'Only the state, the outcome and, on publication, the path of a ticket change after it is created.');
END;

-- One line per executed change, written in the same transaction as the change and never deleted.
-- Id gives the order in which the commands ran; At is the UTC time of the change.
-- The state, version, outcome and path columns hold the entity before and after the change;
-- the "before" columns are empty for a created entity, outcome and path are empty for a task.
CREATE TABLE Journal (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    At TEXT NOT NULL,
    -- SHA-256 hash of the session the command came from, as lowercase hexadecimal; NULL if the session was unknown.
    SessionId TEXT NULL
        CHECK (SessionId IS NULL OR (length(SessionId) = 64 AND SessionId NOT GLOB '*[^0-9a-f]*')),
    Event TEXT NOT NULL CHECK (Event IN ('CREATED', 'CLAIMED', 'STATE_CHANGED', 'PUBLISHED')),
    Entity TEXT NOT NULL CHECK (Entity IN ('TASK', 'TICKET')),
    EntityKey INTEGER NOT NULL,
    StateBefore TEXT NULL,
    StateAfter TEXT NOT NULL,
    VersionBefore INTEGER NULL,
    VersionAfter INTEGER NOT NULL,
    Outcome TEXT NULL,
    TicketPath TEXT NULL
);
