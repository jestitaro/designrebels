-- ─────────────────────────────────────────────────────────────────────────────
-- Hágalo usted mismo · backend compartido (Supabase)
-- Guarda SOLO lo compartido: postales que su autor eligió publicar y los
-- tiempos del rompecabezas. Las postales privadas no salen del navegador.
--
-- Acceso: cada persona elige su nombre y, la primera vez, crea una contraseña
-- (se guarda con bcrypt). Para resetearla: Table Editor → credentials → borrar
-- la fila de esa persona (también cierra sus sesiones).
--
-- Seguridad: tablas con RLS, sin políticas y sin permisos para `anon`.
-- Todo pasa por las funciones de abajo.
--
-- ATENCIÓN: este script BORRA y recrea las tablas (postales, ranking, accesos).
-- ─────────────────────────────────────────────────────────────────────────────
create extension if not exists pgcrypto with schema extensions;

drop function if exists public.publish_postcard(text, text, text, text, text, text, text, text, text);
drop function if exists public.unpublish_postcard(text, uuid);
drop function if exists public.save_private_postcard(text, text, text, text, text, text, text, text, text, timestamptz);
drop function if exists public.my_private_postcards(text);
drop function if exists public.delete_private_postcard(text, uuid);
drop function if exists public.set_destino_done(text, boolean);
drop function if exists public.destino_status(text);
drop function if exists public.start_game(text);
drop function if exists public.finish_game(text, uuid);
drop function if exists public.gallery(int);
drop function if exists public.leaderboard();
drop function if exists public._who(text);
drop function if exists public.has_password(text);
drop function if exists public.login(text, text);
drop table if exists public.private_postcards, public.destino_done, public.postcards, public.game_runs, public.scores, public.access_codes,
  public.sessions, public.login_failures, public.credentials, public.participants cascade;

create table public.participants (id text primary key);

create table public.credentials (
  participant_id text primary key references public.participants(id) on delete cascade,
  pass_hash      text not null,
  created_at     timestamptz not null default now()
);

create table public.sessions (
  token_hash     text primary key,
  participant_id text not null references public.credentials(participant_id) on delete cascade,
  created_at     timestamptz not null default now()
);

create table public.login_failures (
  participant_id text not null,
  at             timestamptz not null default now()
);
create index on public.login_failures (participant_id, at);

create table public.postcards (
  id             uuid primary key default gen_random_uuid(),
  sender_id      text not null references public.participants(id),
  slot           text not null check (slot in ('destino', 'libre')),
  recipient_id   text,
  recipient_name text,
  recipient_role text,
  kind           text not null check (kind in ('design', 'drawing')),
  design_id      text,
  drawing        text,
  body           text not null check (char_length(body) between 12 and 600),
  hidden         boolean not null default false,   -- moderación: tildalo para ocultarla
  created_at     timestamptz not null default now(),
  check (recipient_id is not null or char_length(coalesce(recipient_name, '')) between 2 and 60),
  check (drawing is null or char_length(drawing) < 3000000)
);
create index on public.postcards (created_at desc);

create table public.game_runs (
  id             uuid primary key default gen_random_uuid(),
  participant_id text not null references public.participants(id),
  started_at     timestamptz not null default now()
);

create table public.scores (
  participant_id text primary key references public.participants(id),
  best_ms        integer not null,
  updated_at     timestamptz not null default now()
);

alter table public.participants   enable row level security;
alter table public.credentials    enable row level security;
alter table public.sessions       enable row level security;
alter table public.login_failures enable row level security;
alter table public.postcards      enable row level security;
alter table public.game_runs      enable row level security;
alter table public.scores         enable row level security;
revoke all on public.participants, public.credentials, public.sessions, public.login_failures,
  public.postcards, public.game_runs, public.scores from anon, authenticated;

-- ── Acceso ──────────────────────────────────────────────────────────────────
create function public.has_password(p_pid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from credentials where participant_id = p_pid);
$$;

