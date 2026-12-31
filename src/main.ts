import { Cron } from 'croner';
import { Client, Events, GatewayIntentBits, type Guild } from 'discord.js';

import { createApi } from './api.ts';
import { commands, handleInteraction } from './commands.ts';
import { activities, pick } from './lists.ts';
import { scheduleShuffles } from './voice-names.ts';

const { DISCORD_API_TOKEN, API_TOKEN, HTTP_PORT } = process.env;
if (!DISCORD_API_TOKEN) {
  throw new Error('DISCORD_API_TOKEN must be set');
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  // Discord holds a third rename for up to 10 minutes. Fail instead of waiting.
  rest: { rejectOnRateLimit: ['/channels'] }
});

const setUpGuild = async (guild: Guild): Promise<void> => {
  scheduleShuffles(guild);
  try {
    // This also removes any commands an older version left in the guild.
    await guild.commands.set(commands);
  } catch (error) {
    console.error(`Couldn't register commands in ${guild.name}:`, error);
  }
};

const showRandomActivity = (): void => {
  client.user?.setActivity(pick(activities));
};

client.once(Events.ClientReady, async ({ user, guilds }) => {
  console.log(`Logged in as ${user.tag} in ${guilds.cache.size} guilds`);
  new Cron('0 0 * * *', showRandomActivity);
  await Promise.all(guilds.cache.map(setUpGuild));
});
client.on(Events.GuildCreate, setUpGuild);
// Discord forgets the status whenever a new session starts.
client.on(Events.ShardReady, showRandomActivity);
client.on(Events.InteractionCreate, handleInteraction);
client.on(Events.Error, console.error);

await client.login(DISCORD_API_TOKEN);

if (API_TOKEN) {
  createApi(client, API_TOKEN).listen(Number(HTTP_PORT || 8430));
}
