import { describe, expect, it } from 'vitest';

import { drawNames, FREQUENCIES, parseCron } from '../src/voice-names.ts';

describe('parseCron', () => {
  it.each([
    ...FREQUENCIES.map(({ value }) => value),
    '*/10 * * * *',
    '0 0 29 2 *'
  ])('accepts %j', (cron) => {
    expect(parseCron(` ${cron} `)).toBe(cron);
  });

  it.each([
    ['', 'ever runs'],
    ['often', 'ever runs'],
    ['0 0 31 2 *', 'ever runs'],
    ['*/5 * * * *', '10 minutes'],
    ['0,55 * * * *', '10 minutes'],
    ['* 0 0 * * *', '10 minutes']
  ])('refuses %j: %s', (cron, reason) => {
    expect(() => parseCron(cron)).toThrow(reason);
  });
});

it('draws different names, then numbers the rest', () => {
  const names = drawNames({ title: 'Fruit', names: ['Apple', 'Fig'] }, 4);
  expect(names.slice(0, 2).sort()).toEqual(['Apple', 'Fig']);
  expect(names.slice(2)).toEqual(['Voice Channel 1', 'Voice Channel 2']);
});
