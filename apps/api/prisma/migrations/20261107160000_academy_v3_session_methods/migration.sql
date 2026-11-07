-- Academy v3: the three ways to study a lesson that the Session board's plan step offers.
-- Reference data only (no schema change); idempotent. Positions follow the six evidence-based methods.
INSERT INTO academy.study_methods (id, slug, name, best_for, how_to, position) VALUES
  ('0195f000-0000-7000-8000-000000000007','read-annotate','Read and annotate','best for first contact','Read the lesson and write margin notes as you go.',7),
  ('0195f000-0000-7000-8000-000000000008','listen','Listen (read aloud)','best away from a screen','Listen to the lesson with your browser''s built-in voice while you follow the page.',8),
  ('0195f000-0000-7000-8000-000000000009','practice-first','Practice first','best when you know some of it','Try the exercise before you read, then read to fill the gaps.',9)
ON CONFLICT (slug) DO NOTHING;
