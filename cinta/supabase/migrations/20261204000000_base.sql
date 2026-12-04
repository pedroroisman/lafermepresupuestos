-- Cinta · etapa 1 (Base): comercios, personas, roles y sucursales.
-- Todo cuelga del comercio (business). La seguridad por fila impide que una
-- consulta cruce comercios: cada tabla se filtra por pertenencia.

create type public.member_role as enum ('owner', 'manager', 'seller');

-- ---------------------------------------------------------------- tablas

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  locale text not null default 'es' check (locale in ('es', 'en')),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  units text not null default 'metric' check (units in ('metric', 'imperial')),
  tax_rate numeric(5, 2) not null default 0 check (tax_rate >= 0 and tax_rate < 100),
  tax_included boolean not null default false,
  brand_color text not null default '#17171A' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  hide_margins_from_sellers boolean not null default true,
  plan text not null default 'trial' check (plan in ('trial', 'starter', 'growth', 'pro')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  billing_source text check (billing_source in ('shopify', 'stripe')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  email text,
  locale text check (locale in ('es', 'en')),
  created_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  address text check (char_length(address) <= 240),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 40),
  created_at timestamptz not null default now()
);
create index on public.branches (business_id);

create table public.memberships (
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'seller',
  branch_id uuid references public.branches (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index on public.memberships (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.member_role not null default 'seller',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (business_id, email)
);

-- ---------------------------------------------------------------- ayudas
-- security definer + search_path vacío: consultan memberships sin pasar por
-- su propia política (evita recursión) y no se pueden secuestrar.

create function public.is_member(b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.business_id = b and m.user_id = (select auth.uid())
  );
$$;

create function public.has_role(b uuid, roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.business_id = b and m.user_id = (select auth.uid()) and m.role = any (roles)
  );
$$;

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger businesses_touch before update on public.businesses
for each row execute function public.touch_updated_at();

-- El plan y el cobro solo los cambia el servidor (Shopify Billing / Stripe).
create function public.protect_billing_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.plan = old.plan;
    new.trial_ends_at = old.trial_ends_at;
    new.billing_source = old.billing_source;
  end if;
  return new;
end;
$$;

create trigger businesses_protect_billing before update on public.businesses
for each row execute function public.protect_billing_columns();

-- Perfil automático al registrarse.
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- operaciones

-- Crea un comercio con quien lo pide como dueño y una primera sucursal.
create function public.create_business(
  p_name text,
  p_locale text default 'es',
  p_currency text default 'USD',
  p_units text default 'metric',
  p_tax_rate numeric default 0,
  p_tax_included boolean default false
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  bid uuid;
  brid uuid;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  insert into public.businesses (name, locale, currency, units, tax_rate, tax_included)
  values (trim(p_name), p_locale, upper(p_currency), p_units, p_tax_rate, p_tax_included)
  returning id into bid;

  insert into public.branches (business_id, name) values (bid, trim(p_name)) returning id into brid;
  insert into public.memberships (business_id, user_id, role, branch_id) values (bid, uid, 'owner', brid);
  return bid;
end;
$$;

-- Al entrar, suma a la persona a los comercios que la invitaron por su email.
create function public.accept_invitations()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  mail text := (select auth.jwt() ->> 'email');
  n integer := 0;
begin
  if uid is null or mail is null then
    return 0;
  end if;

  with pending as (
    update public.invitations i
       set accepted_at = now()
     where i.email = lower(mail) and i.accepted_at is null
    returning i.business_id, i.role
  ), added as (
    insert into public.memberships (business_id, user_id, role)
    select business_id, uid, role from pending
    on conflict (business_id, user_id) do nothing
    returning 1
  )
  select count(*) into n from added;
  return n;
end;
$$;

revoke execute on function public.create_business from public, anon;
revoke execute on function public.accept_invitations from public, anon;
grant execute on function public.create_business to authenticated;
grant execute on function public.accept_invitations to authenticated;

-- ---------------------------------------------------------------- seguridad por fila

alter table public.businesses enable row level security;
alter table public.profiles enable row level security;
alter table public.branches enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;

-- Comercios: los ven sus miembros; solo el dueño los edita. Se crean con create_business.
create policy "members read business" on public.businesses
  for select to authenticated using (public.is_member(id));
create policy "owner updates business" on public.businesses
  for update to authenticated
  using (public.has_role(id, array['owner']::public.member_role[]))
  with check (public.has_role(id, array['owner']::public.member_role[]));

-- Perfiles: el propio y los de compañeros de equipo.
create policy "read own and teammates" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.memberships m
      where m.user_id = profiles.id and public.is_member(m.business_id)
    )
  );
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Sucursales: las ven todos; las administra el dueño.
create policy "members read branches" on public.branches
  for select to authenticated using (public.is_member(business_id));
create policy "owner inserts branches" on public.branches
  for insert to authenticated with check (public.has_role(business_id, array['owner']::public.member_role[]));
create policy "owner updates branches" on public.branches
  for update to authenticated
  using (public.has_role(business_id, array['owner']::public.member_role[]))
  with check (public.has_role(business_id, array['owner']::public.member_role[]));
create policy "owner deletes branches" on public.branches
  for delete to authenticated using (public.has_role(business_id, array['owner']::public.member_role[]));

-- Equipo: lo ven todos; el dueño cambia roles y saca personas, pero no a sí mismo
-- (así un comercio nunca se queda sin dueño).
create policy "members read team" on public.memberships
  for select to authenticated using (public.is_member(business_id));
create policy "owner updates team" on public.memberships
  for update to authenticated
  using (public.has_role(business_id, array['owner']::public.member_role[]) and user_id <> (select auth.uid()))
  with check (public.has_role(business_id, array['owner']::public.member_role[]) and user_id <> (select auth.uid()));
create policy "owner removes team" on public.memberships
  for delete to authenticated
  using (public.has_role(business_id, array['owner']::public.member_role[]) and user_id <> (select auth.uid()));

-- Invitaciones: solo el dueño.
create policy "owner reads invitations" on public.invitations
  for select to authenticated using (public.has_role(business_id, array['owner']::public.member_role[]));
create policy "owner invites" on public.invitations
  for insert to authenticated with check (public.has_role(business_id, array['owner']::public.member_role[]));
create policy "owner updates invitations" on public.invitations
  for update to authenticated
  using (public.has_role(business_id, array['owner']::public.member_role[]))
  with check (public.has_role(business_id, array['owner']::public.member_role[]));
create policy "owner cancels invitations" on public.invitations
  for delete to authenticated using (public.has_role(business_id, array['owner']::public.member_role[]));
