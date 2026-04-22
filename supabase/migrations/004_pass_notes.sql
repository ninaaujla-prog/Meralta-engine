-- Add pass_note to concepts so team feedback on passed/shelved concepts can inform future generation
ALTER TABLE concepts ADD COLUMN IF NOT EXISTS pass_note text;
