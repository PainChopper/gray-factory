-- The journal learns the changes it did not record: a return with the remark of the owner, a new title, a new
-- description, a link and its removal. SQLite cannot change a CHECK in place, so the table is built anew.
-- Detail keeps what the change replaced: RENAMED - the previous title; DESCRIBED - the previous description, NULL if
-- there was none; LINKED, UNLINKED - the link in words, for example '5 BLOCKS 9'. For RETURNED it is the remark and
-- below it the paths of its files, one per line. The other events have none.
CREATE TABLE JournalFull (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    At TEXT NOT NULL,
    SessionId TEXT NULL
        CHECK (SessionId IS NULL OR (length(SessionId) = 64 AND SessionId NOT GLOB '*[^0-9a-f]*')),
    Event TEXT NOT NULL CHECK (Event IN ('CREATED', 'STATE_CHANGED', 'PUBLISHED', 'RETURNED', 'RENAMED', 'DESCRIBED', 'LINKED', 'UNLINKED')),
    Entity TEXT NOT NULL CHECK (Entity IN ('TASK', 'TICKET')),
    EntityKey INTEGER NOT NULL,
    StateBefore TEXT NULL,
    StateAfter TEXT NOT NULL,
    Outcome TEXT NULL,
    TicketPath TEXT NULL,
    Client TEXT NULL
        CHECK (Client IS NULL OR (length(Client) BETWEEN 1 AND 64 AND Client NOT GLOB '*[^a-z0-9-]*')),
    Detail TEXT NULL,
    CHECK (Event <> 'RETURNED' OR (Entity = 'TASK' AND Detail IS NOT NULL))
);

-- SELECT * on purpose: on a journal that already has Detail the number of columns differs and the script fails
-- instead of losing the remarks.
INSERT INTO JournalFull SELECT *, NULL FROM Journal;

-- The new table continues the numbering of the old one, whether or not the copy above created a row for it.
DELETE FROM sqlite_sequence WHERE name = 'JournalFull';
INSERT INTO sqlite_sequence (name, seq) SELECT 'JournalFull', seq FROM sqlite_sequence WHERE name = 'Journal';

DROP TABLE Journal;
ALTER TABLE JournalFull RENAME TO Journal;
CREATE INDEX Journal_Entity_Id ON Journal (Entity, EntityKey, Id);
