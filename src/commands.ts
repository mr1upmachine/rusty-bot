import {
  ChannelType,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type Interaction
} from 'discord.js';

import packageJson from '../package.json' with { type: 'json' };
import { parseNameColor, toHex } from './color.ts';
import { readSettings, saveSettings } from './settings.ts';
import { UserError } from './user-error.ts';
import {
  FREQUENCIES,
  parseCron,
  scheduleShuffles,
  shuffleNames
} from './voice-names.ts';

type CommandInteraction = ChatInputCommandInteraction<'cached'>;

/** Each command returns its reply, which only the user sees. */
const handlers: Readonly<
  Record<string, (interaction: CommandInteraction) => string | Promise<string>>
> = {
  about: () =>
    `I'm Rusty Bot \`${packageJson.version}\`! If you want to contribute, check us out at <${packageJson.homepage}>`,

  color: async ({ guild, member, options }) => {
    const hex = toHex(parseNameColor(options.getString('hex', true)));
    const name = `USER-${member.id}`;
    const colors = { primaryColor: hex };
    const existing = guild.roles.cache.find((role) => role.name === name);
    const role = existing
      ? await existing.edit({ colors })
      : await guild.roles.create({ name, colors, permissions: [] });
    await member.roles.add(role);
    return `Your name is now \`${hex}\`.`;
  },

  shuffle: async ({ guild }) => {
    const { theme, renamed, failed } = await shuffleNames(guild);
    const mention = (ids: readonly string[]): string =>
      ids.map((id) => `<#${id}>`).join(' ');
    return (
      [
        renamed.length > 0 && `**${theme}:** ${mention(renamed)}`,
        failed.length > 0 &&
          `I couldn't rename ${mention(failed)}. Discord allows two renames per channel every 10 minutes, and I need Manage Channels and Connect.`
      ]
        .filter(Boolean)
        .join('\n') ||
      'No voice channels get random names yet. Add one with `/config voice-channel`.'
    );
  },

  config: ({ guild, options }) => {
    if (options.getSubcommand() === 'schedule') {
      saveSettings(guild.id, {
        cron: parseCron(options.getString('frequency', true))
      });
      scheduleShuffles(guild);
      return 'Schedule saved.';
    }
    const { id } = options.getChannel('channel', true);
    const enabled = options.getBoolean('enabled', true);
    const others = readSettings(guild.id).channels.filter(
      (channel) => channel !== id
    );
    saveSettings(guild.id, { channels: enabled ? [...others, id] : others });
    return `Random names are now ${enabled ? 'on' : 'off'} for <#${id}>.`;
  }
};

const command = (name: string, description: string): SlashCommandBuilder =>
  new SlashCommandBuilder()
    .setName(name)
    .setDescription(description)
    .setContexts(InteractionContextType.Guild);

export const commands = [
  command('about', 'Show my version and where to contribute'),
  command('color', 'Change the color of your name').addStringOption((option) =>
    option
      .setName('hex')
      .setDescription('A hex color, such as #1B9403')
      .setRequired(true)
  ),
  command(
    'shuffle',
    'Give the voice channels new random names now'
  ).setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  command('config', 'Set up random voice channel names')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand((subcommand) =>
      subcommand
        .setName('voice-channel')
        .setDescription('Turn random names on or off for a voice channel')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('The voice channel')
            .addChannelTypes(ChannelType.GuildVoice)
            .setRequired(true)
        )
        .addBooleanOption((option) =>
          option
            .setName('enabled')
            .setDescription('Whether it gets random names')
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('schedule')
        .setDescription('Set how often the names change')
        .addStringOption((option) =>
          option
            .setName('frequency')
            .setDescription('Pick one, or type a cron expression')
            .setAutocomplete(true)
            .setRequired(true)
        )
    )
];

const run = async (interaction: CommandInteraction): Promise<string> => {
  try {
    return (
      (await handlers[interaction.commandName]?.(interaction)) ??
      "I don't know that command."
    );
  } catch (error) {
    if (error instanceof UserError) {
      return error.message;
    }
    console.error(`/${interaction.commandName} failed:`, error);
    return 'Something went wrong. An admin can check my permissions, my place in the role list, and my logs.';
  }
};

export const handleInteraction = async (
  interaction: Interaction
): Promise<void> => {
  try {
    if (interaction.isAutocomplete()) {
      const typed = interaction.options.getFocused().toLowerCase();
      await interaction.respond(
        FREQUENCIES.filter(({ name }) => name.toLowerCase().includes(typed))
      );
    } else if (
      interaction.isChatInputCommand() &&
      interaction.inCachedGuild()
    ) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await interaction.editReply(await run(interaction));
    }
  } catch (error) {
    console.error("Couldn't answer an interaction:", error);
  }
};
