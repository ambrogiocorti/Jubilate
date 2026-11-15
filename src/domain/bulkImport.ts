/**
 * Splits one long text (a .txt file, a ChordPro file or the OCR of many
 * booklet photos) into separate songs, ready for review before saving.
 *
 * Recognized song headers:
 *   - "# 12 Titolo" or "# Titolo" (recommended format)
 *   - ChordPro directives {title: …} / {t: …}, {number: …}, {key: …}
 *   - booklet mode (OCR of the printed booklet): a song number followed by a
 *     title in capital letters, on the same line or on the next lines.
 * Song bodies are then converted by importPlainText(); ChordPro inline chords
 * ("[G]Sorge la [D]luce") become chord lines above the lyrics.
 */
import { parseChord } from '../music/chord';
import type { SongContent } from './song';
import { importPlainText } from './textImport';

export interface ParsedSong {
  number: number | null;
  title: string;
  key: string | null;
  content: SongContent;
  warnings: string[];
  /** Number of the first line of the song in the source text (1-based). */
  sourceLine: number;
}

export interface SplitResult {
  songs: ParsedSong[];
  /** Text found before the first song header (ignored). */
  preamble: string;
}

export interface SplitOptions {
  /** OCR of the printed booklet: detect "123 TITOLO" headers and drop page footers. */
  booklet?: boolean;
}

const HASH_HEADER_RE = /^\s*#\s*(?:(\d{1,4})\s*[.)\-–:|]?\s*)?(.*?)\s*$/;
const DIRECTIVE_RE = /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i;
const BOOKLET_FOOTER_RE = /jubilate\s+deo|famiglia\s+di\s+nazar|comunit[aà]\s+pastorale/i;

/** True when the line is a title in capital letters (at least 3 letters, no lowercase). */
function isCapsTitle(line: string): boolean {
  const letters = line.replace(/[^\p{L}]/gu, '');
  return letters.length >= 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase() && line.length <= 90;
}

function cleanTitle(s: string): string {
  const t = s.replace(/\s+/g, ' ').replace(/^[\s.\-–:|]+|[\s.\-–:|]+$/g, '').trim();
  if (!t) return '';
  // Booklet titles are printed in capitals: turn them into sentence case.
  if (isCapsTitle(t)) {
    const lower = t.toLocaleLowerCase('it-IT');
    return lower.charAt(0).toLocaleUpperCase('it-IT') + lower.slice(1);
  }
  return t;
}

/** Converts a ChordPro line with inline chords into "chord line + lyric line". */
export function inlineChordsToColumns(line: string): string[] {
  if (!/\[[^\]\s]{1,24}\]/.test(line)) return [line];
  let lyric = '';
  let chordLine = '';
  const re = /\[([^\]\s]{1,24})\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    lyric += line.slice(last, m.index);
    last = m.index + m[0].length;
    const chord = m[1]!;
    if (!parseChord(chord)) continue;
    let col = lyric.length;
    // Keep at least one space between consecutive chords: pad the lyric if needed.
    const minCol = chordLine.length ? chordLine.length + 1 : 0;
    if (col < minCol) {
      lyric = lyric.padEnd(minCol, ' ');
      col = minCol;
    }
    chordLine = chordLine.padEnd(col, ' ') + chord;
  }
  lyric += line.slice(last);
  if (!chordLine) return [lyric];
  return lyric.trim() ? [chordLine, lyric] : [chordLine];
}

interface RawSong {
  number: number | null;
  title: string;
  key: string | null;
  lines: string[];
  sourceLine: number;
}