-- Primera vez: crea la contraseña. Después: la verifica. Devuelve un token de sesión.
-- Los errores se devuelven (no se lanzan) para que el intento fallido quede registrado.
create function public.login(p_pid text, p_pass text) returns table (token text, error text)
language plpgsql volatile security definer set search_path = public, extensions as $$
declare h text; t text;
begin
  if not exists (select 1 from participants where id = p_pid) then
    return query select null::text, 'Esa persona no está en el listado.'; return;
  end if;
  if (select count(*) from login_failures where participant_id = p_pid and at > now() - interval '15 minutes') >= 8 then
    return query select null::text, 'Demasiados intentos. Esperá 15 minutos.'; return;
  end if;
  if char_length(coalesce(p_pass, '')) < 4 or char_length(p_pass) > 72 then
    return query select null::text, 'La contraseña tiene que tener al menos 4 caracteres.'; return;
  end if;
  select pass_hash into h from credentials where participant_id = p_pid;
  if h is null then
    insert into credentials (participant_id, pass_hash) values (p_pid, crypt(p_pass, gen_salt('bf', 8)));
  elsif crypt(p_pass, h) <> h then
    insert into login_failures (participant_id) values (p_pid);
    return query select null::text, 'Esa no es la contraseña. Si no te la acordás, pedile a Jésica que la resetee.'; return;
  end if;
  t := encode(gen_random_bytes(24), 'hex');
  insert into sessions (token_hash, participant_id) values (encode(digest(t, 'sha256'), 'hex'), p_pid);
  delete from login_failures where participant_id = p_pid;
  return query select t, null::text;
end $$;

create function public._who(p_token text) returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare pid text;
begin
  select participant_id into pid from sessions
   where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if pid is null then raise exception 'Tu sesión venció. Volvé a entrar.' using errcode = 'P0001'; end if;
  return pid;
end $$;
revoke all on function public._who(text) from public, anon, authenticated;

-- ── Postales ────────────────────────────────────────────────────────────────
create function public.publish_postcard(
  p_token text, p_slot text, p_recipient_id text, p_recipient_name text, p_recipient_role text,
  p_kind text, p_design_id text, p_drawing text, p_body text
) returns uuid
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token); new_id uuid;
begin
  if p_recipient_id is not null and p_recipient_id = me then
    raise exception 'No podés mandarte una postal a vos.' using errcode = 'P0001';
  end if;
  if (select count(*) from postcards where sender_id = me and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Muchas postales seguidas. Esperá un minuto.' using errcode = 'P0001';
  end if;
  insert into postcards (sender_id, slot, recipient_id, recipient_name, recipient_role, kind, design_id, drawing, body)
  values (me, p_slot, nullif(p_recipient_id, ''),
          case when coalesce(p_recipient_id, '') = '' then left(trim(p_recipient_name), 60) end,
          case when coalesce(p_recipient_id, '') = '' then left(trim(coalesce(p_recipient_role, '')), 60) end,
          p_kind, case when p_kind = 'design' then p_design_id end,
          case when p_kind = 'drawing' then p_drawing end, trim(p_body))
  returning id into new_id;
  return new_id;
end $$;

-- Saca una postal de Postales. Solo la borra si es de quien la pide.
create function public.unpublish_postcard(p_token text, p_id uuid) returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token); n int;
begin
  delete from postcards where id = p_id and sender_id = me;
  get diagnostics n = row_count;
  return n > 0;
end $$;

create function public.gallery(p_limit int default 200) returns table (
  id uuid, sender_id text, slot text, recipient_id text, recipient_name text, recipient_role text,
  kind text, design_id text, drawing text, body text, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select id, sender_id, slot, recipient_id, recipient_name, recipient_role, kind, design_id, drawing, body, created_at
    from postcards where not hidden order by created_at desc limit least(greatest(p_limit, 1), 500);
$$;

-- ── Juego (el tiempo lo mide el servidor) ───────────────────────────────────
create function public.start_game(p_token text) returns uuid
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token); rid uuid;
begin
  delete from game_runs where participant_id = me;
  insert into game_runs (participant_id) values (me) returning id into rid;
  return rid;
end $$;

create function public.finish_game(p_token text, p_run uuid) returns table (ms int, best int, improved boolean)
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token); t0 timestamptz; elapsed int; prev int;
begin
  delete from game_runs where id = p_run and participant_id = me returning started_at into t0;
  if t0 is null then raise exception 'Esta partida no es válida. Probá de nuevo.' using errcode = 'P0001'; end if;
  elapsed := (extract(epoch from (now() - t0)) * 1000)::int;
  if elapsed < 8000 then raise exception 'Eso fue demasiado rápido para ser humano.' using errcode = 'P0001'; end if;
  select best_ms into prev from scores where participant_id = me;
  if prev is null or elapsed < prev then
    insert into scores (participant_id, best_ms) values (me, elapsed)
      on conflict (participant_id) do update set best_ms = excluded.best_ms, updated_at = now();
  end if;
  return query select elapsed, least(coalesce(prev, elapsed), elapsed), (prev is null or elapsed < prev);
