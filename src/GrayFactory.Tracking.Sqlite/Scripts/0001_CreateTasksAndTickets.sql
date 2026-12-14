-- Tasks and tickets. The allowed states and transitions repeat TransitionRules of GrayFactory.Tracking.

CREATE TABLE Tasks (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    ExternalId TEXT NULL,
    Title TEXT NOT NULL,
    LeadName TEXT NULL,
    State TEXT NOT NULL CHECK (State IN ('NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW', 'DONE', 'CANCELLED')),
    Version INTEGER NOT NULL CHECK (Version >= 1),
    CreatedAt TEXT NOT NULL,
    UpdatedAt TEXT NOT NULL,
    -- A task gets its lead when it is claimed; a new task has none, and only a task cancelled before claiming stays without one.
    CHECK (State <> 'NEW' OR LeadName IS NULL),
    CHECK (State IN ('NEW', 'CANCELLED') OR LeadName IS NOT NULL)
);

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

CREATE TRIGGER Tasks_LeadNameWrittenOnce
BEFORE UPDATE OF LeadName ON Tasks
WHEN NEW.LeadName IS NOT OLD.LeadName AND NOT (OLD.State = 'NEW' AND NEW.State = 'IN_PROGRESS')
BEGIN
    SELECT RAISE(ABORT, 'The task lead is written once, when the task is claimed.');
END;

CREATE TABLE Tickets (
    Number INTEGER PRIMARY KEY AUTOINCREMENT CHECK (Number BETWEEN 1 AND 9999),
    TaskId INTEGER NULL REFERENCES Tasks (Id),
    Role TEXT NOT NULL CHECK (Role IN ('ANALYST', 'CODER', 'TESTER', 'REVIEWER')),
    Title TEXT NOT NULL,
    State TEXT NOT NULL CHECK (State IN ('NEW', 'IN_PROGRESS', 'DONE', 'REJECTED', 'CANCELLED')),
    Outcome TEXT NULL,
    TicketPath TEXT NOT NULL,
    Version INTEGER NOT NULL CHECK (Version >= 1),
    CreatedAt TEXT NOT NULL,
    UpdatedAt TEXT NOT NULL
);

CREATE TRIGGER Tickets_StateTransition
BEFORE UPDATE OF State ON Tickets
WHEN NOT (
       (OLD.State = 'NEW' AND NEW.State IN ('IN_PROGRESS', 'CANCELLED'))
    OR (OLD.State = 'IN_PROGRESS' AND NEW.State IN ('DONE', 'REJECTED', 'CANCELLED')))
BEGIN
    SELECT RAISE(ABORT, 'The ticket state transition is not allowed.');
END;

CREATE TRIGGER Tickets_FixedFields
BEFORE UPDATE ON Tickets
WHEN NEW.Number IS NOT OLD.Number
    OR NEW.TaskId IS NOT OLD.TaskId
    OR NEW.Role IS NOT OLD.Role
    OR NEW.Title IS NOT OLD.Title
    OR NEW.TicketPath IS NOT OLD.TicketPath
    OR NEW.CreatedAt IS NOT OLD.CreatedAt
BEGIN
    SELECT RAISE(ABORT, 'Only the state and the outcome of a ticket change after it is created.');
END;
