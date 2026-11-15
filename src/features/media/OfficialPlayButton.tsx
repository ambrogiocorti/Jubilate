import { useEffect, useRef, useState } from 'react';
import { fetchOfficialAudio, signedUrl, type MediaAsset } from '../../data/media';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../app/ToastProvider';

/**
 * "Riproduci" button of the song toolbar: plays the official recording of the
 * song. Renders nothing when the song has no official recording or offline.
 */
export function OfficialPlayButton({ songId }: { songId: string }) {
  const toast = useToast();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAsset(null);
    if (!navigator.onLine) return;
    let cancelled = false;
    fetchOfficialAudio(songId).then((a) => { if (!cancelled) setAsset(a); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [songId]);

  // Stop the music when leaving the song.
  useEffect(() => () => {
    const el = audio.current;
    if (el) { el.pause(); el.removeAttribute('src'); el.load(); }
    audio.current = null;
  }, [songId]);

  if (!asset?.storage_path) return null;

  const toggle = async () => {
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

  return (
    <Button
      variant="ghost" size="sm" iconOnly icon={playing ? 'pause' : 'play'} loading={loading}
      aria-pressed={playing} title={playing ? 'Pausa' : `Riproduci «${asset.title}»`} onClick={() => void toggle()}
    >
      {playing ? 'Metti in pausa il canto' : 'Riproduci il canto'}
    </Button>
  );
}
