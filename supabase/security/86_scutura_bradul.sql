-- 86. Eveniment de iarnă „Scutură bradul” (15–21 decembrie 2026).
-- O scuturare pe zi (ora României) per influencer; cadou de 5–35 puncte, +25 bonus în ultima zi pentru cine a scuturat în toate cele 7 zile.
-- Doar serverul citește/scrie tabela. Se poate rula de mai multe ori.

CREATE TABLE IF NOT EXISTS public.tree_shakes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id  uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  day            date NOT NULL,
  points         integer NOT NULL DEFAULT 0 CHECK (points BETWEEN 0 AND 100),
  bonus          integer NOT NULL DEFAULT 0 CHECK (bonus BETWEEN 0 AND 100),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (influencer_id, day)
);
CREATE INDEX IF NOT EXISTS tree_shakes_day ON public.tree_shakes (day);

ALTER TABLE public.tree_shakes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tree_shakes FROM PUBLIC, anon, authenticated;

-- pornește evenimentul cu datele lui (se poate opri din Admin → Puncte)
INSERT INTO public.platform_settings (key, value, label, description, updated_at)
VALUES ('shake_tree', '{"enabled": true, "start": "2026-12-15", "end": "2026-12-21"}'::jsonb, 'Scutură bradul',
        'Eveniment de iarnă: o scuturare pe zi, cadou de 5–35 puncte, +25 pentru 7 din 7', now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

-- quiz-ul de 1 Decembrie s-a încheiat
UPDATE public.platform_settings SET value = '{"enabled": false}'::jsonb, updated_at = now() WHERE key = 'quiz_1dec';

NOTIFY pgrst, 'reload schema';
SELECT 'OK — Scutură bradul' AS rezultat;
