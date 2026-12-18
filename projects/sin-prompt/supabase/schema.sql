-- ─────────────────────────────────────────────────────────────────────────────
-- Hágalo usted mismo · backend compartido (Supabase)
-- Guarda SOLO lo que se comparte: postales que su autor eligió publicar y los
-- tiempos del rompecabezas. Las postales privadas nunca salen del navegador.
--
-- Seguridad: las tablas tienen RLS sin políticas y sin permisos para `anon`,
-- así que nadie puede leerlas ni escribirlas directo. Todo pasa por funciones
-- que validan el código personal (se compara su hash, el código no se guarda).
--
-- Uso: pegar este archivo y después codes.sql en el SQL Editor y tocar Run.
-- Se puede volver a correr: no borra datos.
-- ─────────────────────────────────────────────────────────────────────────────
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.access_codes (
  participant_id text primary key,
  code_hash      text not null unique
);

create table if not exists public.postcards (
  id             uuid primary key default gen_random_uuid(),
  sender_id      text not null references public.access_codes(participant_id),
  slot           text not null check (slot in ('destino', 'libre')),
  recipient_id   text,
  recipient_name text,
  recipient_role text,
  kind           text not null check (kind in ('design', 'drawing')),
  design_id      text,
  drawing        text,
  body           text not null check (char_length(body) between 12 and 600),
  hidden         boolean not null default false,   -- moderación: tildalo en Table Editor para ocultarla
  created_at     timestamptz not null default now(),
  check (recipient_id is not null or char_length(coalesce(recipient_name, '')) between 2 and 60),
  check (drawing is null or char_length(drawing) < 3000000)
);
create index if not exists postcards_created_idx on public.postcards (created_at desc);

create table if not exists public.game_runs (
  id             uuid primary key default gen_random_uuid(),
  participant_id text not null references public.access_codes(participant_id),
  started_at     timestamptz not null default now()
);

create table if not exists public.scores (
  participant_id text primary key references public.access_codes(participant_id),
  best_ms        integer not null,
  updated_at     timestamptz not null default now()
);

alter table public.access_codes enable row level security;
alter table public.postcards    enable row level security;
alter table public.game_runs    enable row level security;
alter table public.scores       enable row level security;
revoke all on public.access_codes, public.postcards, public.game_runs, public.scores from anon, authenticated;

-- ── Identificación ──────────────────────────────────────────────────────────
create or replace function public._who(p_code text) returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare pid text;
begin
  select participant_id into pid from access_codes
   where code_hash = encode(digest('sinprompt:' || lower(trim(coalesce(p_code, ''))), 'sha256'), 'hex');
  if pid is null then raise exception 'Ese código no es válido.' using errcode = 'P0001'; end if;
  return pid;
end $$;
revoke all on function public._who(text) from public, anon, authenticated;

-- ── Postales ────────────────────────────────────────────────────────────────
create or replace function public.publish_postcard(
  p_code text, p_slot text, p_recipient_id text, p_recipient_name text, p_recipient_role text,
  p_kind text, p_design_id text, p_drawing text, p_body text
) returns uuid
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_code); new_id uuid;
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

-- Galería pública: no requiere código (es lo que todos pueden ver).
create or replace function public.gallery(p_limit int default 200) returns table (
  id uuid, sender_id text, slot text, recipient_id text, recipient_name text, recipient_role text,
  kind text, design_id text, drawing text, body text, created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select id, sender_id, slot, recipient_id, recipient_name, recipient_role, kind, design_id, drawing, body, created_at
    from postcards where not hidden order by created_at desc limit least(greatest(p_limit, 1), 500);
$$;

-- ── Juego ───────────────────────────────────────────────────────────────────
create or replace function public.start_game(p_code text) returns uuid
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_code); rid uuid;
begin
  delete from game_runs where participant_id = me;
  insert into game_runs (participant_id) values (me) returning id into rid;
  return rid;
end $$;

-- El tiempo lo mide el servidor: el navegador no puede inventarlo.
create or replace function public.finish_game(p_code text, p_run uuid) returns table (ms int, best int, improved boolean)
language plpgsql volatile security definer set search_path = public, extensions as $$
declare me text := _who(p_code); t0 timestamptz; elapsed int; prev int;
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

create or replace function public.leaderboard() returns table (participant_id text, best_ms int)
language sql stable security definer set search_path = public as $$
  select participant_id, best_ms from scores order by best_ms asc, updated_at asc;
$$;

-- Solo estas funciones son públicas.
revoke all on function public.publish_postcard(text, text, text, text, text, text, text, text, text) from public;
revoke all on function public.start_game(text), public.finish_game(text, uuid) from public;
grant execute on function public.publish_postcard(text, text, text, text, text, text, text, text, text) to anon;
grant execute on function public.gallery(int), public.leaderboard() to anon;
grant execute on function public.start_game(text), public.finish_game(text, uuid) to anon;
