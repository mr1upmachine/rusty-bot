import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type GuildSettings = {
  /** The voice channels that get random names. */
  readonly channels: readonly string[];
  readonly cron: string;
};

type AllSettings = Readonly<Record<string, GuildSettings>>;

const DEFAULTS: GuildSettings = { channels: [], cron: '0 0 * * *' };

const directory = process.env.DATA_DIR || 'data';
const file = join(directory, 'settings.json');

export const readAllSettings = (): AllSettings => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as AllSettings;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return {};
    }
    throw error;
  }
};

export const readSettings = (guildId: string): GuildSettings =>
  readAllSettings()[guildId] ?? DEFAULTS;

export const saveSettings = (
  guildId: string,
  changes: Partial<GuildSettings>
): void => {
  const settings = {
    ...readAllSettings(),
    [guildId]: { ...readSettings(guildId), ...changes }
  };
  mkdirSync(directory, { recursive: true });
  // Renaming means a crash halfway can't leave a broken file.
  writeFileSync(`${file}.tmp`, JSON.stringify(settings, null, 2));
  renameSync(`${file}.tmp`, file);
};
