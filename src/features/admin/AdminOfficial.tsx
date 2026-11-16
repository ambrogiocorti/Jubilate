import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { useLibrary } from '../../app/LibraryProvider';
import { useToast } from '../../app/ToastProvider';
import {
  audioDuration, createMediaAsset, fetchAllMedia, uploadMediaFile, validateUpload, type MediaAsset,
} from '../../data/media';
import type { LibraryEntry, RightsStatus } from '../../data/types';
import { normalizeTitle } from '../../domain/catalogSearch';
import { supabase } from '../../lib/supabase';
import { friendlyError } from '../../lib/errors';
import { Button } from '../../components/ui/Button';
import { Alert, ListSkeleton } from '../../components/ui/Feedback';
import { RIGHTS_LABEL } from './AdminSongs';
import { createScore, fetchAllScores, updateScoreMeta } from '../../data/scores';
import { candidateRights, candidateSource, cpdlSearchUrl, fetchCatalogScore, loadCatalog, searchCatalog, type CatalogItem, type ScoreSource } from '../../data/scoreSearch';
import { ScoreViewer } from '../score/ScoreViewer';

interface Candidate { videoId: string; title: string; channel: string; thumbnail: string | null }
interface MatchResult { candidates?: Candidate[]; error?: string }
const BATCH = 10;

const songLabel = (s: LibraryEntry) => `${s.number ? `${s.number}. ` : ''}${s.title}`;

/**
 * Bulk tools for the official version of each song: YouTube matching (with a
 * review step before saving) and bulk MP3 upload matched by number or title.
 */
export function AdminOfficial() {
  const { entries } = useLibrary();
  const [official, setOfficial] = useState<MediaAsset[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdfSongs, setPdfSongs] = useState<Set<string | null>>(new Set());
  const load = () => fetchAllMedia('published').then((m) => {
    setOfficial(m.filter((x) => x.is_official));
    setPdfSongs(new Set(m.filter((x) => x.kind === 'pdf').map((x) => x.song_id)));
  }).catch((e) => setError(friendlyError(e)));
  useEffect(() => { void load(); }, []);

  const withOfficial = useMemo(() => new Set(official?.map((m) => m.song_id)), [official]);
  const missing = entries.filter((s) => !withOfficial.has(s.id));

  return (
    <div className="stack-lg">
      <div className="stack-sm">
        <h2>Versioni ufficiali</h2>
        <p className="small muted">
          La versione ufficiale si ascolta con il tasto Riproduci nella pagina del canto; lo spartito ufficiale si vede nella modalità Spartito.
          {official && ` ${entries.length - missing.length} canti su ${entries.length} ne hanno una.`}
          {' '}Per vederle o cambiarle una per una vai in <Link to="/admin/registrazioni">Registrazioni</Link>.
        </p>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {!official ? <ListSkeleton /> : (
        <>
          <YouTubeMatcher missing={missing} onSaved={load} />
          <ScoreMatcher entries={entries} />
          <BulkUpload kind="audio" entries={entries} hasExisting={withOfficial} onSaved={load} />
          <BulkUpload kind="pdf" entries={entries} hasExisting={pdfSongs} onSaved={load} />
        </>
      )}
    </div>
  );
}

