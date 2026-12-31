/** Three hex digits, with or without the leading `#`, one group per channel. */
export const SHORT_HEX_COLOR = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i;

/** Six hex digits, with or without the leading `#`, one group per channel. */
export const LONG_HEX_COLOR = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

/** One or more blank lines, which separate themes in a list file. */
export const BLANK_LINES = /\n\s*\n/;

/** A theme's `// @title Some Title` line. */
export const THEME_TITLE = /^\/\/\s*@title\s+(.+)$/m;

/** A line in the activity list, such as `Listening to police scanners`. */
export const ACTIVITY_LINE =
  /^(Playing|Listening to|Watching|Competing in) (.+)$/;

/** The API path that shuffles one guild's channel names. */
export const SHUFFLE_PATH = /^\/api\/guilds\/(\d+)\/shuffle$/;
