import { Cron } from 'croner';
import type { Guild } from 'discord.js';

import { pick, themes, type Theme } from './lists.ts';
import { readSettings } from './settings.ts';
import { UserError } from './user-error.ts';

export type ShuffleResult = {
  readonly theme: string;
  /** Channel ids. */
  readonly renamed: readonly string[];
  readonly failed: readonly string[];
};

export const FREQUENCIES = [
  { name: 'Hourly', value: '0 * * * *' },
  { name: 'Twice daily', value: '0 0,12 * * *' },
  { name: 'Daily', value: '0 0 * * *' },
  { name: 'Twice weekly', value: '0 0 * * SUN,THU' },
  { name: 'Weekly', value: '0 0 * * SUN' },
  { name: 'Monthly', value: '0 0 1 * *' }
];

/** Discord allows two renames per channel every 10 minutes. */
const MIN_GAP_MS = 10 * 60_000;

const nextRuns = (cron: string): number[] => {
  try {
    return new Cron(cron, { paused: true, timezone: 'UTC' })
      .nextRuns(100)
      .map(Number);
  } catch {
    return [];
  }
};

/** Returns the trimmed expression, or throws if it's wrong or runs too often. */
export const parseCron = (text: string): string => {
  const cron = text.trim();
  const runs = nextRuns(cron);
  if (runs.length === 0) {
    throw new UserError(
      `\`${text}\` isn't a cron expression that ever runs. https://crontab.guru can help you write one.`
    );
  }
  if (runs.some((run, i) => run - (runs[i - 1] ?? -Infinity) < MIN_GAP_MS)) {
    throw new UserError(
      'Discord limits channel renames, so leave at least 10 minutes between them.'
    );
  }
  return cron;
};

/** Picks `count` different names, numbering the rest if the theme runs out. */
export const drawNames = ({ names }: Theme, count: number): string[] => {
  const shuffled = names
    .map((name) => ({ name, order: Math.random() }))
    .sort((a, b) => a.order - b.order);
  return Array.from(
    { length: count },
    (_, i) => shuffled[i]?.name ?? `Voice Channel ${i + 1 - names.length}`
  );
};

export const shuffleNames = async (guild: Guild): Promise<ShuffleResult> => {
  const channels = readSettings(guild.id)
    .channels.map((id) => guild.channels.cache.get(id))
    .filter((channel) => channel !== undefined);
  const theme = pick(themes);
  const names = drawNames(theme, channels.length);

  const renames = await Promise.all(
    channels.map(async (channel, i) => {
      try {
        await channel.setName(names[i] ?? '');
        return { id: channel.id, ok: true };
      } catch (error) {
        console.warn(`Couldn't rename channel ${channel.id}:`, error);
        return { id: channel.id, ok: false };
      }
    })
  );
  return {
    theme: theme.title,
    renamed: renames.filter(({ ok }) => ok).map(({ id }) => id),
    failed: renames.filter(({ ok }) => !ok).map(({ id }) => id)
  };
};

const jobs = new Map<string, Cron>();

/** Starts the guild's schedule, replacing the one that was running. */
export const scheduleShuffles = (guild: Guild): void => {
  jobs.get(guild.id)?.stop();
  jobs.set(
    guild.id,
    new Cron(
      readSettings(guild.id).cron,
      { catch: console.error },
      async () => {
        await shuffleNames(guild);
      }
    )
  );
};
