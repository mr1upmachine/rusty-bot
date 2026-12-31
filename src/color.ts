import { UserError } from './user-error.ts';
import { LONG_HEX_COLOR, SHORT_HEX_COLOR } from './patterns.ts';

type Rgb = readonly [number, number, number];

/** Discord's backgrounds, and how much a name must stand out from each. */
const BACKGROUNDS: readonly { rgb: Rgb; minContrast: number }[] = [
  { rgb: [54, 57, 63], minContrast: 1.5 },
  { rgb: [0, 0, 0], minContrast: 1.5 },
  { rgb: [255, 255, 255], minContrast: 1 }
];

const parseHex = (value: string): Rgb | undefined => {
  const [, ...short] = SHORT_HEX_COLOR.exec(value) ?? [];
  const [, ...long] = LONG_HEX_COLOR.exec(value) ?? [];
  const [r, g, b] = [...short.map((digit) => digit + digit), ...long].map(
    (channel) => parseInt(channel, 16)
  );
  return r === undefined || g === undefined || b === undefined
    ? undefined
    : [r, g, b];
};

/** Relative luminance, from WCAG. */
const luminance = (rgb: Rgb): number => {
  const linear = (channel: number): number => {
    const value = channel / 255;
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  };
  return (
    linear(rgb[0]) * 0.2126 + linear(rgb[1]) * 0.7152 + linear(rgb[2]) * 0.0722
  );
};

const contrast = (a: Rgb, b: Rgb): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const isReadable = (rgb: Rgb): boolean =>
  BACKGROUNDS.every(
    (background) => contrast(rgb, background.rgb) > background.minContrast
  );

/** Reads a color such as `#1B9403` or `f80`, or throws if names can't use it. */
export const parseNameColor = (value: string): Rgb => {
  const rgb = parseHex(value.trim());
  if (!rgb) {
    throw new UserError(
      `\`${value}\` isn't a hex color. Try something like \`#1B9403\`.`
    );
  }
  if (!isReadable(rgb)) {
    throw new UserError(
      `\`${value}\` is too hard to read on one of Discord's themes. Try another color.`
    );
  }
  return rgb;
};

export const toHex = (rgb: Rgb): `#${string}` =>
  `#${rgb
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
