ALTER TABLE Tasks ADD COLUMN CreatedByClient TEXT NULL
    CHECK (CreatedByClient IS NULL OR (length(CreatedByClient) BETWEEN 1 AND 64 AND CreatedByClient NOT GLOB '*[^a-z0-9-]*'));
ALTER TABLE Tasks ADD COLUMN CreatedInSessionId TEXT NULL
    CHECK (CreatedInSessionId IS NULL OR (length(CreatedInSessionId) = 64 AND CreatedInSessionId NOT GLOB '*[^0-9a-f]*'));
ALTER TABLE Tasks ADD COLUMN ClaimedByClient TEXT NULL
    CHECK (ClaimedByClient IS NULL OR (length(ClaimedByClient) BETWEEN 1 AND 64 AND ClaimedByClient NOT GLOB '*[^a-z0-9-]*'));
ALTER TABLE Journal ADD COLUMN Client TEXT NULL
    CHECK (Client IS NULL OR (length(Client) BETWEEN 1 AND 64 AND Client NOT GLOB '*[^a-z0-9-]*'));
CREATE INDEX IF NOT EXISTS Journal_Entity_Id ON Journal (Entity, EntityKey, Id);
