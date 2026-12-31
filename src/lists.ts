import { ActivityType, type ActivityOptions } from 'discord.js';
import { readFileSync } from 'node:fs';

import { ACTIVITY_LINE, BLANK_LINES, THEME_TITLE } from './patterns.ts';

/** Names that belong together, such as "Elden Ring Locations". */
export type Theme = {
  readonly title: string;
  readonly names: readonly string[];
};

const ACTIVITY_TYPES: Readonly<Record<string, ActivityType>> = {
  'Playing': ActivityType.Playing,
  'Listening to': ActivityType.Listening,
  'Watching': ActivityType.Watching,
  'Competing in': ActivityType.Competing
};

/** The lines that aren't blank or comments. */
const readLines = (text: string): string[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('//'));

export const parseThemes = (text: string): Theme[] =>
  text
    .split(BLANK_LINES)
    .map((block) => ({
      title: THEME_TITLE.exec(block)?.[1]?.trim() ?? 'Untitled',
      names: readLines(block)
    }))
    .filter(({ names }) => names.length > 0);

export const parseActivities = (text: string): ActivityOptions[] =>
  readLines(text).map((line) => {
    const [, type = '', name = ''] = ACTIVITY_LINE.exec(line) ?? [];
    return { type: ACTIVITY_TYPES[type] ?? ActivityType.Custom, name };
  });

const readList = (name: string): string =>
  readFileSync(new URL(`../lists/${name}.txt`, import.meta.url), 'utf8');

export const themes = parseThemes(readList('voice-channel-names'));
export const activities = parseActivities(readList('activity-messages'));

/** `items` must not be empty. */
export const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)] as T;