export function splitSongs(raw: string, opts: SplitOptions = {}): SplitResult {
  const lines = raw.replace(/\r\n?/g, '\n').replace(/ /g, ' ').split('\n');
  const songs: RawSong[] = [];
  const preamble: string[] = [];
  let current: RawSong | null = null;
  let lastNumber = 0;

  const start = (number: number | null, title: string, at: number) => {
    current = { number, title: cleanTitle(title), key: null, lines: [], sourceLine: at + 1 };
    songs.push(current);
    if (number) lastNumber = number;
  };
  const push = (l: string) => {
    if (current) current.lines.push(l);
    else preamble.push(l);
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;

    // "# 12 Titolo"
    const hash = HASH_HEADER_RE.exec(line);
    if (hash && line.trim().startsWith('#')) {
      start(hash[1] ? Number(hash[1]) : null, hash[2] ?? '', i);
      continue;
    }

    // ChordPro directives
    const dir = DIRECTIVE_RE.exec(line);
    if (dir) {
      const name = dir[1]!.toLowerCase();
      const value = (dir[2] ?? '').trim();
      const cur = current as RawSong | null;
      if (name === 'title' || name === 't') {
        if (cur && !cur.title && !cur.lines.some((l) => l.trim())) cur.title = cleanTitle(value);
        else start(null, value, i);
      } else if (name === 'number' || name === 'n' || (name === 'meta' && /^number\s+/i.test(value))) {
        const n = Number(value.replace(/^number\s+/i, ''));
        if (!cur || cur.lines.some((l) => l.trim())) start(null, '', i);
        if (Number.isInteger(n) && n > 0) (current as unknown as RawSong).number = n;
      } else if (name === 'key' || name === 'k') {
        if (cur) cur.key = value || null;
      } else if (name === 'soc' || name === 'start_of_chorus') {
        push('');
        push('Rit.');
      } else if (name === 'eoc' || name === 'end_of_chorus') {
        push('');
      } else if (name === 'chorus') {
        push('');
        push('Rit.');
        push('');
      }
      // Other directives (comments, subtitles, capo…) are ignored.
      continue;
    }

    if (opts.booklet) {
      if (BOOKLET_FOOTER_RE.test(line)) continue;
      const t = line.trim();
      // "123 TITOLO IN MAIUSCOLO"
      const inline = /^(\d{1,3})\s*[.)]?\s+(.+)$/.exec(t);
      // "123" alone, with the title in capitals on one of the next lines.
      const alone = /^(\d{1,3})$/.exec(t);
      const plausible = (n: number) => n > 0 && (lastNumber === 0 || (n > lastNumber && n <= lastNumber + 15));
      if (inline && isCapsTitle(inline[2]!) && plausible(Number(inline[1]))) {
        let title = inline[2]!;
        start(Number(inline[1]), title, i);
        while (i + 1 < lines.length && isCapsTitle(lines[i + 1]!.trim())) title += ` ${lines[++i]!.trim()}`;
        current!.title = cleanTitle(title);
        continue;
      }
      if (alone) {
        let j = i + 1;
        while (j < lines.length && !lines[j]!.trim()) j++;
        if (plausible(Number(alone[1])) && j < lines.length && isCapsTitle(lines[j]!.trim())) {
          let title = lines[j]!.trim();
          start(Number(alone[1]), title, i);
          i = j;
          while (i + 1 < lines.length && isCapsTitle(lines[i + 1]!.trim())) title += ` ${lines[++i]!.trim()}`;
          current!.title = cleanTitle(title);
          continue;
        }
        // A lone number is never lyrics (page numbers, OCR noise): drop it.
        continue;
      }
      if (/^[➤►>»]+$/.test(t)) continue;
    }

    for (const l of inlineChordsToColumns(line)) push(l);
  }

  const parsed: ParsedSong[] = songs.map((s) => {
    const body = s.lines.join('\n');
    const { content, warnings } = importPlainText(body);
    const firstLine = content.sections[0]?.lines.find((l) => l.trim()) ?? '';
    const title = s.title || firstLine.replace(/[,;:.!?]+$/, '').slice(0, 80);
    const w = [...warnings];
    if (!s.title) w.push('Titolo mancante: usata la prima riga.');
    if (s.key) content.key = s.key;
    return { number: s.number, title, key: s.key, content, warnings: w, sourceLine: s.sourceLine };
  });
  return { songs: parsed, preamble: preamble.join('\n').trim() };
}