end $$;

create function public.leaderboard() returns table (participant_id text, best_ms int)
language sql stable security definer set search_path = public as $$
  select participant_id, best_ms from scores order by best_ms asc, updated_at asc;
$$;

revoke all on function public.login(text, text), public.publish_postcard(text, text, text, text, text, text, text, text, text),
  public.unpublish_postcard(text, uuid), public.start_game(text), public.finish_game(text, uuid) from public;
grant execute on function public.has_password(text), public.login(text, text) to anon;
grant execute on function public.publish_postcard(text, text, text, text, text, text, text, text, text) to anon;
grant execute on function public.unpublish_postcard(text, uuid) to anon;
grant execute on function public.gallery(int), public.leaderboard() to anon;
grant execute on function public.start_game(text), public.finish_game(text, uuid) to anon;

-- ── Equipo (editar si cambia el listado: source/src/config/participants.js) ─
insert into public.participants (id) values
  ('qs-pablo-gimenez'),
  ('qs-nicolas-rivero'),
  ('qs-agustin-goni'),
  ('qs-julieta-piccioni'),
  ('qs-sebastian-carnota'),
  ('qs-jesica-titaro'),
  ('qs-matias-herrera'),
  ('qs-jonathan-torres'),
  ('qs-francisco-tapia'),
  ('qs-david-troila'),
  ('qs-sergio-maturano'),
  ('qs-javier-de-vergilio'),
  ('qs-loreana-lucero'),
  ('qs-valeria-ventura'),
  ('qs-adolfo-wetzel'),
  ('qs-mayra-milanesio'),
  ('qs-eugenio-balbastro'),
  ('qs-lucrecia-moralejo'),
  ('qs-mariana-azua'),
  ('qs-ciro-cerruti'),
  ('qs-guillermo-de-mitri')
on conflict do nothing;

-- ── Seguimiento del destino ─────────────────────────────────────────────────
-- Solo guarda QUIÉN ya hizo su saludo del destino (nada del contenido).
create table if not exists public.destino_done (
  participant_id text primary key references public.participants(id) on delete cascade,
  done_at timestamptz not null default now()
);
alter table public.destino_done enable row level security;
revoke all on public.destino_done from public, anon, authenticated;

-- Los que ya compartieron su postal del destino cuentan como hechos.
insert into public.destino_done (participant_id, done_at)
select sender_id, min(created_at) from public.postcards where slot = 'destino' group by sender_id
on conflict do nothing;

create or replace function public.set_destino_done(p_token text, p_done boolean) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token);
begin
  if p_done then
    insert into destino_done (participant_id) values (me) on conflict do nothing;
  else
    delete from destino_done where participant_id = me;
  end if;
end $$;

-- Solo Jésica puede ver el seguimiento.
create or replace function public.destino_status(p_token text)
returns table (participant_id text, done_at timestamptz)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if _who(p_token) <> 'qs-jesica-titaro' then
    raise exception 'Esto lo ve solo Jésica.' using errcode = 'P0001';
  end if;
  return query select d.participant_id, d.done_at from destino_done d;
end $$;

revoke all on function public.set_destino_done(text, boolean), public.destino_status(text) from public;
grant execute on function public.set_destino_done(text, boolean), public.destino_status(text) to anon;

-- ── Postales privadas en cualquier dispositivo ─────────────────────────────
-- Las privadas se guardan acá para que su autor las vea desde cualquier
-- dispositivo. Nadie más las lee: no tienen acceso directo y las funciones
-- solo devuelven las de quien pide.
create table if not exists public.private_postcards (
  id             uuid primary key default gen_random_uuid(),
  sender_id      text not null references public.participants(id) on delete cascade,
  slot           text not null check (slot in ('destino', 'libre')),
  recipient_id   text,
  recipient_name text,
  recipient_role text,
  kind           text not null check (kind in ('design', 'drawing')),
  design_id      text,
  drawing        text,
  body           text not null check (char_length(body) between 1 and 600),
  created_at     timestamptz not null default now(),
  check (drawing is null or char_length(drawing) < 3000000)
);
create index if not exists private_postcards_sender on public.private_postcards (sender_id, created_at);
alter table public.private_postcards enable row level security;
revoke all on public.private_postcards from public, anon, authenticated;

