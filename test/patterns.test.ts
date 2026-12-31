import { describe, expect, it } from 'vitest';

import * as patterns from '../src/patterns.ts';

type Case = {
  readonly name: keyof typeof patterns;
  readonly groups: readonly (readonly [string, readonly string[]])[];
  readonly rejected: readonly string[];
};

describe.each<Case>([
  {
    name: 'SHORT_HEX_COLOR',
    groups: [
      ['#abc', ['a', 'b', 'c']],
      ['F80', ['F', '8', '0']]
    ],
    rejected: ['', '#ab', '#abcd', '#abg', '##abc', ' abc']
  },
  {
    name: 'LONG_HEX_COLOR',
    groups: [
      ['#1B9403', ['1B', '94', '03']],
      ['ffffff', ['ff', 'ff', 'ff']]
    ],
    rejected: ['', '#1B940', '#1B94033', '#1B940G', '##1B9403']
  },
  {
    name: 'BLANK_LINES',
    groups: [
      ['a\n\nb', []],
      ['a\r\n\r\nb', []],
      ['a\n  \n\nb', []]
    ],
    rejected: ['a\nb', 'a\r\nb']
  },
  {
    name: 'THEME_TITLE',
    groups: [
      ['// @title Elden Ring\nLimgrave', ['Elden Ring']],
      ['// @author Bo\r\n//@title Fruit\r\nApple', ['Fruit']]
    ],
    rejected: ['@title Fruit', '// @title', '// @author Bo', 'x // @title Y']
  },
  {
    name: 'ACTIVITY_LINE',
    groups: [
      ['Playing with fire 🔥', ['Playing', 'with fire 🔥']],
      ['Listening to you whine', ['Listening to', 'you whine']],
      ['Competing in the rat race', ['Competing in', 'the rat race']]
    ],
    rejected: ['Playing', 'Listening you', 'playing chess', 'Streaming games']
  },
  {
    name: 'SHUFFLE_PATH',
    groups: [['/api/guilds/123/shuffle', ['123']]],
    rejected: [
      '/api/guilds//shuffle',
      '/api/guilds/abc/shuffle',
      '/x/api/guilds/1/shuffle'
    ]
  }
])('$name', ({ name, groups, rejected }) => {
  it.each(groups)('reads %j', (text, expected) => {
    expect(patterns[name].exec(text)?.slice(1)).toEqual(expected);
  });

  it.each(rejected)('rejects %j', (text) => {
    expect(patterns[name].test(text)).toBe(false);
  });
});
