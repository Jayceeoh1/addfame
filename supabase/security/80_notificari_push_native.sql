-- 80. Notificări push native (aplicația iOS: APNs)
--
-- Aplicația de iPhone nu poate folosi Web Push (WKWebView nu îl suportă),
-- așa că primește tokenul APNs de la iOS și îl salvează aici.
-- Trimiterea se face din lib/push.ts, în același flux ca Web Push
-- (trigger SQL 24 -> /api/push/dispatch). Tabelul e accesat doar de
-- server, cu cheia de serviciu.

create table if not exists public.native_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null default 'ios' check (platform in ('ios', 'android')),
  token text not null unique,
  apns_env text check (apns_env in ('production', 'sandbox')),
  failure_count integer not null default 0,
  last_success_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists native_push_tokens_user_idx on public.native_push_tokens(user_id);

alter table public.native_push_tokens enable row level security;
-- Fără politici: nimeni nu citește/scrie din browser; doar serverul (service role).

select count(*) as tokenuri from public.native_push_tokens;
