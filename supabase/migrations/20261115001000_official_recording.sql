-- =============================================================================
-- Official recording of a song.
--
-- One published audio file per song can be marked as the official version: the
-- song page plays it with the "Riproduci" button next to the text size
-- controls. Only administrators can set the flag; marking a recording official
-- clears the flag on the other recordings of the same song.
-- =============================================================================

alter table public.media_assets
  add column if not exists is_official boolean not null default false;

alter table public.media_assets
  drop constraint if exists media_assets_official_audio_chk;
alter table public.media_assets
  add constraint media_assets_official_audio_chk
  check (not is_official or (kind = 'audio' and song_id is not null));

create unique index if not exists media_assets_official_song_uidx
  on public.media_assets (song_id) where is_official;

-- Keep a single official recording per song.
create or replace function private.media_assets_single_official()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.is_official and new.song_id is not null then
    update public.media_assets
       set is_official = false
     where song_id = new.song_id and is_official and id <> new.id;
  end if;
  return new;
end
$$;
revoke all on function private.media_assets_single_official() from public, anon, authenticated;

drop trigger if exists media_assets_single_official on public.media_assets;
create trigger media_assets_single_official
  before insert or update of is_official, song_id on public.media_assets
  for each row execute function private.media_assets_single_official();

-- Users may submit media only as 'pending' and never as official; admins any.
drop policy if exists media_assets_insert on public.media_assets;
create policy media_assets_insert on public.media_assets for insert to authenticated
  with check ((uploaded_by = (select auth.uid()) and status = 'pending' and not is_official
               and (select private.is_active_user()))
              or (select private.is_admin(parish_id)));
