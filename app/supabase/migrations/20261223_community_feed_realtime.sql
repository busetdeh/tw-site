-- Enable Supabase Realtime for live Community Feed updates.
do $$ begin
  alter publication supabase_realtime add table public.community_posts;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.community_likes;
exception when duplicate_object then null; end $$;
