-- 96 · Statistici automate pentru raportul brandului
--   • Instagram: vizualizări, reach, salvări, share-uri (permisiunea instagram_business_manage_insights)
--   • TikTok: sursa „tiktok” în post_metrics (vizualizări, like-uri, comentarii, share-uri din Display API)
-- Se poate rula de mai multe ori.

ALTER TABLE public.instagram_media
  ADD COLUMN IF NOT EXISTS views       bigint,
  ADD COLUMN IF NOT EXISTS reach       bigint,
  ADD COLUMN IF NOT EXISTS saves       bigint,
  ADD COLUMN IF NOT EXISTS shares      bigint,
  ADD COLUMN IF NOT EXISTS insights_at timestamptz;

-- post_metrics.source: dacă există o regulă (CHECK) care permite doar anumite surse, o refacem cu „tiktok” inclus.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.post_metrics'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%source%'
  LOOP
    EXECUTE format('ALTER TABLE public.post_metrics DROP CONSTRAINT %I', r.conname);
  END LOOP;
  ALTER TABLE public.post_metrics ADD CONSTRAINT post_metrics_source_check
    CHECK (source IN ('instagram', 'youtube', 'tiktok', 'creator', 'pending', 'admin')) NOT VALID;
END $$;

-- verificare
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'instagram_media' AND column_name IN ('views','reach','saves','shares','insights_at');
