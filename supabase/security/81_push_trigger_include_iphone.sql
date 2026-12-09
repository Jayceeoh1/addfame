-- 81. Trigger-ul de push include și tokenurile de iPhone (SQL 80)
-- Înainte, af_dispatch_push trimitea notificarea la server doar dacă
-- utilizatorul avea un abonament Web Push (push_subscriptions).
CREATE OR REPLACE FUNCTION public.af_dispatch_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  ids    jsonb;
  url    text;
  secret text;
  n      int;
  i      int := 0;
  batch  jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(nr.id), '[]'::jsonb) INTO ids
  FROM new_rows nr
  WHERE EXISTS (SELECT 1 FROM public.push_subscriptions s WHERE s.user_id = nr.user_id)
     OR EXISTS (SELECT 1 FROM public.native_push_tokens t WHERE t.user_id = nr.user_id);

  n := jsonb_array_length(ids);
  IF n = 0 THEN RETURN NULL; END IF;

  SELECT value INTO url    FROM public.app_private_settings WHERE key = 'push_dispatch_url';
  SELECT value INTO secret FROM public.app_private_settings WHERE key = 'push_dispatch_secret';
  IF url IS NULL OR secret IS NULL THEN RETURN NULL; END IF;

  WHILE i < n LOOP
    SELECT jsonb_agg(e ORDER BY o) INTO batch
    FROM jsonb_array_elements(ids) WITH ORDINALITY AS t(e, o)
    WHERE o > i AND o <= i + 200;

    PERFORM net.http_post(
      url := url,
      body := jsonb_build_object('ids', batch),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret),
      timeout_milliseconds := 10000
    );
    i := i + 200;
  END LOOP;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'af_dispatch_push: %', SQLERRM;
  RETURN NULL;
END;
$function$;
