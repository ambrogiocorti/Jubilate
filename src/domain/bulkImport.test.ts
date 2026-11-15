import { describe, expect, it } from 'vitest';
import { inlineChordsToColumns, splitSongs } from './bulkImport';

describe('splitSongs', () => {
  it('splits the recommended "# number title" format', () => {
    const { songs, preamble } = splitSongs(
      'note iniziali\n\n# 12 Primo canto\n1. Strofa uno\nriga due\n\nRit. Ritornello\n\n# 13. Secondo canto\nSolo una strofa\n\n#Senza numero\nTesto',
    );
    expect(preamble).toBe('note iniziali');
    expect(songs.map((s) => [s.number, s.title])).toEqual([[12, 'Primo canto'], [13, 'Secondo canto'], [null, 'Senza numero']]);
    expect(songs[0]!.content.sections.map((s) => s.kind)).toEqual(['verse', 'chorus']);
    expect(songs[0]!.warnings).toEqual([]);
  });

  it('keeps chord lines above lyrics', () => {
    const { songs } = splitSongs('# 1 Canto\nRe       La\nSorge la luce');
    expect(songs[0]!.content.chords).toEqual([
      { section: 'v1', line: 0, offset: 0, chord: 'Re' },
      { section: 'v1', line: 0, offset: 9, chord: 'La' },
    ]);
  });

  it('reads ChordPro files', () => {
    const { songs } = splitSongs(
      '{title: Canto nuovo}\n{number: 7}\n{key: G}\n[G]Sorge la [D]luce\n\n{soc}\n[C]Alleluia\n{eoc}\n\n{t: Altro}\nTesto',
    );
    expect(songs.map((s) => [s.number, s.title])).toEqual([[7, 'Canto nuovo'], [null, 'Altro']]);
    const c = songs[0]!.content;
    expect(c.key).toBe('G');
    expect(c.sections.map((s) => [s.kind, s.lines])).toEqual([['verse', ['Sorge la luce']], ['chorus', ['Alleluia']]]);
    expect(c.chords).toEqual([
      { section: 'v1', line: 0, offset: 0, chord: 'G' },
      { section: 'v1', line: 0, offset: 9, chord: 'D' },
      { section: 'c1', line: 0, offset: 0, chord: 'C' },
    ]);
  });

  it('finds songs in booklet OCR text and drops footers', () => {
    const text = [
      '...fine del canto precedente',
      '',
      '508 VIDI L’ACQUA',
      'Vidi l’acqua uscire dal tempio',
      '',
      'JUBILATE DEO',
      'Comunità Pastorale “Famiglia di Nazaret”',
      '509',
      'VIENI, O SIGNOR, LA TERRA',
      'IN PIANTO GEME',
      'Signore, volgi lo sguardo',
      '42',
      '➤',
      '9999 NON UN CANTO',
    ].join('\n');
    const { songs, preamble } = splitSongs(text, { booklet: true });
    expect(preamble).toContain('fine del canto precedente');
    expect(songs.map((s) => [s.number, s.title])).toEqual([[508, 'Vidi l’acqua'], [509, 'Vieni, o signor, la terra in pianto geme']]);
    expect(songs[1]!.content.sections[0]!.lines).toEqual(['Signore, volgi lo sguardo', '9999 NON UN CANTO']);
  });

  it('uses the first line when the title is missing', () => {
    const { songs } = splitSongs('#\nO luce gentile,\naltra riga');
    expect(songs[0]!.title).toBe('O luce gentile');
    expect(songs[0]!.warnings).toContain('Titolo mancante: usata la prima riga.');
  });
});

describe('inlineChordsToColumns', () => {
  it('pads consecutive chords so they do not overlap', () => {
    expect(inlineChordsToColumns('[Am][G]Ciao')).toEqual(['Am G', '   Ciao']);
    expect(inlineChordsToColumns('Nessun accordo')).toEqual(['Nessun accordo']);
    expect(inlineChordsToColumns('[C] [G]')).toEqual(['C G']);
  });
});
