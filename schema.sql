-- EasyIncome initial schema. Run this entire file in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  referral_code text unique,
  referred_by uuid references public.profiles(id),
  main_balance numeric(12,2) not null default 0 check (main_balance >= 0),
  bonus_balance numeric(12,2) not null default 0 check (bonus_balance >= 0),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  type text not null check (type in ('deposit','withdraw')),
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  details jsonb not null default '{}'::jsonb,
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create table if not exists public.settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(12,2) not null default 0 check(price >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.make_referral_code() returns text language sql as $$
  select upper(substr(encode(gen_random_bytes(8),'hex'),1,8));
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as $$
declare new_code text; ref_id uuid;
begin
  new_code := public.make_referral_code();
  if nullif(new.raw_user_meta_data->>'referral_code','') is not null then
    select id into ref_id from public.profiles
      where referral_code = upper(new.raw_user_meta_data->>'referral_code') limit 1;
  end if;
  insert into public.profiles(id,full_name,referral_code,referred_by)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new_code,ref_id);
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.settings enable row level security;
alter table public.projects enable row level security;

drop policy if exists "profile read self or admin" on public.profiles;
create policy "profile read self or admin" on public.profiles for select to authenticated
using (id = auth.uid() or exists(select 1 from public.profiles me where me.id=auth.uid() and me.is_admin));
drop policy if exists "profile update self basic" on public.profiles;
create policy "profile update self basic" on public.profiles for update to authenticated
using (id=auth.uid()) with check (id=auth.uid());

drop policy if exists "transactions read owner or admin" on public.transactions;
create policy "transactions read owner or admin" on public.transactions for select to authenticated
using (user_id=auth.uid() or exists(select 1 from public.profiles me where me.id=auth.uid() and me.is_admin));
drop policy if exists "settings read authenticated" on public.settings;
create policy "settings read authenticated" on public.settings for select to authenticated using (true);
drop policy if exists "settings admin manage" on public.settings;
create policy "settings admin manage" on public.settings for all to authenticated
using (exists(select 1 from public.profiles me where me.id=auth.uid() and me.is_admin))
with check (exists(select 1 from public.profiles me where me.id=auth.uid() and me.is_admin));
drop policy if exists "projects read" on public.projects;
create policy "projects read" on public.projects for select to authenticated using (is_active or exists(select 1 from public.profiles me where me.id=auth.uid() and me.is_admin));
drop policy if exists "projects admin manage" on public.projects;
create policy "projects admin manage" on public.projects for all to authenticated
using (exists(select 1 from public.profiles me where me.id=auth.uid() and me.is_admin))
with check (exists(select 1 from public.profiles me where me.id=auth.uid() and me.is_admin));

create or replace function public.create_money_request(p_type text,p_amount numeric,p_details jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if p_type not in ('deposit','withdraw') then raise exception 'Invalid request type'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Invalid amount'; end if;
  if p_type='deposit' and p_amount < 200 then raise exception 'Minimum deposit is ৳200'; end if;
  if p_type='withdraw' and p_amount < 500 then raise exception 'Minimum withdraw is ৳500'; end if;
  if p_type='withdraw' and not exists(select 1 from public.profiles where id=auth.uid() and main_balance>=p_amount) then
    raise exception 'Insufficient main balance';
  end if;
  insert into public.transactions(user_id,type,amount,details)
  values(auth.uid(),p_type,p_amount,coalesce(p_details,'{}'::jsonb)) returning id into new_id;
  return new_id;
end; $$;

create or replace function public.review_money_request(p_transaction_id uuid,p_new_status text)
returns void language plpgsql security definer set search_path=public as $$
declare tx public.transactions%rowtype; admin_ok boolean;
begin
  select is_admin into admin_ok from public.profiles where id=auth.uid();
  if coalesce(admin_ok,false)=false then raise exception 'Admin only'; end if;
  if p_new_status not in ('approved','rejected') then raise exception 'Invalid status'; end if;
  select * into tx from public.transactions where id=p_transaction_id for update;
  if not found or tx.status <> 'pending' then raise exception 'Request not pending'; end if;
  if tx.type='withdraw' and p_new_status='approved' then
    update public.profiles set main_balance=main_balance-tx.amount where id=tx.user_id and main_balance>=tx.amount;
    if not found then raise exception 'Insufficient balance'; end if;
  elsif tx.type='deposit' and p_new_status='approved' then
    update public.profiles set main_balance=main_balance+tx.amount where id=tx.user_id;
  end if;
  update public.transactions set status=p_new_status,reviewed_by=auth.uid(),reviewed_at=now() where id=tx.id;
end; $$;

revoke all on function public.create_money_request(text,numeric,jsonb) from public;
grant execute on function public.create_money_request(text,numeric,jsonb) to authenticated;
revoke all on function public.review_money_request(uuid,text) from public;
grant execute on function public.review_money_request(uuid,text) to authenticated;

-- After registering your own account, run this once with your account UUID:
-- update public.profiles set is_admin=true where id='YOUR-AUTH-USER-UUID';
-- Do not expose a Supabase service_role key in the app or website.
