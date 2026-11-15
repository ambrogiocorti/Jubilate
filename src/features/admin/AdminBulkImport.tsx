import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../../app/LibraryProvider';
import { useToast } from '../../app/ToastProvider';
import { listAllSongs, saveSong, type SongMetaInput } from '../../data/admin';
import type { RightsStatus, SongRow } from '../../data/types';
import { splitSongs, type ParsedSong } from '../../domain/bulkImport';
import { isValidContent, plainText } from '../../domain/song';
import { normalizeTitle } from '../../domain/textImport';
import { friendlyError } from '../../lib/errors';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Alert } from '../../components/ui/Feedback';
import { RIGHTS_LABEL } from './AdminSongs';
import { extractMany, type ExtractProgress, type Rotation } from './ocr';

const IMAGE_RE = /^image\/(png|jpeg|webp)$/;
const naturalSort = (a: File, b: File) => a.name.localeCompare(b.name, 'it', { numeric: true, sensitivity: 'base' });

export const FORMAT_EXAMPLE = `# 12 Titolo del canto
Re          La
Prima riga della prima strofa
Si-         Sol
seconda riga della prima strofa

Rit.
Sol       Re
Prima riga del ritornello
seconda riga del ritornello

Seconda strofa
con le sue righe

Rit.

# 13 Titolo del canto successivo
...`;

interface RowState {
  include: boolean;
  number: number | null;
  title: string;
}
type DuplicatePolicy = 'skip' | 'update';
interface SaveReport {
  created: number;
  updated: number;
  skipped: number;
  failed: { title: string; error: string }[];
}

