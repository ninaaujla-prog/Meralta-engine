CREATE TABLE IF NOT EXISTS buyer_intel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content text NOT NULL,
  source text,
  added_by uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE buyer_intel ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read buyer_intel"
  ON buyer_intel FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert buyer_intel"
  ON buyer_intel FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Users can delete their own buyer_intel"
  ON buyer_intel FOR DELETE TO authenticated USING (added_by = auth.uid());
