-- 92. Piața (RO / MD) pe creatori, branduri și campanii — Etapa 1 Moldova.
-- Doar adaugă: o coloană nouă `market`, implicit 'RO'. Nu schimbă nimic din ce există.
-- Piața se deduce automat din câmpul „Țară” (care e text liber): orice conține „moldov” → MD, restul → RO.
-- Campania primește piața brandului la creare. Adminul poate schimba piața manual.
-- Se poate rula de mai multe ori.

CREATE OR REPLACE FUNCTION public.af_market_of(c text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN coalesce(c, '') ILIKE '%moldov%' THEN 'MD' ELSE 'RO' END
$$;

ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS market text NOT NULL DEFAULT 'RO';
ALTER TABLE public.brands      ADD COLUMN IF NOT EXISTS market text NOT NULL DEFAULT 'RO';
ALTER TABLE public.campaigns   ADD COLUMN IF NOT EXISTS market text NOT NULL DEFAULT 'RO';

DO $$ BEGIN
  ALTER TABLE public.influencers ADD CONSTRAINT influencers_market_chk CHECK (market IN ('RO','MD'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.brands ADD CONSTRAINT brands_market_chk CHECK (market IN ('RO','MD'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_market_chk CHECK (market IN ('RO','MD'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- creator / brand: piața urmează țara (la creare și când se schimbă țara)
CREATE OR REPLACE FUNCTION public.af_set_market_from_country()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.country IS DISTINCT FROM OLD.country THEN
    NEW.market := public.af_market_of(NEW.country);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS af_influencers_market ON public.influencers;
CREATE TRIGGER af_influencers_market BEFORE INSERT OR UPDATE OF country ON public.influencers
  FOR EACH ROW EXECUTE FUNCTION public.af_set_market_from_country();

DROP TRIGGER IF EXISTS af_brands_market ON public.brands;
CREATE TRIGGER af_brands_market BEFORE INSERT OR UPDATE OF country ON public.brands
  FOR EACH ROW EXECUTE FUNCTION public.af_set_market_from_country();

-- campanie: la creare ia piața brandului
CREATE OR REPLACE FUNCTION public.af_campaign_market()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.brand_id IS NOT NULL THEN
    NEW.market := coalesce((SELECT b.market FROM public.brands b WHERE b.id = NEW.brand_id), 'RO');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS af_campaigns_market ON public.campaigns;
CREATE TRIGGER af_campaigns_market BEFORE INSERT ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.af_campaign_market();

-- completare pentru ce există deja
UPDATE public.influencers SET market = public.af_market_of(country) WHERE market IS DISTINCT FROM public.af_market_of(country);
UPDATE public.brands      SET market = public.af_market_of(country) WHERE market IS DISTINCT FROM public.af_market_of(country);
UPDATE public.campaigns c SET market = b.market FROM public.brands b WHERE b.id = c.brand_id AND c.market IS DISTINCT FROM b.market;

CREATE INDEX IF NOT EXISTS influencers_market_idx ON public.influencers (market) WHERE market <> 'RO';
CREATE INDEX IF NOT EXISTS campaigns_market_idx   ON public.campaigns (market);

-- verificare
SELECT 'influencers' AS tabel, market, count(*) FROM public.influencers GROUP BY market
UNION ALL SELECT 'brands', market, count(*) FROM public.brands GROUP BY market
UNION ALL SELECT 'campaigns', market, count(*) FROM public.campaigns GROUP BY market
ORDER BY 1, 2;
