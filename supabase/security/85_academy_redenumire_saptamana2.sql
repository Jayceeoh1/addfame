-- 85 · Redenumește Lecția 2 în „Săptămâna 2 · Arta de a crea, de a convinge și de a te vinde”, ca să se potrivească cu „Săptămâna 1”.
-- Rulează în Supabase SQL Editor cu „Run without RLS”. Se poate rula de mai multe ori.

update public.academy_lessons set title = 'Săptămâna 2 · Arta de a crea, de a convinge și de a te vinde', updated_at = now() where title = 'Lecția 2 · Arta de a crea, de a convinge și de a te vinde';

select position, title from public.academy_lessons order by position;
