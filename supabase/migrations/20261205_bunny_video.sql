-- Bunny Stream videos (paid lessons). Run once in the Supabase SQL editor after the 20261204 migration.
alter table public.lesson_media
  add column if not exists bunny_video_id text,
  add column if not exists bunny_library_id text;

alter table public.lesson_media drop constraint if exists lesson_media_check;
alter table public.lesson_media drop constraint if exists lesson_media_has_source;
alter table public.lesson_media add constraint lesson_media_has_source
  check (vimeo_id is not null or storage_path is not null or bunny_video_id is not null);
