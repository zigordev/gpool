import { afterEach, describe, expect, it, vi } from 'vitest';
import { livesIn } from '../../test/time-zone.ts';
import {
  isTimeZone,
  offsetName,
  offsets,
  ownTimeZone,
  timeZoneFrom,
  zoneName,
} from './time-zone.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the time zone of the page', () => {
  it('is any that the server knows, by its name or by its offset', () => {
    expect(isTimeZone('Europe/Madrid')).toBe(true);
    expect(isTimeZone('Asia/Calcutta')).toBe(true);
    expect(isTimeZone('-03:00')).toBe(true);
    for (const other of ['Mars/Olympus', '', 'x'.repeat(61), undefined, 7]) {
      expect(isTimeZone(other)).toBe(false);
    }
  });

  it('is UTC while the cookie holds nothing it knows', () => {
    expect(timeZoneFrom('America/Bogota')).toBe('America/Bogota');
    expect(timeZoneFrom('Mars/Olympus')).toBe('UTC');
    expect(timeZoneFrom(undefined)).toBe('UTC');
  });

  it("is the browser's own, and UTC for a browser that names none that exists", () => {
    livesIn('America/Bogota');
    expect(ownTimeZone()).toBe('America/Bogota');

    livesIn('Etc/Unknown');
    expect(ownTimeZone()).toBe('UTC');
  });

  it('has a name in both languages', () => {
    expect(zoneName('Europe/Madrid', 'en')).toBe('Central European Time');
    expect(zoneName('Europe/Madrid', 'es')).toBe('hora de Europa central');
    expect(zoneName('UTC', 'es')).toBe('UTC');
  });
});

describe('the offsets on offer', () => {
  it('run from west to east, and the server knows each', () => {
    const minutes = offsets.map((offset) => {
      const [hours = 0, rest = 0] = offset.slice(1).split(':').map(Number);
      return (offset.startsWith('-') ? -1 : 1) * (hours * 60 + rest);
    });

    expect(minutes).toEqual(minutes.toSorted((a, b) => a - b));
    expect(offsets.every(isTimeZone)).toBe(true);
  });

  it('are written as the web pages of tournaments write them', () => {
    expect(offsetName('-03:00')).toBe('UTC−3');
    expect(offsetName('+00:00')).toBe('UTC');
    expect(offsetName('+05:30')).toBe('UTC+5:30');
    expect(offsetName('+14:00')).toBe('UTC+14');
  });
});
