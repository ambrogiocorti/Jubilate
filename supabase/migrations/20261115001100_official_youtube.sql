-- =============================================================================
-- The official version of a song can also be a YouTube video (played through
-- the embedded YouTube player), not only an uploaded audio file.
-- =============================================================================

alter table public.media_assets
  drop constraint if exists media_assets_official_audio_chk;
alter table public.media_assets
  add constraint media_assets_official_audio_chk
  check (not is_official or (kind in ('audio', 'youtube') and song_id is not null));
