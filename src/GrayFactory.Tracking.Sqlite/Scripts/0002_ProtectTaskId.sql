-- Check every update because SQLite also exposes the integer primary key through rowid aliases.
CREATE TRIGGER Tasks_IdImmutable
BEFORE UPDATE ON Tasks
WHEN NEW.Id IS NOT OLD.Id
BEGIN
    SELECT RAISE(ABORT, 'The task ID cannot be changed.');
END;