create or replace function public.save_private_postcard(
  p_token text, p_slot text, p_recipient_id text, p_recipient_name text, p_recipient_role text,
  p_kind text, p_design_id text, p_drawing text, p_body text, p_created_at timestamptz default null
) returns uuid
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token); new_id uuid;
begin
  if (select count(*) from private_postcards where sender_id = me and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Muchas postales seguidas. Esperá un minuto.' using errcode = 'P0001';
  end if;
  insert into private_postcards (sender_id, slot, recipient_id, recipient_name, recipient_role, kind, design_id, drawing, body, created_at)
  values (me, p_slot, nullif(p_recipient_id, ''),
          case when coalesce(p_recipient_id, '') = '' then left(trim(p_recipient_name), 60) end,
          case when coalesce(p_recipient_id, '') = '' then left(trim(coalesce(p_recipient_role, '')), 60) end,
          p_kind, case when p_kind = 'design' then p_design_id end,
          case when p_kind = 'drawing' then p_drawing end, trim(p_body),
          coalesce(least(p_created_at, now()), now()))
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.my_private_postcards(p_token text) returns table (
  id uuid, slot text, recipient_id text, recipient_name text, recipient_role text,
  kind text, design_id text, drawing text, body text, created_at timestamptz
)
language plpgsql stable security definer set search_path = public, extensions as $$
declare me text := _who(p_token);
begin
  return query select p.id, p.slot, p.recipient_id, p.recipient_name, p.recipient_role,
    p.kind, p.design_id, p.drawing, p.body, p.created_at
  from private_postcards p where p.sender_id = me order by p.created_at;
end $$;

create or replace function public.delete_private_postcard(p_token text, p_id uuid) returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token); n int;
begin
  delete from private_postcards where id = p_id and sender_id = me;
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke all on function public.save_private_postcard(text, text, text, text, text, text, text, text, text, timestamptz),
  public.my_private_postcards(text), public.delete_private_postcard(text, uuid) from public;
grant execute on function public.save_private_postcard(text, text, text, text, text, text, text, text, text, timestamptz),
  public.my_private_postcards(text), public.delete_private_postcard(text, uuid) to anon;

-- ═══ Script 4: posibles ayuditas ═══
create table if not exists public.assisted_marks (
  id             uuid primary key default gen_random_uuid(),
  participant_id text not null references public.participants(id) on delete cascade,
  slot           text not null check (slot in ('destino', 'libre')),
  recipient_id   text references public.participants(id) on delete set null,
  recipient_name text check (char_length(recipient_name) <= 60),
  marked_at      timestamptz not null default now()
);
alter table public.assisted_marks enable row level security;
revoke all on public.assisted_marks from public, anon, authenticated;

create or replace function public.mark_assisted(p_token text, p_slot text, p_recipient_id text, p_recipient_name text)
returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_token);
begin
  if (select count(*) from assisted_marks where participant_id = me and marked_at > now() - interval '1 minute') >= 10 then
    return;
  end if;
  insert into assisted_marks (participant_id, slot, recipient_id, recipient_name)
  values (me, p_slot,
          case when exists (select 1 from participants where id = p_recipient_id) then p_recipient_id end,
          left(nullif(trim(p_recipient_name), ''), 60));
end $$;

-- Solo Jésica puede ver las marcas.
create or replace function public.assisted_marks(p_token text)
returns table (participant_id text, slot text, recipient_id text, recipient_name text, marked_at timestamptz)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if _who(p_token) <> 'qs-jesica-titaro' then
    raise exception 'Esto lo ve solo Jésica.' using errcode = 'P0001';
  end if;
  return query select a.participant_id, a.slot, a.recipient_id, a.recipient_name, a.marked_at
    from assisted_marks a order by a.marked_at desc;
end $$;

revoke all on function public.mark_assisted(text, text, text, text), public.assisted_marks(text) from public;
grant execute on function public.mark_assisted(text, text, text, text), public.assisted_marks(text) to anon;
