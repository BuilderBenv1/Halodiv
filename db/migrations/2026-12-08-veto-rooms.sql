-- Map veto rooms (pick and ban before a series).
-- No public policies on purpose: every read and write goes through the
-- site's /api/veto routes, which enforce the pick and ban rules and use the
-- service-role key. The token columns hold hashes, never the tokens.

create table if not exists public.veto_rooms (
  code        text primary key,
  state       jsonb not null,
  version     integer not null default 0,
  host_token  text not null,
  guest_token text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.veto_rooms enable row level security;
