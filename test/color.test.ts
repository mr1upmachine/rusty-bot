import { expect, it } from 'vitest';

import { parseNameColor, toHex } from '../src/color.ts';

it.each([
  ['#1B9403', '#1B9403'],
  ['1b9403', '#1B9403'],
  [' #f80 ', '#FF8800']
])('reads %j as %s', (typed, hex) => {
  expect(toHex(parseNameColor(typed))).toBe(hex);
});

it.each([
  ['red', "isn't a hex color"],
  ['#12345', "isn't a hex color"],
  ['#000000', 'too hard to read'],
  ['#36393F', 'too hard to read'],
  ['#FFFFFF', 'too hard to read']
])('refuses %j: %s', (typed, reason) => {
  expect(() => parseNameColor(typed)).toThrow(reason);
});
