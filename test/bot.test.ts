import type { Client, Guild, Interaction } from 'discord.js';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { afterAll, expect, it, onTestFinished, vi } from 'vitest';

import { createApi } from '../src/api.ts';
import { handleInteraction } from '../src/commands.ts';
import { readSettings, saveSettings } from '../src/settings.ts';
import { scheduleShuffles } from '../src/voice-names.ts';

// The settings read DATA_DIR when they're imported.
const directory = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  process.env.DATA_DIR = mkdtempSync(`${tmpdir()}/rusty-bot-`);
  return process.env.DATA_DIR;
});
afterAll(() => {
  rmSync(directory, { recursive: true });
});

const createGuild = (
  id: string,
  roles: { id: string; name: string }[] = []
) => {
  const setName = vi.fn(() => Promise.resolve());
  const edit = vi.fn(() => Promise.resolve('edited role'));
  const create = vi.fn(() => Promise.resolve('new role'));
  const guild = {
    id,
    name: 'Test',
    channels: {
      cache: new Map(['1', '2'].map((key) => [key, { id: key, setName }]))
    },
    roles: { cache: roles.map((role) => ({ ...role, edit })), create }
  };
  return { guild: guild as unknown as Guild, setName, edit, create };
};

const run = async (
  { guild }: { guild: Guild },
  commandName: string,
  options: Record<string, unknown> = {},
  addRole = vi.fn()
): Promise<string | undefined> => {
  const get = (name: string): unknown => options[name];
  const editReply = vi.fn((text: string) => Promise.resolve(text));
  await handleInteraction({
    commandName,
    guild,
    member: { id: '7', roles: { add: addRole } },
    options: {
      getSubcommand: () => (options.frequency ? 'schedule' : 'voice-channel'),
      getString: get,
      getBoolean: get,
      getChannel: get
    },
    isAutocomplete: () => false,
    isChatInputCommand: () => true,
    inCachedGuild: () => true,
    deferReply: () => Promise.resolve(),
    editReply
  } as unknown as Interaction);
  return editReply.mock.lastCall?.[0];
};

it('turns channels on and off, and shuffles only those that are on', async () => {
  const bot = createGuild('100');
  expect(await run(bot, 'shuffle')).toContain('/config voice-channel');

  const set = (id: string, enabled: boolean) =>
    run(bot, 'config', { channel: { id }, enabled });
  expect(await set('1', true)).toBe('Random names are now on for <#1>.');
  await set('2', true);
  await set('2', true);
  expect(await set('1', false)).toBe('Random names are now off for <#1>.');
  await set('deleted', true);

  expect(await run(bot, 'shuffle')).toMatch(/^\*\*.+:\*\* <#2>$/);
  expect(bot.setName).toHaveBeenCalledTimes(1);
});

it('says which channels it could not rename', async () => {
  vi.spyOn(console, 'warn').mockReturnValue();
  const bot = createGuild('200');
  saveSettings('200', { channels: ['1', '2'] });
  bot.setName.mockRejectedValueOnce(new Error('rate limited'));
  const [renamed, failed] = (await run(bot, 'shuffle'))?.split('\n') ?? [];
  expect(renamed).toContain('<#2>');
  expect(failed).toContain("couldn't rename <#1>");
});

it('follows the saved schedule, and a new one replaces it', async () => {
  vi.useFakeTimers({ now: new Date('2026-01-01T12:30:00Z') });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const bot = createGuild('300');
  saveSettings('300', { channels: ['1'], cron: '0 * * * *' });
  scheduleShuffles(bot.guild);
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(bot.setName).toHaveBeenCalledTimes(1);

  await run(bot, 'config', { frequency: '0 0 1 1 *' });
  await vi.advanceTimersByTimeAsync(3 * 3_600_000);
  expect(bot.setName).toHaveBeenCalledTimes(1);

  expect(await run(bot, 'config', { frequency: '* * * * *' })).toContain(
    '10 minutes'
  );
  expect(readSettings('300')).toEqual({ channels: ['1'], cron: '0 0 1 1 *' });
});

it.each([
  ['creates', [], 'create', 'new role'],
  ['edits', [{ id: '9', name: 'USER-7' }], 'edit', 'edited role']
] as const)('/color %s the role and gives it', async (_, roles, call, role) => {
  const bot = createGuild('400', [...roles]);
  const addRole = vi.fn();
  expect(await run(bot, 'color', { hex: 'f80' }, addRole)).toContain('#FF8800');
  expect(bot[call]).toHaveBeenCalledWith(
    expect.objectContaining({ colors: { primaryColor: '#FF8800' } })
  );
  expect(addRole).toHaveBeenCalledWith(role);
});

it('hides unexpected errors from users', async () => {
  vi.spyOn(console, 'error').mockReturnValue();
  const bot = createGuild('500');
  bot.create.mockRejectedValue(new Error('secret'));
  const reply = await run(bot, 'color', { hex: 'f80' });
  expect(reply).toContain('Something went wrong');
  expect(reply).not.toContain('secret');
});

it('answers the API only with the right token', async () => {
  const { guild } = createGuild('600');
  saveSettings('600', { channels: ['1'] });
  // A discord.js Collection's map gives an array, unlike a Map.
  const cache = {
    get: (id: string) => (id === '600' ? guild : undefined),
    map: (describe: (guild: Guild) => unknown) => [describe(guild)]
  };
  const server = createApi(
    { guilds: { cache } } as unknown as Client,
    'secret'
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(() => {
    server.close();
  });
  const { port } = server.address() as AddressInfo;
  const call = async (method: string, path: string, token = 'secret') => {
    const response = await fetch(`http://127.0.0.1:${port}/api/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}` }
    });
    return [response.status, await response.json()];
  };

  expect(await call('GET', 'guilds')).toEqual([
    200,
    [{ id: '600', name: 'Test', channels: ['1'], cron: '0 0 * * *' }]
  ]);
  expect(await call('POST', 'guilds/600/shuffle')).toEqual([
    200,
    expect.objectContaining({ renamed: ['1'], failed: [] })
  ]);
  expect((await call('POST', 'guilds/1/shuffle'))[0]).toBe(404);
  expect((await call('GET', 'guilds/600/shuffle'))[0]).toBe(404);
  expect((await call('GET', 'guilds', 'wrong'))[0]).toBe(401);
});
