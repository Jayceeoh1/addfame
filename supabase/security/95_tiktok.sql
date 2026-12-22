-- 95. TikTok (Login Kit + Display API): conectarea contului TikTok al creatorului.
-- Doar adaugă coloane și tabele noi. Tokenurile stau într-un tabel fără acces din browser.
-- Se poate rula de mai multe ori.

ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tiktok_connected   boolean NOT NULL DEFAULT false;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tiktok_open_id     text;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tiktok_handle      text;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tt_followers       integer;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tt_likes           bigint;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tt_videos_count    integer;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tt_avatar          text;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tt_profile_url     text;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tt_is_verified     boolean;
ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS tt_last_sync       timestamptz;

-- un cont TikTok poate fi legat de un singur profil AddFame
CREATE UNIQUE INDEX IF NOT EXISTS influencers_tiktok_open_id_uniq ON public.influencers (tiktok_open_id) WHERE tiktok_open_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.tiktok_private (
  influencer_id   uuid PRIMARY KEY REFERENCES public.influencers(id) ON DELETE CASCADE,
  open_id         text,
  access_token    text NOT NULL,
  refresh_token   text,
  token_expires   timestamptz,
  refresh_expires timestamptz,
  scope           text,
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tiktok_media (
  influencer_id   uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  video_id        text NOT NULL,
  title           text,
  cover_image_url text,
  share_url       text,
  view_count      bigint,
  like_count      bigint,
  comment_count   bigint,
  share_count     bigint,
  posted_at       timestamptz,
  synced_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (influencer_id, video_id)
);
CREATE INDEX IF NOT EXISTS tiktok_media_recent ON public.tiktok_media (influencer_id, posted_at DESC);

ALTER TABLE public.tiktok_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tiktok_media   ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tiktok_private, public.tiktok_media FROM anon, authenticated;

SELECT count(*) FILTER (WHERE tiktok_connected) AS tiktok_conectati FROM public.influencers;
