import { describe, expect, it } from 'vitest';
import { matchFile } from './AdminOfficial';
import type { LibraryEntry } from '../../data/types';

const e = (id: string, number: number | null, title: string) => ({ id, number, title }) as LibraryEntry;
const songs = [e('a', 123, 'Santo'), e('b', null, 'Tu scendi dalle stelle'), e('c', 7, 'Salve Regina')];

describe('matchFile', () => {
  it('matches the leading booklet number', () => {
    expect(matchFile('123 - Santo.mp3', songs)).toBe('a');
    expect(matchFile('007_qualcosa.mp3', songs)).toBe('c');
  });
  it('matches the title ignoring accents, case and underscores', () => {
    expect(matchFile('TU_SCENDI_DALLE_STELLE.mp3', songs)).toBe('b');
    expect(matchFile('99 - Salve regina (coro).mp3', songs)).toBe('c');
  });
  it('returns empty when nothing fits', () => {
    expect(matchFile('canzone sconosciuta.mp3', songs)).toBe('');
  });
});