export function AdminBulkImport() {
  const toast = useToast();
  const { refresh } = useLibrary();
  const [files, setFiles] = useState<{ file: File; rotation: Rotation }[]>([]);
  const [booklet, setBooklet] = useState(false);
  const [text, setText] = useState('');
  const [progress, setProgress] = useState<ExtractProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [existing, setExisting] = useState<SongRow[]>([]);
  const [rows, setRows] = useState<RowState[]>([]);
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [rights, setRights] = useState<RightsStatus>('unknown');
  const [source, setSource] = useState('Libretto «Jubilate Deo» – Comunità Pastorale «Famiglia di Nazaret»');
  const [rightsNote, setRightsNote] = useState('');
  const [policy, setPolicy] = useState<DuplicatePolicy>('skip');
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null);
  const [report, setReport] = useState<SaveReport | null>(null);

  useEffect(() => { listAllSongs().then(setExisting).catch(() => setExisting([])); }, []);

  const deferredText = useDeferredValue(text);
  const parsed = useMemo(() => (deferredText.trim() ? splitSongs(deferredText, { booklet }) : null), [deferredText, booklet]);
  useEffect(() => {
    setRows((parsed?.songs ?? []).map((s) => ({ include: true, number: s.number, title: s.title })));
  }, [parsed]);

  const live = useMemo(() => existing.filter((s) => !s.deleted_at), [existing]);
  const byNumber = useMemo(() => new Map(live.filter((s) => s.number).map((s) => [s.number!, s])), [live]);
  const byTitle = useMemo(() => new Map(live.map((s) => [normalizeTitle(s.title), s])), [live]);
  const matchOf = (r: RowState) => (r.number != null ? byNumber.get(r.number) : undefined) ?? byTitle.get(normalizeTitle(r.title));

  const addFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const added = [...list].sort(naturalSort).map((file) => ({ file, rotation: 0 as Rotation }));
    const next = [...files, ...added];
    setFiles(next);
    if (added.some((f) => IMAGE_RE.test(f.file.type))) setBooklet(true);
  };

  const read = async () => {
    setError(null);
    setReport(null);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const texts = await extractMany(files, setProgress, ctrl.signal);
      setText((prev) => [prev.trim(), ...texts].filter(Boolean).join('\n\n'));
      setFiles([]);
      toast.success('Testo estratto: controlla l\'elenco dei canti qui sotto.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : 'Estrazione non riuscita.');
    } finally {
      setProgress(null);
      abort.current = null;
    }
  };

  const selected = rows.map((r, i) => ({ r, s: parsed?.songs[i] })).filter((x): x is { r: RowState; s: ParsedSong } => !!x.s && x.r.include);

  const save = async () => {
    if (!selected.length) return;
    if (status === 'published' && rights === 'unknown') return toast.error('Per pubblicare indica i diritti del testo.');
    const result: SaveReport = { created: 0, updated: 0, skipped: 0, failed: [] };
    setSaving({ done: 0, total: selected.length });
    for (const [i, { r, s }] of selected.entries()) {
      const title = r.title.trim();
      try {
        if (!title) throw new Error('Titolo mancante.');
        if (!isValidContent(s.content)) throw new Error('Testo non valido (sezioni vuote o righe troppo lunghe).');
        const match = matchOf(r);
        if (match && policy === 'skip') {
          result.skipped++;
        } else {
          const meta: SongMetaInput = {
            number: r.number, title, status,
            text_source: source.trim() || null, text_rights: rights, text_rights_note: rightsNote.trim() || null,
            ...(s.key ? { original_key: s.key } : {}),
          };
          await saveSong(match?.id ?? null, meta, s.content, 'Importazione in massa', null);
          if (match) result.updated++;
          else result.created++;
        }
      } catch (e) {
        result.failed.push({ title: `${r.number ? `${r.number}. ` : ''}${title || '(senza titolo)'}`, error: friendlyError(e) });
      }
      setSaving({ done: i + 1, total: selected.length });
    }
    setSaving(null);
    setReport(result);
    void refresh();
    listAllSongs().then(setExisting).catch(() => undefined);
  };

  const setRow = (i: number, patch: Partial<RowState>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const allChecked = rows.length > 0 && rows.every((r) => r.include);

  return (
    <div className="stack-lg">
      <div>
        <Link to="/admin/canti" className="small">← Tutti i canti</Link>
        <h2>Importa molti canti insieme</h2>
      </div>

      <Alert tone="info" title="Come funziona">
        Carica le foto del libretto, un PDF o un file di testo con tanti canti: il testo viene letto nel browser, diviso canto per canto e mostrato qui per il controllo.
        Nulla viene salvato finché non premi «Salva». Importa solo materiale di cui la parrocchia ha i diritti.
      </Alert>

      <section className="stack">
        <h3>1. Scegli i file</h3>
        <Field label="Foto, PDF o file di testo" hint="Puoi selezionarne molti insieme: vengono letti in ordine di nome. Per le foto la prima volta si scaricano circa 15 MB di dati; ogni foto richiede qualche secondo.">
          <input className="input" type="file" multiple accept="application/pdf,image/png,image/jpeg,image/webp,text/plain,.txt,.cho,.chopro,.crd,.pro"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} disabled={!!progress} />
        </Field>
        {files.length > 0 && (
          <div className="stack-sm">
            <div className="table-wrap" style={{ maxHeight: 280, overflow: 'auto' }}>
              <table className="table">
                <thead><tr><th>File</th><th>Rotazione</th><th><span className="visually-hidden">Azioni</span></th></tr></thead>
                <tbody>
                  {files.map((f, i) => (
                    <tr key={`${f.file.name}-${i}`}>
                      <td className="small">{f.file.name}</td>
                      <td>
                        {IMAGE_RE.test(f.file.type) ? (
                          <select className="select" style={{ width: 'auto' }} aria-label={`Rotazione di ${f.file.name}`} value={f.rotation}
                            onChange={(e) => setFiles(files.map((x, j) => (j === i ? { ...x, rotation: Number(e.target.value) as Rotation } : x)))}>
                            <option value={0}>Dritta</option>
                            <option value={180}>Capovolta (180°)</option>
                            <option value={90}>Ruota a destra (90°)</option>
                            <option value={270}>Ruota a sinistra (90°)</option>
                          </select>
                        ) : <span className="small muted">—</span>}
                      </td>
                      <td><Button size="sm" variant="ghost" icon="trash" iconOnly onClick={() => setFiles(files.filter((_, j) => j !== i))}>Togli {f.file.name}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row">
              <Button variant="primary" icon="upload" loading={!!progress} onClick={read}>Leggi {files.length} file</Button>
              {progress ? <Button onClick={() => abort.current?.abort()}>Interrompi</Button> : <Button variant="ghost" onClick={() => setFiles([])}>Svuota</Button>}
            </div>
          </div>
        )}
        {progress && (
          <div className="stack-sm" aria-live="polite">
            <span className="small">{progress.stage}</span>
            <progress max={1} value={progress.progress} style={{ width: '100%' }} />
          </div>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
      </section>

      <section className="stack">
        <h3>2. Controlla il testo</h3>
        <label className="row small">
          <input type="checkbox" checked={booklet} onChange={(e) => setBooklet(e.target.checked)} />
          Testo letto dalle foto del libretto (riconosce «123 TITOLO IN MAIUSCOLO» e toglie le intestazioni di pagina)
        </label>
        <Field label="Testo di tutti i canti" hint="Ogni canto inizia con una riga «# numero Titolo». Righe vuote tra le strofe, «Rit.» per il ritornello, accordi sulla riga sopra il testo. Si possono anche incollare file ChordPro.">
          <textarea className="textarea textarea--mono" rows={16} value={text} onChange={(e) => setText(e.target.value)} placeholder={FORMAT_EXAMPLE} />
        </Field>
        {parsed?.preamble && <Alert tone="warning">Il testo prima del primo titolo viene ignorato: «{parsed.preamble.slice(0, 120)}{parsed.preamble.length > 120 ? '…' : ''}». Se è l'inizio di un canto, aggiungi sopra una riga «# numero Titolo».</Alert>}
      </section>

      {parsed && (
        <section className="stack">
          <h3>3. Canti trovati ({parsed.songs.length})</h3>
          {parsed.songs.length === 0 ? <p className="small muted">Nessun titolo riconosciuto. Aggiungi una riga «# numero Titolo» all'inizio di ogni canto.</p> : (
            <div className="table-wrap" style={{ maxHeight: 520, overflow: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th><input type="checkbox" aria-label="Seleziona tutti" checked={allChecked} onChange={(e) => setRows(rows.map((r) => ({ ...r, include: e.target.checked })))} /></th>
                    <th>N.</th><th>Titolo</th><th>Contenuto</th><th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.songs.map((s, i) => {
                    const r = rows[i];
                    if (!r) return null;
                    const match = matchOf(r);
                    const chords = s.content.chords?.length ?? 0;
                    const notes = [...s.warnings];
                    if (!isValidContent(s.content)) notes.push('Testo non valido.');
                    return (
                      <tr key={i}>
                        <td><input type="checkbox" aria-label={`Importa ${r.title}`} checked={r.include} onChange={(e) => setRow(i, { include: e.target.checked })} /></td>
                        <td><input className="input" style={{ width: '5em' }} inputMode="numeric" aria-label="Numero" value={r.number ?? ''} onChange={(e) => setRow(i, { number: e.target.value ? Number(e.target.value.replace(/\D/g, '')) || null : null })} /></td>
                        <td style={{ minWidth: 220 }}>
                          <input className="input" aria-label="Titolo" value={r.title} maxLength={200} onChange={(e) => setRow(i, { title: e.target.value })} />
                          <details className="small"><summary className="muted">Anteprima</summary><pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{plainText(s.content)}</pre></details>
                        </td>
                        <td className="small">{s.content.sections.length} sezioni{chords ? ` · ${chords} accordi` : ''}</td>
                        <td className="small">
                          {match && <div><span className="badge badge--warning">Già presente</span> <Link to={`/admin/canti/${match.id}`}>{match.number ? `${match.number}. ` : ''}{match.title}</Link></div>}
                          {notes.length > 0 && <div className="muted">{notes.join(' ')}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {parsed && parsed.songs.length > 0 && (
        <section className="stack">
          <h3>4. Salva</h3>
          <div className="form-row">
            <Field label="Stato">
              <select className="select" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                <option value="draft">Bozza (visibile solo agli amministratori)</option>
                <option value="published">Pubblicato</option>
              </select>
            </Field>
            <Field label="Diritti del testo">
              <select className="select" value={rights} onChange={(e) => setRights(e.target.value as RightsStatus)}>
                {(Object.keys(RIGHTS_LABEL) as RightsStatus[]).map((k) => <option key={k} value={k}>{RIGHTS_LABEL[k]}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Fonte del testo"><input className="input" maxLength={500} value={source} onChange={(e) => setSource(e.target.value)} /></Field>
          <Field label="Note sui diritti (interne)"><input className="input" maxLength={1000} value={rightsNote} onChange={(e) => setRightsNote(e.target.value)} /></Field>
          <Field label="Se un canto c'è già (stesso numero o stesso titolo)">
            <select className="select" value={policy} onChange={(e) => setPolicy(e.target.value as DuplicatePolicy)}>
              <option value="skip">Saltalo</option>
              <option value="update">Aggiornalo con il nuovo testo (resta la cronologia)</option>
            </select>
          </Field>
          {saving && (
            <div className="stack-sm" aria-live="polite">
              <span className="small">Salvataggio {saving.done} di {saving.total}…</span>
              <progress max={saving.total} value={saving.done} style={{ width: '100%' }} />
            </div>
          )}
          <div><Button variant="primary" icon="check" loading={!!saving} disabled={!selected.length} onClick={save}>Salva {selected.length} canti</Button></div>
        </section>
      )}

      {report && (
        <Alert tone={report.failed.length ? 'warning' : 'success'} title="Importazione terminata">
          {report.created} creati, {report.updated} aggiornati, {report.skipped} saltati perché già presenti{report.failed.length ? `, ${report.failed.length} non salvati:` : '.'}
          {report.failed.length > 0 && <ul style={{ margin: 0, paddingLeft: '1.2em' }}>{report.failed.map((f, i) => <li key={i}>{f.title}: {f.error}</li>)}</ul>}
        </Alert>
      )}
    </div>
  );
}
