-- 94. Campanii „doar creatori cu Instagram conectat”: bifă per campanie, implicit oprită.
-- Doar adaugă o coloană; campaniile existente rămân neschimbate. Se poate rula de mai multe ori.
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS require_ig_connected boolean NOT NULL DEFAULT false;

-- Pornește regula pentru campaniile Sezamo și AddFame goes to Moldova (scoate rândul dacă nu vrei):
UPDATE public.campaigns SET require_ig_connected = true
 WHERE status IN ('ACTIVE','PENDING','DRAFT')
   AND (title ILIKE '%Sezamo%' OR title ILIKE '%goes to Moldova%');

SELECT id, title, status, require_ig_connected FROM public.campaigns WHERE require_ig_connected ORDER BY created_at DESC;
