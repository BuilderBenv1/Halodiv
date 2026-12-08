-- Editable page text for the public site.
-- One row per text slot (see lib/content-slots.js). A slot with no row uses
-- the default written in the code.
--
-- Everyone can read it (the pages need to). Nobody can write to it with the
-- public key: changes go through /api/admin/content, which checks the admin
-- sign-in and writes with the service-role key.

create table if not exists public.site_content (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

drop policy if exists "Site content is readable by everyone" on public.site_content;
create policy "Site content is readable by everyone"
  on public.site_content for select
  using (true);
