-- Run this entire file in Supabase > SQL Editor > New query.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique,
 referral_code text not null unique,
 referred_by uuid references public.profiles(id),
 coins integer not null default 0 check (coins >= 0),
 is_admin boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.posts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 body text not null check (char_length(body) between 1 and 500),
 created_at timestamptz not null default now()
);
create table if not exists public.likes (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.posts(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(post_id,user_id)
);

create or replace function public.make_profile()
returns trigger language plpgsql security definer set search_path=public
as $$
declare uname text; code text;
begin
 uname := coalesce(nullif(trim(new.raw_user_meta_data->>'username'),''), 'member_'||substr(new.id::text,1,8));
 code := upper(substr(encode(gen_random_bytes(8),'hex'),1,10));
 insert into public.profiles(id,username,referral_code) values(new.id,uname,code);
 return new;
end; $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.make_profile();

create or replace function public.award_like_coins()
returns trigger language plpgsql security definer set search_path=public
as $$
declare owner_id uuid;
begin
 select user_id into owner_id from public.posts where id=new.post_id;
 if owner_id is not null and owner_id <> new.user_id then
   update public.profiles set coins=coins+5 where id=owner_id;
 end if;
 return new;
end; $$;
drop trigger if exists on_like_award_coins on public.likes;
create trigger on_like_award_coins after insert on public.likes
for each row execute function public.award_like_coins();

create or replace function public.claim_referral(p_code text)
returns boolean language plpgsql security definer set search_path=public
as $$
declare referrer uuid;
begin
 if auth.uid() is null then raise exception 'Please log in first'; end if;
 select id into referrer from public.profiles where referral_code=upper(trim(p_code));
 if referrer is null then raise exception 'Referral code not found'; end if;
 if referrer=auth.uid() then raise exception 'You cannot use your own referral code'; end if;
 update public.profiles set referred_by=referrer, coins=coins+10
 where id=auth.uid() and referred_by is null;
 if not found then raise exception 'A referral has already been applied'; end if;
 update public.profiles set coins=coins+25 where id=referrer;
 return true;
end; $$;
revoke all on function public.claim_referral(text) from public;
grant execute on function public.claim_referral(text) to authenticated;

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;

drop policy if exists "Profiles visible to members" on public.profiles;
create policy "Profiles visible to members" on public.profiles for select to authenticated using (true);
drop policy if exists "Users update own basic profile" on public.profiles;
-- Deliberately no client update policy: coins and admin role must not be editable from browser.

drop policy if exists "Members read posts" on public.posts;
create policy "Members read posts" on public.posts for select to authenticated using (true);
drop policy if exists "Members create own posts" on public.posts;
create policy "Members create own posts" on public.posts for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Owners or admins delete posts" on public.posts;
create policy "Owners or admins delete posts" on public.posts for delete to authenticated
using (auth.uid()=user_id or exists(select 1 from public.profiles where id=auth.uid() and is_admin));

drop policy if exists "Members read likes" on public.likes;
create policy "Members read likes" on public.likes for select to authenticated using (true);
drop policy if exists "Members like as themselves" on public.likes;
create policy "Members like as themselves" on public.likes for insert to authenticated with check (
 auth.uid()=user_id and exists(select 1 from public.posts where id=post_id and user_id<>auth.uid())
);

-- Promote your own account to admin AFTER signing up:
-- update public.profiles set is_admin=true where id=(select id from auth.users where email='YOUR_EMAIL');