function YouTubeMatcher({ missing, onSaved }: { missing: LibraryEntry[]; onSaved: () => void }) {
  const toast = useToast();
  const [results, setResults] = useState<Record<string, MatchResult>>({});
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quota, setQuota] = useState(false);

  const todo = missing.filter((s) => !results[s.id]);
  const reviewed = missing.filter((s) => results[s.id]?.candidates);

  const search = async () => {
    const batch = todo.slice(0, BATCH);
    if (!batch.length) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke<{ results: Record<string, MatchResult> }>('youtube-match', {
        body: { queries: batch.map((s) => ({ id: s.id, q: `${s.title} canto liturgico` })) },
      });
      if (error) throw error;
      const res = data?.results ?? {};
      if (Object.values(res).some((r) => r.error === 'quota')) setQuota(true);
      const ok = Object.fromEntries(Object.entries(res).filter(([, r]) => !r.error));
      setResults((r) => ({ ...r, ...ok }));
      setChoice((c) => {
        const next = { ...c };
        for (const [id, r] of Object.entries(ok)) if (next[id] === undefined) next[id] = r.candidates?.[0]?.videoId ?? '';
        return next;
      });
    } catch (e) {
      toast.error(friendlyError(e));
    } finally { setBusy(false); }
  };

  const save = async () => {
    const picks = reviewed.filter((s) => choice[s.id]);
    if (!picks.length) return toast.error('Nessun video scelto.');
    setSaving(true);
    let saved = 0;
    try {
      for (const s of picks) {
        const c = results[s.id]!.candidates!.find((x) => x.videoId === choice[s.id])!;
        await createMediaAsset({
          kind: 'youtube', song_id: s.id, title: s.title.slice(0, 160), external_url: `https://www.youtube.com/watch?v=${c.videoId}`,
          performer: c.channel.slice(0, 160) || null, source: `YouTube: ${c.title}`.slice(0, 500), rights: 'unknown',
          rights_note: 'Video incorporato dal lettore di YouTube, non scaricato.', status: 'published', is_official: true,
        });
        saved++;
      }
      toast.success(`${saved} versioni ufficiali salvate.`);
      setResults((r) => Object.fromEntries(Object.entries(r).filter(([id]) => !picks.some((p) => p.id === id))));
      onSaved();
    } catch (e) {
      toast.error(`${saved} salvate, poi errore: ${friendlyError(e)}`);
      onSaved();
    } finally { setSaving(false); }
  };

  return (
    <section className="panel panel__body stack" aria-labelledby="yt-h">
      <div className="row row--between">
        <h3 id="yt-h">Abbina i video da YouTube</h3>
        <span className="small muted">{missing.length} canti senza versione ufficiale</span>
      </div>
      <p className="small muted">
        Cerco su YouTube {BATCH} canti alla volta e ti propongo i video più pertinenti: scegli quello giusto (o «nessuno») e salva.
        YouTube permette circa 100 ricerche al giorno: se finiscono, riprendi domani da dove eri rimasto.
      </p>
      {quota && <Alert tone="warning">Le ricerche di oggi su YouTube sono finite. Salva quelle già scelte e riprendi domani.</Alert>}
      {reviewed.length > 0 && (
        <ul role="list" className="list">
          {reviewed.map((s) => (
            <li key={s.id} className="list-row stack-sm">
              <strong>{songLabel(s)}</strong>
              <div className="stack-sm" role="radiogroup" aria-label={`Video per ${s.title}`}>
                {results[s.id]!.candidates!.map((c) => (
                  <label key={c.videoId} className="row small" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
                    <input type="radio" name={`yt-${s.id}`} checked={choice[s.id] === c.videoId} onChange={() => setChoice((x) => ({ ...x, [s.id]: c.videoId }))} />
                    {c.thumbnail && <img src={c.thumbnail} alt="" width={80} height={45} style={{ objectFit: 'cover', borderRadius: 4, flex: 'none' }} />}
                    <span className="grow">{c.title} <span className="muted">· {c.channel}</span></span>
                    <a href={`https://www.youtube.com/watch?v=${c.videoId}`} target="_blank" rel="noopener noreferrer">Ascolta</a>
                  </label>
                ))}
                <label className="row small">
                  <input type="radio" name={`yt-${s.id}`} checked={choice[s.id] === ''} onChange={() => setChoice((x) => ({ ...x, [s.id]: '' }))} />
                  Nessuno di questi
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <Button icon="search" loading={busy} disabled={!todo.length || quota} onClick={() => void search()}>
          {todo.length ? `Cerca i prossimi ${Math.min(BATCH, todo.length)} su YouTube` : 'Nessun canto da cercare'}
        </Button>
        {reviewed.length > 0 && (
          <Button variant="primary" loading={saving} onClick={() => void save()}>
            Salva {reviewed.filter((s) => choice[s.id]).length} video scelti
          </Button>
        )}
      </div>
    </section>
  );
}

/** Guesses the song of a file from a leading booklet number or from the title. */
export function matchFile(name: string, entries: LibraryEntry[]): string {
  const base = name.replace(/\.[a-z0-9]+$/i, '');
  const num = base.match(/^\s*(\d{1,5})(?!\d)/);
  if (num) {
    const hit = entries.find((s) => s.number === Number(num[1]));
    if (hit) return hit.id;
  }
  const n = normalizeTitle(base.replace(/^\s*\d+\s*[-._)]*\s*/, '').replace(/[_]+/g, ' '));
  if (!n) return '';
  const exact = entries.find((s) => normalizeTitle(s.title) === n);
  if (exact) return exact.id;
  const partial = entries.find((s) => {
    const t = normalizeTitle(s.title);
    return t.length >= 4 && (n.includes(t) || t.includes(n));
  });
  return partial?.id ?? '';
}

function BulkUpload({ kind, entries, hasExisting, onSaved }: { kind: 'audio' | 'pdf'; entries: LibraryEntry[]; hasExisting: Set<string | null>; onSaved: () => void }) {
  const pdf = kind === 'pdf';
  const toast = useToast();
  const { user } = useAuth();
  const [rows, setRows] = useState<{ file: File; songId: string; problem: string | null }[]>([]);
  const [rights, setRights] = useState<RightsStatus>('permission_granted');
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState<number | null>(null);

  const pick = (files: FileList | null) => {
    setRows(Array.from(files ?? []).map((file) => ({ file, songId: matchFile(file.name, entries), problem: validateUpload(file, kind) })));
  };
  const ready = rows.filter((r) => r.songId && !r.problem);

  const upload = async () => {
    if (!user || !ready.length) return;
    setProgress(0);
    let done = 0;
    try {
      for (const r of ready) {
        const song = entries.find((s) => s.id === r.songId)!;
        const path = await uploadMediaFile(r.file, user.id);
        await createMediaAsset({
          kind, song_id: r.songId, title: (pdf ? `Spartito – ${song.title}` : song.title).slice(0, 160), storage_path: path, mime_type: r.file.type,
          size_bytes: r.file.size, duration_seconds: pdf ? null : await audioDuration(r.file), source: r.file.name.slice(0, 500),
          rights, rights_note: note.trim() || null, status: 'published', is_official: !pdf,
        });
        done++;
        setProgress(done);
      }
      toast.success(pdf ? `${done} spartiti PDF caricati.` : `${done} file caricati come versione ufficiale.`);
      setRows([]);
    } catch (e) {
      toast.error(`${done} caricati, poi errore: ${friendlyError(e)}`);
      setRows((rs) => rs.filter((r) => !ready.slice(0, done).includes(r)));
    } finally { setProgress(null); onSaved(); }
  };

  return (
    <section className="panel panel__body stack" aria-labelledby={`bulk-${kind}-h`}>
      <h3 id={`bulk-${kind}-h`}>{pdf ? 'Carica più spartiti PDF insieme' : 'Carica più MP3 insieme'}</h3>
      <p className="small muted">
        Scegli i file: li abbino ai canti dal numero all'inizio del nome (per esempio «123 - Santo.{pdf ? 'pdf' : 'mp3'}») o dal titolo.
        Controlla gli abbinamenti, poi carica.{' '}
        {pdf ? 'Gli spartiti si vedono nella modalità Spartito della pagina del canto.' : 'Ogni file diventa la versione ufficiale del suo canto.'}
        {' '}Al massimo 50 MB per file.
      </p>
      <input className="input" type="file" accept={pdf ? 'application/pdf' : 'audio/*'} multiple onChange={(e) => pick(e.target.files)} aria-label={pdf ? 'File PDF' : 'File audio'} />
      {rows.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>File</th><th>Canto</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.file.name}-${i}`}>
                    <td className="small">{r.file.name}{r.problem && <div className="muted">{r.problem}</div>}</td>
                    <td>
                      <select className="select" aria-label={`Canto per ${r.file.name}`} value={r.songId} disabled={!!r.problem}
                        onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, songId: e.target.value } : x)))}>
                        <option value="">— non caricare —</option>
                        {entries.map((s) => <option key={s.id} value={s.id}>{songLabel(s)}{hasExisting.has(s.id) ? (pdf ? ' (ha già un PDF)' : ' (sostituisce la versione attuale)') : ''}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row">
            <label className="small">Diritti{' '}
              <select className="select" style={{ width: 'auto' }} value={rights} onChange={(e) => setRights(e.target.value as RightsStatus)}>
                {(Object.keys(RIGHTS_LABEL) as RightsStatus[]).map((k) => <option key={k} value={k}>{RIGHTS_LABEL[k]}</option>)}
              </select>
            </label>
            <input className="input grow" maxLength={1000} placeholder="Nota sui diritti (es. chi ha dato il permesso)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Nota sui diritti" />
          </div>
          <div className="row">
            <Button variant="primary" icon="upload" loading={progress !== null} disabled={!ready.length} onClick={() => void upload()}>
              {progress !== null ? `Caricamento ${progress}/${ready.length}…` : `Carica ${ready.length} file`}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Bulk score matching: for the songs without a published official score,
 * proposes the best free scores of Jubilate's catalogue (public domain / CC0,
 * served with the app); the administrator previews and picks one per song.
 */
function ScoreMatcher({ entries }: { entries: LibraryEntry[] }) {
  const toast = useToast();
  const { user } = useAuth();
  const [withScore, setWithScore] = useState<Set<string> | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[] | null>(null);
  const [shown, setShown] = useState<{ song: LibraryEntry; candidates: CatalogItem[] }[]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{ id: string; xml: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadScores = () => fetchAllScores()
    .then((all) => setWithScore(new Set(all.filter((x) => !x.owner_id && x.status === 'published' && x.song_id).map((x) => x.song_id!))))
    .catch((e) => toast.error(friendlyError(e)));
  useEffect(() => { void loadScores(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const seen = new Set([...shown.map((r) => r.song.id), ...skipped]);
  const missing = withScore ? entries.filter((s) => !withScore.has(s.id)) : [];
  const todo = missing.filter((s) => !seen.has(s.id));

  const incorporate = async () => {
    setBusy(true);
    try {
      const cat = catalog ?? await loadCatalog();
      setCatalog(cat);
      if (!cat.length) throw new Error('Il catalogo degli spartiti non è disponibile.');
      const next: { song: LibraryEntry; candidates: CatalogItem[] }[] = [];
      const noMatch = new Set(skipped);
      for (const song of todo) {
        if (next.length >= BATCH) break;
        const candidates = searchCatalog(cat, song.title, 4);
        if (candidates.length) next.push({ song, candidates });
        else noMatch.add(song.id);
      }
      setSkipped(noMatch);
      setShown((r) => [...r, ...next]);
      setChoice((c) => ({ ...c, ...Object.fromEntries(next.map((r) => [r.song.id, r.candidates[0]!.i])) }));
      if (!next.length) toast.success('Per i canti rimasti il catalogo non ha spartiti: cercali su CPDL dalla pagina del canto.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : friendlyError(e));
    } finally { setBusy(false); }
  };

  const showPreview = async (item: CatalogItem) => {
    if (preview?.id === item.i) return setPreview(null);
    setPreview({ id: item.i, xml: null });
    try { const xml = await fetchCatalogScore(item); setPreview((p) => (p?.id === item.i ? { id: item.i, xml } : p)); }
    catch (e) { setPreview(null); toast.error(e instanceof Error ? e.message : 'Spartito non disponibile.'); }
  };

  const save = async () => {
    if (!user) return;
    const picks = shown.filter((r) => choice[r.song.id]);
    if (!picks.length) return toast.error('Nessuno spartito scelto.');
    setSaving(true);
    let saved = 0;
    try {
      for (const r of picks) {
        const item = r.candidates.find((c) => c.i === choice[r.song.id])!;
        const xml = await fetchCatalogScore(item);
        const src: ScoreSource = { site: 'Catalogo', id: item.i, title: item.t, composer: item.c, license: item.l };
        const created = await createScore({
          song_id: r.song.id, title: r.song.title.slice(0, 160), instrument: item.n > 1 ? 'choir' : 'voice',
          official: true, ownerId: user.id, source: candidateSource(src), rights: candidateRights(src),
        }, xml, 'Dal catalogo degli spartiti liberi');
        await updateScoreMeta(created.id, { status: 'published' });
        saved++;
      }
      toast.success(`${saved} spartiti incorporati.`);
    } catch (e) {
      toast.error(`${saved} incorporati, poi errore: ${friendlyError(e)}`);
    } finally {
      setSaving(false);
      const done = new Set(picks.slice(0, saved).map((r) => r.song.id));
      const none = shown.filter((r) => !choice[r.song.id]).map((r) => r.song.id);
      setSkipped((s) => new Set([...s, ...none]));
      setShown((rows) => rows.filter((r) => !done.has(r.song.id) && choice[r.song.id]));
      setPreview(null);
      void loadScores();
    }
  };

  return (
    <section className="panel panel__body stack" aria-labelledby="sc-h">
      <div className="row row--between">
        <h3 id="sc-h">Incorpora gli spartiti</h3>
        {withScore && <span className="small muted">{missing.length} canti senza spartito ufficiale</span>}
      </div>
      <p className="small muted">
        Cerco nel catalogo degli spartiti liberi (pubblico dominio o CC0) {BATCH} canti alla volta e ti propongo quelli col titolo più vicino.
        Guarda l'anteprima, scegli quello giusto (o «nessuno») e salva: diventa lo spartito ufficiale, pubblicato.
        Si trovano soprattutto i canti antichi e latini; per i canti moderni di solito non esistono spartiti liberi.
      </p>
      {shown.length > 0 && (
        <ul role="list" className="list">
          {shown.map(({ song, candidates }) => (
            <li key={song.id} className="list-row stack-sm">
              <div className="row row--between">
                <strong>{songLabel(song)}</strong>
                <a className="small" href={cpdlSearchUrl(song.title)} target="_blank" rel="noreferrer noopener">Cerca su CPDL</a>
              </div>
              <div className="stack-sm" role="radiogroup" aria-label={`Spartito per ${song.title}`}>
                {candidates.map((c) => (
                  <div key={c.i} className="stack-sm">
                    <label className="row small" style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
                      <input type="radio" name={`sc-${song.id}`} checked={choice[song.id] === c.i} onChange={() => setChoice((x) => ({ ...x, [song.id]: c.i }))} />
                      <span className="grow">
                        {c.t} <span className="muted">· {[c.c, c.y ? 'con testo' : 'senza testo', c.n === 1 ? '1 parte' : `${c.n} parti`, c.l === 'cc0' ? 'CC0' : 'pubblico dominio'].filter(Boolean).join(' · ')}</span>
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => void showPreview(c)} aria-expanded={preview?.id === c.i}>
                        {preview?.id === c.i ? 'Chiudi' : 'Anteprima'}
                      </Button>
                    </label>
                    {preview?.id === c.i && (
                      <div className="panel" style={{ maxHeight: 420, overflow: 'auto', background: '#fff' }}>
                        {preview.xml ? <ScoreViewer xml={preview.xml} scale={30} label={`Anteprima: ${c.t}`} /> : <p className="small muted panel__body">Carico l'anteprima…</p>}
                      </div>
                    )}
                  </div>
                ))}
                <label className="row small">
                  <input type="radio" name={`sc-${song.id}`} checked={choice[song.id] === ''} onChange={() => setChoice((x) => ({ ...x, [song.id]: '' }))} />
                  Nessuno di questi
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <Button icon="music" loading={busy} disabled={!withScore || !todo.length} onClick={() => void incorporate()}>
          {withScore && !todo.length ? 'Nessun altro canto da cercare' : 'Incorpora spartiti'}
        </Button>
        {shown.length > 0 && (
          <Button variant="primary" loading={saving} onClick={() => void save()}>
            Salva {shown.filter((r) => choice[r.song.id]).length} spartiti scelti
          </Button>
        )}
      </div>
    </section>
  );
}
