-- Add keywords column to concepts
ALTER TABLE concepts ADD COLUMN IF NOT EXISTS keywords text;

-- Add Travel Show Series standing idea
INSERT INTO standing_ideas (title, description, format, target_buyers, status)
VALUES (
  'Travel Show Series',
  'Meralta is looking to develop a travel format — we know we want to make it but need to find the right talent and angle. Could be adventure-led, food-adjacent, cultural immersion, or a strong singular POV host. Looking for talent and a hook that makes it distinct from what''s already on NatGeo/Netflix.',
  'ongoing_series',
  'NatGeo, Disney+, Netflix, Max',
  'active'
)
ON CONFLICT DO NOTHING;
