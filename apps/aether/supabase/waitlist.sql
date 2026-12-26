-- Aether waitlist. Paste this into Supabase: SQL Editor > New query > Run.
-- The app can only ADD rows. Nobody can read the list with the public key;
-- you read it in the Supabase dashboard (Table Editor > waitlist).
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null unique check (char_length(email) between 5 and 254 and email like '%_@_%._%'),
  sign text check (sign in ('Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces')),
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;

drop policy if exists "anyone can join" on public.waitlist;
create policy "anyone can join" on public.waitlist
  for insert to anon with check (true);
-- Newer projects don't grant table access to the public key by default.
-- Allow adding rows only (no reading, changing or deleting).
grant insert on table public.waitlist to anon;
-- No select, update or delete policies: the public key can't read or change rows.
