create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 280),
  media_path text,
  media_type text check (media_type in ('image', 'video')),
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or media_path is not null)
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 180),
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  voice_path text,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or voice_path is not null)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists comments_post_created_idx on public.comments (post_id, created_at);
create index if not exists messages_conversation_created_idx on public.messages (conversation_id, created_at);

create or replace function public.is_conversation_member(target_conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = target_conversation and user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_conversation_member(uuid) from public;
grant execute on function public.is_conversation_member(uuid) to authenticated;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  candidate := lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)));
  candidate := regexp_replace(candidate, '[^a-zA-Z0-9_]', '', 'g');
  if char_length(candidate) < 3 then
    candidate := 'user_' || left(new.id::text, 8);
  end if;
  begin
    insert into public.profiles (id, username, display_name)
    values (
      new.id,
      left(candidate, 30),
      coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), candidate)
    );
  exception when unique_violation then
    insert into public.profiles (id, username, display_name)
    values (
      new.id,
      left(candidate, 21) || '_' || left(new.id::text, 8),
      coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), candidate)
    );
  end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.follows enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.posts to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant select, insert, delete on public.post_likes to authenticated;
grant select, insert, delete on public.comments to authenticated;
grant select, insert, delete on public.conversations to authenticated;
grant select, insert on public.conversation_members to authenticated;
grant select, insert on public.messages to authenticated;

create policy "Profiles are visible to signed-in users"
  on public.profiles for select to authenticated using (true);
create policy "Users update their own profile"
  on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Signed-in users can read posts"
  on public.posts for select to authenticated using (true);
create policy "Users create their own posts"
  on public.posts for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Users delete their own posts"
  on public.posts for delete to authenticated using (author_id = (select auth.uid()));

create policy "Users can read follow relationships"
  on public.follows for select to authenticated using (true);
create policy "Users follow as themselves"
  on public.follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "Users unfollow as themselves"
  on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

create policy "Signed-in users can read likes"
  on public.post_likes for select to authenticated using (true);
create policy "Users like as themselves"
  on public.post_likes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users remove their likes"
  on public.post_likes for delete to authenticated using (user_id = (select auth.uid()));

create policy "Signed-in users can read comments"
  on public.comments for select to authenticated using (true);
create policy "Users comment as themselves"
  on public.comments for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Users delete their own comments"
  on public.comments for delete to authenticated using (author_id = (select auth.uid()));

create policy "Members read conversations"
  on public.conversations for select to authenticated
  using (public.is_conversation_member(id));
create policy "Signed-in users create conversations"
  on public.conversations for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Conversation creators delete their conversations"
  on public.conversations for delete to authenticated
  using (created_by = (select auth.uid()));

create policy "Members read conversation membership"
  on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id));
create policy "Conversation creator can add members"
  on public.conversation_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.conversations
      where id = conversation_members.conversation_id
        and created_by = (select auth.uid())
    )
  );

create policy "Members read messages"
  on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id));
create policy "Members send messages as themselves"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and public.is_conversation_member(conversation_id)
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('loudq-posts', 'loudq-posts', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']),
  ('loudq-voice', 'loudq-voice', false, 20971520, array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Signed-in users upload their post media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'loudq-posts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Users delete their own post media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'loudq-posts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Conversation members upload voice notes"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'loudq-voice'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_conversation_member(((storage.foldername(name))[2])::uuid)
  );
create policy "Conversation members listen to voice notes"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'loudq-voice'
    and public.is_conversation_member(((storage.foldername(name))[2])::uuid)
  );

do $$
begin
  alter publication supabase_realtime add table public.posts;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;
