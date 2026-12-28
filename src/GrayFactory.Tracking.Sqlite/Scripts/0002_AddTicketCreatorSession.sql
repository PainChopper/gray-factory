ALTER TABLE Tickets ADD COLUMN CreatedByClient TEXT NULL
    CHECK (CreatedByClient IS NULL OR (length(CreatedByClient) BETWEEN 1 AND 64 AND CreatedByClient NOT GLOB '*[^a-z0-9-]*'));
ALTER TABLE Tickets ADD COLUMN CreatedInSessionId TEXT NULL
    CHECK (CreatedInSessionId IS NULL OR (length(CreatedInSessionId) = 64 AND CreatedInSessionId NOT GLOB '*[^0-9a-f]*'));
