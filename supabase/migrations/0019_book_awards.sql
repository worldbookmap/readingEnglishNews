-- Awards a book has won (부커상, 퓰리처상, …), labelled by the reader on the book page.
-- Run in the Supabase SQL editor BEFORE deploying the matching app code.

alter table articles add column if not exists awards text[] not null default '{}';  -- books only
