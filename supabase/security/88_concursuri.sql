-- 88. Concursuri sezoniere reutilizabile (Christmas Race, Valentine's, Easter Egg Hunt, ...).
-- Un concurs are perioadă, temă, premii și misiuni configurabile din Admin → Concursuri.
-- Punctele de concurs sunt SEPARATE de Creator Score. Doar serverul citește/scrie tabelele.
-- Se poate rula de mai multe ori.

CREATE TABLE IF NOT EXISTS public.challenges (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  theme       text NOT NULL DEFAULT 'christmas',
  starts_on   date NOT NULL,
  ends_on     date NOT NULL,
  enabled     boolean NOT NULL DEFAULT false,
  top_n       integer NOT NULL DEFAULT 20 CHECK (top_n BETWEEN 3 AND 100),
  prizes      jsonb NOT NULL DEFAULT '[]'::jsonb,
  rules_url   text,
  intro       text,
  test_emails text[] NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);

CREATE TABLE IF NOT EXISTS public.challenge_missions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id  uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  key           text NOT NULL,
  title         text NOT NULL,
  description   text,
  points        integer NOT NULL DEFAULT 0 CHECK (points BETWEEN 0 AND 10000),
  points_max    integer CHECK (points_max IS NULL OR points_max BETWEEN 0 AND 10000),
  daily_limit   integer CHECK (daily_limit IS NULL OR daily_limit > 0),
  total_limit   integer CHECK (total_limit IS NULL OR total_limit > 0),
  enabled       boolean NOT NULL DEFAULT true,
  sort          integer NOT NULL DEFAULT 0,
  UNIQUE (challenge_id, key)
);

-- registrul punctelor; ref face fiecare câștig unic (ziua, colaborarea, brandul, ...)
CREATE TABLE IF NOT EXISTS public.challenge_points (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id   uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  influencer_id  uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  mission        text NOT NULL,
  points         integer NOT NULL DEFAULT 0,
  day            date NOT NULL,
  ref            text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, influencer_id, mission, ref)
);
CREATE INDEX IF NOT EXISTS challenge_points_board ON public.challenge_points (challenge_id, influencer_id);
CREATE INDEX IF NOT EXISTS challenge_points_day ON public.challenge_points (challenge_id, influencer_id, mission, day);

CREATE TABLE IF NOT EXISTS public.challenge_quiz (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id  uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  day           date NOT NULL,
  question      text NOT NULL,
  options       jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct       integer NOT NULL DEFAULT 0,
  explanation   text,
  UNIQUE (challenge_id, day)
);

CREATE TABLE IF NOT EXISTS public.challenge_bans (
  challenge_id   uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  influencer_id  uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  reason         text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, influencer_id)
);

-- notificările trimise (ca să nu trimitem „te-a depășit” de mai multe ori pe zi)
CREATE TABLE IF NOT EXISTS public.challenge_notices (
  challenge_id   uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  influencer_id  uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  kind           text NOT NULL,
  day            date NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, influencer_id, kind, day)
);

