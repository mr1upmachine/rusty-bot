import { ActivityType } from 'discord.js';
import { expect, it } from 'vitest';

import {
  activities,
  parseActivities,
  parseThemes,
  themes
} from '../src/lists.ts';

it('reads themes, skipping blocks of only comments', () => {
  expect(
    parseThemes('// Notes\n\n// @title Fruit\n// @author Bo\nApple\n Fig \n\n')
  ).toEqual([{ title: 'Fruit', names: ['Apple', 'Fig'] }]);
});

it.each([
  ['Playing chess', ActivityType.Playing, 'chess'],
  ['Listening to you', ActivityType.Listening, 'you'],
  ['Watching TV', ActivityType.Watching, 'TV'],
  ['Competing in darts', ActivityType.Competing, 'darts']
])('reads %j', (line, type, name) => {
  expect(parseActivities(`// Notes\n${line}\n`)).toEqual([{ type, name }]);
});

it('has only titled themes, with names Discord accepts', () => {
  expect(themes.length).toBeGreaterThan(0);
  expect(themes.filter(({ title }) => title === 'Untitled')).toEqual([]);
  expect(
    themes.flatMap(({ names }) => names).filter((name) => name.length > 100)
  ).toEqual([]);
});

it('has only activities Discord accepts', () => {
  expect(activities.length).toBeGreaterThan(0);
  expect(activities.filter(({ name }) => !name || name.length > 128)).toEqual(
    []
  );
});
