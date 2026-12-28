-- Schaltet das Chef-Konto frei.
-- Vorher: In Supabase unter Authentication > Users > "Add user" das Konto des Chefs anlegen
-- (E-Mail und Passwort gibt der Chef selbst ein, "Auto Confirm User" ankreuzen).
-- Dann hier E-Mail und Name eintragen und auf "Run" klicken.
-- Diese Datei mit echter E-Mail-Adresse NICHT auf GitHub hochladen.

do $$
declare
  chef_mail text := 'HIER-DIE-E-MAIL';
  chef_name text := 'HIER-DER-NAME';
  uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(trim(chef_mail));
  if uid is null then
    raise exception 'Kein Konto mit dieser E-Mail gefunden. Bitte zuerst unter Authentication > Users anlegen.';
  end if;
  insert into public.mitglieder (user_id, name, rolle) values (uid, trim(chef_name), 'chef')
  on conflict (user_id) do update set name = excluded.name, rolle = 'chef', aktiv = true;
end $$;
