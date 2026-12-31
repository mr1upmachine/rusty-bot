import type { Client } from 'discord.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type Server } from 'node:http';

import { SHUFFLE_PATH } from './patterns.ts';
import { readSettings } from './settings.ts';
import { shuffleNames } from './voice-names.ts';

type Reply = readonly [status: number, body: unknown];

const digest = (text: string): Buffer =>
  createHash('sha256').update(text).digest();

const answer = async (client: Client, route: string): Promise<Reply> => {
  const [method, path = ''] = route.split(' ');
  if (route === 'GET /api/guilds') {
    return [
      200,
      client.guilds.cache.map(({ id, name }) => ({
        id,
        name,
        ...readSettings(id)
      }))
    ];
  }
  const guild = client.guilds.cache.get(SHUFFLE_PATH.exec(path)?.[1] ?? '');
  return method === 'POST' && guild
    ? [200, await shuffleNames(guild)]
    : [404, { error: `There's no ${route}` }];
};

/** Lets other programs control the bot. */
export const createApi = (client: Client, token: string): Server =>
  createServer((request, response) => {
    const isAuthorized = timingSafeEqual(
      digest(request.headers.authorization ?? ''),
      digest(`Bearer ${token}`)
    );
    const reply: Promise<Reply> = isAuthorized
      ? answer(client, `${request.method ?? ''} ${request.url ?? ''}`)
      : Promise.resolve([401, { error: 'Wrong or missing token' }]);

    void reply
      .catch((error: unknown): Reply => {
        console.error('API call failed:', error);
        return [500, { error: 'Something went wrong' }];
      })
      .then(([status, body]) => {
        response
          .writeHead(status, { 'content-type': 'application/json' })
          .end(JSON.stringify(body));
      });
  });
