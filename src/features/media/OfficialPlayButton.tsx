import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchOfficialMedia, signedUrl, youtubeId, type MediaAsset } from '../../data/media';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../app/ToastProvider';

/**
 * "Riproduci" button of the song toolbar: plays the official version of the
 * song, either an uploaded audio file or a YouTube video shown in a small
 * floating player (the YouTube player must stay visible). Renders nothing when
 * the song has no official version or the device is offline.
 */
export function OfficialPlayButton({ songId }: { songId: string }) {
  const toast = useToast();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAsset(null);
    setPlaying(false);
    if (!navigator.onLine) return;
    let cancelled = false;
    fetchOfficialMedia(songId).then((a) => { if (!cancelled) setAsset(a); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [songId]);

  // Stop the music when leaving the song.
  useEffect(() => () => {
    const el = audio.current;
    if (el) { el.pause(); el.removeAttribute('src'); el.load(); }
    audio.current = null;
  }, [songId]);

  const videoId = asset?.kind === 'youtube' && asset.external_url ? youtubeId(asset.external_url) : null;
  if (!asset || (asset.kind === 'audio' && !asset.storage_path) || (asset.kind === 'youtube' && !videoId)) return null;

  const toggleAudio = async () => {
    let el = audio.current;
    if (el && !el.paused) return el.pause();
    setLoading(true);
    try {
      if (!el) {
        el = new Audio();
        el.preload = 'auto';
        el.onplay = () => setPlaying(true);
        el.onpause = () => setPlaying(false);
        el.onended = () => setPlaying(false);
        el.src = await signedUrl(asset.storage_path!);
        audio.current = el;
      }
      await el.play();
    } catch {
      audio.current = null;
      toast.error('Non è stato possibile riprodurre il canto. Riprova più tardi.');
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => (videoId ? setPlaying((p) => !p) : void toggleAudio());

  return (
    <>
      <Button
        variant="ghost" size="sm" iconOnly icon={playing ? (videoId ? 'stop' : 'pause') : 'play'} loading={loading}
        aria-pressed={playing} title={playing ? 'Ferma' : `Riproduci «${asset.title}»`} onClick={toggle}
      >
        {playing ? (videoId ? 'Ferma il canto' : 'Metti in pausa il canto') : 'Riproduci il canto'}
      </Button>
      {videoId && playing && createPortal(
        <div className="official-player no-print" role="region" aria-label={`Versione ufficiale: ${asset.title}`}>
          <div className="official-player__bar">
            <span className="small official-player__title">{asset.title}</span>
            <Button variant="ghost" size="sm" iconOnly icon="x" onClick={() => setPlaying(false)}>Chiudi il lettore</Button>
          </div>
          <div className="official-player__frame">
            <iframe
              title={asset.title}
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&playsinline=1`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