-- pentru teste: un concurs oprit e vizibil doar conturilor din test_emails
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS test_emails text[] NOT NULL DEFAULT '{}';

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['challenges','challenge_missions','challenge_points','challenge_quiz','challenge_bans','challenge_notices'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
  END LOOP;
END $$;

-- clasamentul: totalul pe influencer, fără cei descalificați
CREATE OR REPLACE FUNCTION public.challenge_board(p_challenge uuid, p_limit integer DEFAULT 20)
RETURNS TABLE (influencer_id uuid, name text, avatar text, points bigint, last_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.influencer_id, i.name, i.avatar, sum(p.points)::bigint AS points, max(p.created_at) AS last_at
  FROM challenge_points p
  JOIN influencers i ON i.id = p.influencer_id
  WHERE p.challenge_id = p_challenge
    AND NOT EXISTS (SELECT 1 FROM challenge_bans b WHERE b.challenge_id = p_challenge AND b.influencer_id = p.influencer_id)
  GROUP BY p.influencer_id, i.name, i.avatar
  HAVING sum(p.points) > 0
  ORDER BY sum(p.points) DESC, max(p.created_at) ASC
  LIMIT greatest(1, least(p_limit, 500));
$$;
REVOKE ALL ON FUNCTION public.challenge_board(uuid, integer) FROM PUBLIC, anon, authenticated;

-- poziția unui influencer (1 = primul) și totalul lui
CREATE OR REPLACE FUNCTION public.challenge_rank(p_challenge uuid, p_influencer uuid)
RETURNS TABLE (points bigint, rank bigint, players bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH t AS (
    SELECT p.influencer_id, sum(p.points) AS pts, max(p.created_at) AS last_at
    FROM challenge_points p
    WHERE p.challenge_id = p_challenge
      AND NOT EXISTS (SELECT 1 FROM challenge_bans b WHERE b.challenge_id = p_challenge AND b.influencer_id = p.influencer_id)
    GROUP BY p.influencer_id HAVING sum(p.points) > 0
  ), me AS (SELECT pts, last_at FROM t WHERE influencer_id = p_influencer)
  SELECT coalesce((SELECT pts FROM me), 0)::bigint,
         CASE WHEN EXISTS (SELECT 1 FROM me)
              THEN (SELECT count(*) + 1 FROM t, me WHERE t.pts > me.pts OR (t.pts = me.pts AND t.last_at < me.last_at))
              ELSE NULL END::bigint,
         (SELECT count(*) FROM t)::bigint;
$$;
REVOKE ALL ON FUNCTION public.challenge_rank(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Christmas Race 2026 (22 decembrie – 6 ianuarie), OPRIT până îl pornești din Admin → Concursuri; misiunile se pot modifica din admin
INSERT INTO public.challenges (slug, name, theme, starts_on, ends_on, enabled, top_n, intro, prizes)
VALUES ('christmas-race-2026', 'Christmas Race', 'christmas', '2026-12-22', '2027-01-06', false, 20,
        'Adună puncte în fiecare zi de sărbători. Primii 5 din clasament câștigă câte un parfum!',
        '[{"place":1,"title":"Parfum"},{"place":2,"title":"Parfum"},{"place":3,"title":"Parfum"},{"place":4,"title":"Parfum"},{"place":5,"title":"Parfum"}]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.challenge_missions (challenge_id, key, title, description, points, points_max, daily_limit, total_limit, sort)
SELECT c.id, m.key, m.title, m.description, m.points, m.points_max, m.daily_limit, m.total_limit, m.sort
FROM public.challenges c,
(VALUES
  ('daily_open',     'Intră în aplicație',            'Deschide AddFame în fiecare zi',                                   10,  NULL, 1,    NULL, 10),
  ('daily_gift',     'Cadoul zilei',                  'Deschide cadoul virtual de azi',                                   5,   30,   1,    NULL, 20),
  ('streak7',        '7 zile la rând',                'Intră în aplicație 7 zile consecutiv',                             50,  NULL, NULL, 2,    30),
  ('quiz',           'Întrebarea zilei',              'Răspunde corect la întrebarea despre influencer marketing',       15,  NULL, 1,    NULL, 40),
  ('hidden_item',    'Globul ascuns',                 'Găsește globul ascuns undeva în aplicație',                        20,  NULL, 1,    NULL, 50),
  ('runner',         'Prinde spiridușul',             'Apasă pe spiridușul care aleargă pe ecran',                        15,  NULL, 3,    NULL, 60),
  ('golden_runner',  'Spiridușul de aur',             'Apare foarte rar. Prinde-l o singură dată în concurs',            100, NULL, NULL, 1,    70),
  ('ref_influencer', 'Invită un creator',             'Prietenul se înscrie cu linkul tău, își confirmă emailul, își completează profilul și intră în aplicație', 50, NULL, NULL, NULL, 80),
  ('ref_brand',      'Invită un brand',               'Brandul se înscrie cu linkul tău de brand și e verificat',         100, NULL, NULL, NULL, 90),
  ('ref_brand_paid', 'Brandul invitat lansează o campanie', 'Brandul adus de tine plătește și lansează o campanie',       500, NULL, NULL, NULL, 100),
  ('collab_done',    'Campanie finalizată',           'Finalizează o colaborare aprobată de brand',                       50,  NULL, NULL, NULL, 110)
) AS m(key, title, description, points, points_max, daily_limit, total_limit, sort)
WHERE c.slug = 'christmas-race-2026'
ON CONFLICT (challenge_id, key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
SELECT 'OK — concursuri (Christmas Race)' AS rezultat;
