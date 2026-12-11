-- 83 · AddFame Academy: „Asistentul tău virtual” (feedback AI la clipuri, pentru Academy Members).
-- Fiecare rând = o analiză (1 credit). Creditele lunii = 15 minus analizele din luna curentă.
-- Rulează în Supabase SQL Editor cu „Run without RLS”. Se poate rula de mai multe ori.

create table if not exists public.academy_ai_feedback (
  id uuid primary key default gen_random_uuid(),
  influencer_id uuid not null references public.influencers(id) on delete cascade,
  created_at timestamptz not null default now(),
  goal text,
  platform text,
  script text,
  score int,
  result jsonb not null,
  thumb text
);

create index if not exists academy_ai_feedback_inf_created on public.academy_ai_feedback (influencer_id, created_at desc);

-- Doar serverul (cheia de service) citește și scrie; creatorii nu au acces direct la tabel.
alter table public.academy_ai_feedback enable row level security;

notify pgrst, 'reload schema';

select 'academy_ai_feedback' as tabel, count(*) as analize from public.academy_ai_feedback;
