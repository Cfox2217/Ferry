import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { readRepoJson } from './repository';

// Every message key in _locales/en/messages.json must be asked for by a
// runtime source, so copy left behind by a removed feature cannot accumulate.
// scripts/check/find-dead-messages.js does the detection; npm run check:locales
// and its --strict form keep the two locales parallel, and this test keeps
// their key list honest.

interface DeadMessageFinder {
  findDeadMessages(options?: {
    allowlist?: readonly string[];
    prefixAllowlist?: readonly string[];
  }): { keys: string[]; dynamicPrefixes: string[]; dead: string[] };
}

function isDeadMessageFinder(value: unknown): value is DeadMessageFinder {
  return typeof value === 'object' && value !== null && typeof Reflect.get(value, 'findDeadMessages') === 'function';
}

const exported: unknown = createRequire(import.meta.url)('../../scripts/check/find-dead-messages.js');
if (!isDeadMessageFinder(exported)) {
  throw new Error('scripts/check/find-dead-messages.js exports no findDeadMessages');
}
const finder = exported;

// Keys a runtime surface asks for in a way the detector cannot see, each with
// the reason. Add an entry only after checking that the key is still needed:
// a name read from storage, an array joined at runtime or a name a browser
// passes in. The detector already follows string literals, manifest __MSG__
// references, data-i18n attributes and the static prefix of a translate call
// or key field built with a template literal or string concatenation.
const ALLOWED_UNREFERENCED: ReadonlyArray<readonly [key: string, reason: string]> = [
  // No entry today: every key is named by a string literal or a dynamic
  // prefix the detector follows.
];

describe('locale messages', () => {
  it('names every key in the reference locale in a runtime source', () => {
    const allowlist = ALLOWED_UNREFERENCED.map(([key]) => key);
    const { dead } = finder.findDeadMessages({ allowlist });

    expect(dead, `Unreferenced messages (add a runtime use, or document the key in ALLOWED_UNREFERENCED):\n${dead.join('\n')}`)
      .toEqual([]);
  });

  it('keeps the allow-list entries real and documented', () => {
    const keys = new Set(Object.keys(readRepoJson('_locales/en/messages.json')));
    const problems = ALLOWED_UNREFERENCED.flatMap(([key, reason]) => [
      ...(keys.has(key) || !key ? [`${key} is not in _locales/en/messages.json`] : []),
      ...(reason.trim() ? [] : [`${key} has no reason`])
    ]);

    expect(problems).toEqual([]);
  });

  it('keeps the two written locales key-for-key parallel', () => {
    const english = Object.keys(readRepoJson('_locales/en/messages.json')).sort();
    const simplifiedChinese = Object.keys(readRepoJson('_locales/zh_CN/messages.json')).sort();

    expect(simplifiedChinese).toEqual(english);
  });
});
