-- Existing tasks keep a NULL description: nothing is filled in after the fact. The core limits the length.
ALTER TABLE Tasks ADD COLUMN Description TEXT NULL CHECK (Description IS NULL OR Description <> '');

-- BLOCKS: FromTaskId must be closed before ToTaskId may start. RELATED has no direction: the smaller number is stored first.
CREATE TABLE TaskLinks (
    Kind TEXT NOT NULL CHECK (Kind IN ('BLOCKS', 'RELATED')),
    FromTaskId INTEGER NOT NULL REFERENCES Tasks (Id),
    ToTaskId INTEGER NOT NULL REFERENCES Tasks (Id),
    CHECK (FromTaskId <> ToTaskId),
    CHECK (Kind <> 'RELATED' OR FromTaskId < ToTaskId)
);

-- One link per pair of tasks, whatever its kind and direction. Longer cycles of BLOCKS are refused by the core alone.
CREATE UNIQUE INDEX TaskLinks_Pair ON TaskLinks (min(FromTaskId, ToTaskId), max(FromTaskId, ToTaskId));
