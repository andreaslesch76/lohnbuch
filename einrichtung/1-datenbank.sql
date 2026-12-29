-- Lohnbuch: Datenbank für Supabase
-- Einmal im Supabase-Dashboard unter "SQL Editor" einfügen und auf "Run" klicken.
-- Danach das Chef-Konto mit 2-chef-anlegen.sql freischalten.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------- Wer gehört zum Betrieb? Ohne Zeile hier sieht ein Konto nichts. ----------
create table if not exists public.mitglieder (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null check (length(trim(name)) between 1 and 80),
  rolle      text not null default 'ma' check (rolle in ('chef', 'ma')),
  aktiv      boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.einladungen (
  code       text primary key,
  name       text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  gueltig_bis timestamptz not null default now() + interval '14 days',
  benutzt_von uuid references auth.users(id) on delete set null,
  benutzt_am timestamptz
);

-- Rolle des angemeldeten Kontos; null = kein Mitglied oder gesperrt
create or replace function private.rolle() returns text
language sql stable security definer set search_path = '' as $$
  select rolle from public.mitglieder where user_id = auth.uid() and aktiv
$$;
revoke all on function private.rolle() from public;
grant execute on function private.rolle() to authenticated;

-- ---------- Daten ----------
create table if not exists public.stamm (          -- Kunden, Maschinen, Arbeiten, Firma, Schläge
  id         text primary key,
  art        text not null,
  data       jsonb not null default '{}',
  deleted    boolean not null default false,
  ts         bigint not null,
  updated_at timestamptz not null default now()
);
-- eigene Zeilen, damit eine ältere Datenbank beim erneuten Ausführen mitwächst
alter table public.stamm drop constraint if exists stamm_art_check;
alter table public.stamm add constraint stamm_art_check check (art in ('kunde', 'maschine', 'arbeit', 'firma', 'schlag'));
create table if not exists public.einsaetze (
  id         text primary key,
  user_id    uuid not null references public.mitglieder(user_id),
  data       jsonb not null,
  abgerechnet date,
  deleted    boolean not null default false,
  ts         bigint not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.notizen (
  id         text primary key,
  user_id    uuid not null references public.mitglieder(user_id),
  text       text not null default '' check (length(text) <= 2000),
  erledigt   boolean not null default false,
  deleted    boolean not null default false,
  ts         bigint not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.auftraege (      -- Tagesplanung, nur der Chef schreibt
  id         text primary key,
  user_id    uuid not null references public.mitglieder(user_id),
  data       jsonb not null,
  deleted    boolean not null default false,
  ts         bigint not null,
  updated_at timestamptz not null default now()
);
create index if not exists auftraege_user on public.auftraege (user_id, updated_at);
create index if not exists einsaetze_upd on public.einsaetze (updated_at);
create index if not exists einsaetze_user on public.einsaetze (user_id, updated_at);
create index if not exists notizen_user on public.notizen (user_id, updated_at);

-- Ältere Stände überschreiben keine neueren. Abgerechnetes ist für Mitarbeiter fest.
create or replace function private.wache() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.ts < old.ts then return old; end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;

create or replace function private.wache_einsatz() returns trigger
language plpgsql set search_path = '' as $$
declare chef boolean := coalesce(private.rolle() = 'chef', false);
begin
  if tg_op = 'UPDATE' then
    if new.ts < old.ts then return old; end if;
    if not chef then
      if old.abgerechnet is not null then return old; end if;
      new.user_id := old.user_id;
      new.abgerechnet := null;
    end if;
  elsif not chef then
    new.abgerechnet := null;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists wache on public.stamm;
create trigger wache before insert or update on public.stamm for each row execute function private.wache();
drop trigger if exists wache on public.notizen;
create trigger wache before insert or update on public.notizen for each row execute function private.wache();
drop trigger if exists wache on public.auftraege;
create trigger wache before insert or update on public.auftraege for each row execute function private.wache();
drop trigger if exists wache on public.einsaetze;
create trigger wache before insert or update on public.einsaetze for each row execute function private.wache_einsatz();

-- ---------- Zugriffsregeln ----------
alter table public.mitglieder  enable row level security;
alter table public.einladungen enable row level security;
alter table public.stamm       enable row level security;
alter table public.einsaetze   enable row level security;
alter table public.notizen     enable row level security;
alter table public.auftraege   enable row level security;

revoke all on public.mitglieder, public.einladungen, public.stamm, public.einsaetze, public.notizen, public.auftraege from anon, authenticated;
grant select on public.mitglieder, public.einladungen to authenticated;
grant update (name, aktiv) on public.mitglieder to authenticated;
grant delete on public.einladungen to authenticated;
grant select, insert, update on public.stamm, public.einsaetze, public.notizen, public.auftraege to authenticated;

drop policy if exists lesen on public.mitglieder;
create policy lesen on public.mitglieder for select to authenticated
  using (user_id = auth.uid() or (select private.rolle()) = 'chef');
drop policy if exists aendern on public.mitglieder;
create policy aendern on public.mitglieder for update to authenticated
  using ((select private.rolle()) = 'chef')
  with check ((select private.rolle()) = 'chef' and (user_id <> auth.uid() or aktiv)); -- sich selbst nicht aussperren

drop policy if exists lesen on public.einladungen;
create policy lesen on public.einladungen for select to authenticated using ((select private.rolle()) = 'chef');
drop policy if exists loeschen on public.einladungen;
create policy loeschen on public.einladungen for delete to authenticated using ((select private.rolle()) = 'chef');

drop policy if exists lesen on public.stamm;
create policy lesen on public.stamm for select to authenticated using ((select private.rolle()) is not null);
drop policy if exists anlegen on public.stamm;
create policy anlegen on public.stamm for insert to authenticated with check ((select private.rolle()) = 'chef');
drop policy if exists aendern on public.stamm;
create policy aendern on public.stamm for update to authenticated
  using ((select private.rolle()) = 'chef') with check ((select private.rolle()) = 'chef');

drop policy if exists lesen on public.einsaetze;
create policy lesen on public.einsaetze for select to authenticated
  using ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()));
drop policy if exists anlegen on public.einsaetze;
create policy anlegen on public.einsaetze for insert to authenticated
  with check ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()));
