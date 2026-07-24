-- Clean slate: delete all weeks, which will cascade-delete all corrupted days and recordings
DELETE FROM weeks;
