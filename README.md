# Rusty Bot

A Discord bot for the Rusty's Bois server. It gives voice channels random themed names on a schedule and lets people color their own names.

| Command                 | Who    | Does                                                             |
| ----------------------- | ------ | ---------------------------------------------------------------- |
| `/color`                | anyone | changes the color of your name                                   |
| `/about`                | anyone | shows the version and a link here                                |
| `/shuffle`              | admins | renames the voice channels now                                   |
| `/config voice-channel` | admins | turns random names on or off for a voice channel                 |
| `/config schedule`      | admins | sets how often names change: pick one, or type a cron expression |

Names change daily until you set a schedule. Discord allows two renames per channel every 10 minutes.

## Set up the Discord app

1. Make an application in the [Developer Portal](https://discord.com/developers/applications) and copy its token from the **Bot** page. It needs no privileged intents.
2. Invite it, with your application's ID in place of `APP_ID`. This grants View Channels, Connect, Manage Channels and Manage Roles:

   ```text
   https://discord.com/oauth2/authorize?client_id=APP_ID&scope=bot%20applications.commands&permissions=269485072
   ```

3. In **Server Settings → Roles**, drag the bot's role above the roles whose colors it should override.

## Run it

```bash
git clone https://github.com/mr1upmachine/rusty-bot.git
cd rusty-bot
cp .env.example .env
```

Put your token and timezone in `.env`, then start it:

```bash
docker compose up -d --build
```

To update it, run `git pull` and start it again the same way. `docker compose logs -f` shows its logs. Its settings are in the `data` volume, which `docker compose down -v` deletes.

## API

Set `API_TOKEN` in `.env` to let other programs on your network control the bot. Send it as `Authorization: Bearer <token>`. It's plain HTTP, so don't open its port to the internet.

| Call                           | Does                                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| `GET /api/guilds`              | each guild's id, name, enabled `channels` and `cron`                                      |
| `POST /api/guilds/:id/shuffle` | renames the voice channels, and answers the `theme`, and which were `renamed` or `failed` |

## Develop

Needs Node.js 24 or newer, which runs the TypeScript directly.

```bash
npm install
npm run dev    # restarts on change; reads .env
npm run check  # everything CI checks
```

Channel names are in [lists/voice-channel-names.txt](lists/voice-channel-names.txt) and statuses in [lists/activity-messages.txt](lists/activity-messages.txt), with the rules at the top of each.
