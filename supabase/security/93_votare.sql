-- 93. Votare publică (ex. „Creatorul anului 2026”): nominalizați aleși din admin, voturi confirmate pe email.
-- Un singur vot per email și per telefon (după normalizare). Doar serverul citește/scrie tabelele.
-- Se poate rula de mai multe ori.

CREATE TABLE IF NOT EXISTS public.awards (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  title          text NOT NULL,
  intro          text,
  ends_at        timestamptz NOT NULL,
  enabled        boolean NOT NULL DEFAULT false,
  show_results   boolean NOT NULL DEFAULT false,   -- false: scorurile rămân ascunse până la anunț
  prizes         jsonb NOT NULL DEFAULT '[]'::jsonb, -- [{place:1,label:"Gold",prize:"..."}]
  rules_url      text,
  announced_nominees_at timestamptz,
  announced_all_at      timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.award_nominees (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  award_id       uuid NOT NULL REFERENCES public.awards(id) ON DELETE CASCADE,
  influencer_id  uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  position       integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (award_id, influencer_id)
);

CREATE TABLE IF NOT EXISTS public.award_votes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  award_id       uuid NOT NULL REFERENCES public.awards(id) ON DELETE CASCADE,
  nominee_id     uuid NOT NULL REFERENCES public.award_nominees(id) ON DELETE CASCADE,
  email          text NOT NULL,          -- cum a fost scris (pentru admin)
  email_norm     text NOT NULL,          -- fără puncte/aliasuri, pentru unicitate
  phone_norm     text NOT NULL,          -- +407xxxxxxxx / +373xxxxxxxx
  ip             text,
  user_agent     text,
  token_hash     text,
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','void')),
  void_reason    text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  confirmed_at   timestamptz
);

-- un singur vot confirmat per email și per telefon, la fiecare votare
CREATE UNIQUE INDEX IF NOT EXISTS award_votes_one_email ON public.award_votes (award_id, email_norm) WHERE status = 'confirmed';
CREATE UNIQUE INDEX IF NOT EXISTS award_votes_one_phone ON public.award_votes (award_id, phone_norm) WHERE status = 'confirmed';
CREATE UNIQUE INDEX IF NOT EXISTS award_votes_token ON public.award_votes (token_hash) WHERE token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS award_votes_tally ON public.award_votes (award_id, nominee_id) WHERE status = 'confirmed';
CREATE INDEX IF NOT EXISTS award_votes_ip ON public.award_votes (award_id, ip);

ALTER TABLE public.awards         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.award_nominees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.award_votes    ENABLE ROW LEVEL SECURITY;
-- fără politici: doar serverul (service role) are acces; datele votanților (email, telefon) nu ies niciodată în browser
REVOKE ALL ON public.awards, public.award_nominees, public.award_votes FROM anon, authenticated;

-- prima votare, creată oprită; o pornești din Admin → Votare
INSERT INTO public.awards (slug, title, intro, ends_at, enabled, prizes)
VALUES ('creatorul-anului-2026', 'Creatorul anului 2026',
        '7 creatori nominalizați de echipa AddFame. Votează-l pe preferatul tău.',
        '2027-01-01 23:59:00+02', false,
        '[{"place":1,"label":"Gold","prize":""},{"place":2,"label":"Silver","prize":""},{"place":3,"label":"Bronze","prize":""}]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

SELECT id, slug, title, ends_at, enabled FROM public.awards;
