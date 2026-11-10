-- Amparo: registros de demonstração, sem imagens, vídeos ou dados médicos.
-- Execute no SQL Editor do Supabase com o projeto correto selecionado.
-- Ative Authentication > Providers > Anonymous Sign-Ins antes de usar a aplicação.

create table if not exists public.monitoring_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occurred_at timestamptz not null default now(),
  event_type text not null check (event_type in ('suspeita_queda', 'teste_manual')),
  status text not null default 'pendente'
    check (status in ('pendente', 'verificado', 'resolvido', 'falso_alarme')),
  source text not null check (source in ('camera', 'manual')),
  description text not null default '' check (char_length(description) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists monitoring_events_user_occurred_idx
  on public.monitoring_events (user_id, occurred_at desc);

create or replace function public.set_monitoring_event_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists monitoring_events_set_updated_at on public.monitoring_events;
create trigger monitoring_events_set_updated_at
  before update on public.monitoring_events
  for each row execute function public.set_monitoring_event_updated_at();

-- RLS garante que mesmo usuários anônimos autenticados vejam apenas seus eventos.
alter table public.monitoring_events enable row level security;

revoke all on table public.monitoring_events from public, anon, authenticated;
grant select, insert, delete on table public.monitoring_events to authenticated;
grant update (status, description) on table public.monitoring_events to authenticated;

drop policy if exists monitoring_events_select_own on public.monitoring_events;
create policy monitoring_events_select_own
  on public.monitoring_events for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists monitoring_events_insert_own on public.monitoring_events;
create policy monitoring_events_insert_own
  on public.monitoring_events for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists monitoring_events_update_own on public.monitoring_events;
create policy monitoring_events_update_own
  on public.monitoring_events for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists monitoring_events_delete_own on public.monitoring_events;
create policy monitoring_events_delete_own
  on public.monitoring_events for delete to authenticated
  using (user_id = (select auth.uid()));