drop policy if exists aendern on public.einsaetze;
create policy aendern on public.einsaetze for update to authenticated
  using ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()))
  with check ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()));

drop policy if exists lesen on public.notizen;
create policy lesen on public.notizen for select to authenticated
  using ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()));
drop policy if exists anlegen on public.notizen;
create policy anlegen on public.notizen for insert to authenticated
  with check ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()));
drop policy if exists aendern on public.notizen;
create policy aendern on public.notizen for update to authenticated
  using ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()))
  with check ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()));

drop policy if exists lesen on public.auftraege;
create policy lesen on public.auftraege for select to authenticated
  using ((select private.rolle()) = 'chef' or ((select private.rolle()) = 'ma' and user_id = auth.uid()));
drop policy if exists anlegen on public.auftraege;
create policy anlegen on public.auftraege for insert to authenticated with check ((select private.rolle()) = 'chef');
drop policy if exists aendern on public.auftraege;
create policy aendern on public.auftraege for update to authenticated
  using ((select private.rolle()) = 'chef') with check ((select private.rolle()) = 'chef');

-- ---------- Einladungen ----------
create or replace function public.einladung_anlegen(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if private.rolle() is distinct from 'chef' then raise exception 'Nur der Chef darf einladen.'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.einladungen (code, name) values (c, trim(p_name));
  return c;
end $$;

create or replace function public.einladung_einloesen(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.einladungen;
begin
  if auth.uid() is null then raise exception 'Bitte zuerst anmelden.'; end if;
  if exists (select 1 from public.mitglieder where user_id = auth.uid()) then
    raise exception 'Dieses Konto gehört schon zum Betrieb.';
  end if;
  select * into e from public.einladungen
    where code = upper(regexp_replace(p_code, '[^0-9A-Za-z]', '', 'g')) for update;
  if not found or e.benutzt_am is not null or e.gueltig_bis < now() then
    raise exception 'Der Einladungscode ist falsch, abgelaufen oder schon benutzt.';
  end if;
  insert into public.mitglieder (user_id, name) values (auth.uid(), e.name);
  update public.einladungen set benutzt_von = auth.uid(), benutzt_am = now() where code = e.code;
end $$;

revoke all on function public.einladung_anlegen(text), public.einladung_einloesen(text) from public, anon;
grant execute on function public.einladung_anlegen(text), public.einladung_einloesen(text) to authenticated;
