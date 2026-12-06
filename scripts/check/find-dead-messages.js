// Finds the message keys in _locales/en/messages.json that no runtime source
// asks for. scripts/check/check-locales.js only compares locales with each
// other; this finds copy left behind by a removed feature.
//
//   node scripts/check/find-dead-messages.js           list the dead keys
//   node scripts/check/find-dead-messages.js --check   exit 1 when any remain
//
// Runtime sources are every non-test file the extension runs: TypeScript and
// stylesheets under src/, the root manifest.json and newtab.html, the pages
// under src/, and the JSON/HTML assets a surface loads. Tests and the scripts/
// folder are not runtime sources; copy only a test asks for is dead.
//
// A key counts as referenced when:
//   1. its full name appears as a string literal in a runtime file, including
//      data-i18n attributes and __MSG_key__ manifest references;
//   2. it starts with the static prefix of a template literal or a leading
//      string concatenation passed to a translate call (t, formatMessage,
//      getMessage, chrome.i18n.getMessage) or stored in a key field such as
//      titleKey/descKey/labelKey/messageKey/nameKey. So
//      t(`status_${code}`) and { labelKey: 'mode_' + value } keep every
//      status_* / mode_* key;
//   3. it is in the allow-list the repository test passes in, for a reference
//      the detector cannot see (documented there with its reason).
//
// Message names assembled in another way (an array joined at runtime, a name
// read from storage) cannot be inferred here. Add such a key to the test's
// allow-list rather than leaving the detector guessing.
'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '..', '..');
const SOURCE_LOCALE = 'en';
// A key field in the tables that name settings, menu rows and dialogs.
const KEY_FIELD_RE = /(?:^|[^\w$])(?:titleKey|descKey|labelKey|messageKey|nameKey|ariaLabelKey|reasonKey|shortcutLabelKey)\s*[:=]\s*/g;
// The helper functions every surface reads its copy through.
const TRANSLATE_CALL_RE = /(?:^|[^\w$])(?:t|formatMessage|getMessage)\s*\(\s*/g;

// A comment-free copy of a source file. Quoted strings stay as they are so
// keys inside them remain visible; comments do not, so a key named in a stale
// comment is not mistaken for one a surface asks for.
function stripComments(text, kind) {
  if (kind === 'html') {
    return text.replace(/<!--[\s\S]*?-->/g, ' ');
  }
  if (kind === 'css') {
    return text.replace(/\/\*[\s\S]*?\*\//g, ' ');
  }
  if (kind === 'json') {
    return text;
  }
  let result = '';
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    const next = text[index + 1];
    if (character === '/' && next === '/') {
      const end = text.indexOf('\n', index);
      index = end === -1 ? text.length : end;
      result += '\n';
      continue;
    }
    if (character === '/' && next === '*') {
      const end = text.indexOf('*/', index + 2);
      index = end === -1 ? text.length : end + 2;
      result += ' ';
      continue;
    }
    if (character === "'" || character === '"' || character === '`') {
      const quote = character;
      result += character;
      index += 1;
      while (index < text.length) {
        const current = text[index];
        result += current;
        index += 1;
        if (current === '\\' && index < text.length) {
          result += text[index];
          index += 1;
          continue;
        }
        if (current === quote) {
          break;
        }
      }
      continue;
    }
    result += character;
    index += 1;
  }
  return result;
}

// Every quoted string in a source file. Template literals without ${} are
// strings too; a template with ${} keeps only the static prefix (before the
// first substitution), which the prefix pass may use.
function collectStringLiterals(text, kind) {
  const literals = [];
  if (kind === 'html') {
    let match;
    const attribute = /(?:^|\s)(?:[A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
    while ((match = attribute.exec(text))) {
      literals.push(match[2] === undefined ? match[3] : match[2]);
    }
    return literals;
  }
  if (kind === 'json' || kind === 'css') {
    let match;
    const quoted = /(["'])((?:\\.|(?!\1)[^\\])*)\1/g;
    while ((match = quoted.exec(text))) {
      literals.push(match[2].replace(/\\(["'\\/bfnrt])/g, '$1'));
    }
    return literals;
  }
  let index = 0;
  while (index < text.length) {
    const character = text[index];
    if (character !== "'" && character !== '"' && character !== '`') {
      index += 1;
      continue;
    }
    const quote = character;
    const start = index + 1;
    let value = '';
    let closed = false;
    let interpolated = false;
    index = start;
    while (index < text.length) {
      const current = text[index];
      if (current === '\\' && index + 1 < text.length) {
        value += text[index + 1];
        index += 2;
        continue;
      }
      if (current === quote) {
        closed = true;
        index += 1;
        break;
      }
      if (quote === '`' && current === '$' && text[index + 1] === '{') {
        // A template with a substitution is not a full key; its static prefix
        // is collected by collectDynamicPrefixes where a translate call or a
        // key field uses it. Calls inside the substitution still ask for
        // their own copy, so scan the expression too.
        interpolated = true;
        const expressionEnd = skipTemplateExpression(text, index + 2);
        literals.push(...collectStringLiterals(text.slice(index + 2, expressionEnd - 1), 'script'));
        index = expressionEnd;
        continue;
      }
      value += current;
      index += 1;
    }
    if (closed && value && !interpolated) {
      literals.push(value);
    }
  }
  return literals;
}

// The index just past the } that closes the ${...} starting at index.
function skipTemplateExpression(text, index) {
  let depth = 1;
  while (index < text.length && depth > 0) {
    const character = text[index];
    if (character === '{') {
      depth += 1;
    } else if (character === '}') {
      depth -= 1;
    } else if (character === "'" || character === '"' || character === '`') {
      const quote = character;
      index += 1;
      while (index < text.length) {
        if (text[index] === '\\') {
          index += 2;
          continue;
        }
        if (text[index] === quote) {
          break;
        }
        index += 1;
      }
    }
    index += 1;
  }
  return index;
}

// The static prefixes introduced by a template literal or a leading string
// concatenation after a translate call or a key field.
function collectDynamicPrefixes(code) {
  const prefixes = [];
  const contexts = [];
  TRANSLATE_CALL_RE.lastIndex = 0;
  while (TRANSLATE_CALL_RE.exec(code)) {
    contexts.push(TRANSLATE_CALL_RE.lastIndex);
  }
  KEY_FIELD_RE.lastIndex = 0;
  while (KEY_FIELD_RE.exec(code)) {
    contexts.push(KEY_FIELD_RE.lastIndex);
  }
  contexts.forEach((start) => {
    let index = start;
    while (index < code.length && /\s/.test(code[index])) {
      index += 1;
    }
    if (code[index] === '`') {
      const end = code.indexOf('${', index + 1);
      const close = code.indexOf('`', index + 1);
      if (end !== -1 && (close === -1 || end < close)) {
        prefixes.push(code.slice(index + 1, end));
      }
      return;
    }
    if (code[index] !== "'" && code[index] !== '"') {
      return;
    }
    const quote = code[index];
    let value = '';
    index += 1;
    while (index < code.length) {
      if (code[index] === '\\' && index + 1 < code.length) {
        value += code[index + 1];
        index += 2;
        continue;
      }
      if (code[index] === quote) {
        break;
      }
      value += code[index];
      index += 1;
    }
    let after = index + 1;
    while (after < code.length && /\s/.test(code[after])) {
      after += 1;
    }
    if (code[after] === '+') {
      prefixes.push(value);
    }
  });
  return prefixes.filter((prefix) => prefix.length > 0);
}

function walk(directory, out = []) {
  if (!fs.existsSync(directory)) {
    return out;
  }
  fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else {
      out.push(full);
    }
  });
  return out;
}

function sourceKind(file) {
  const extension = path.extname(file).toLowerCase();
  if (extension === '.html') {
    return 'html';
  }
  if (extension === '.css') {
    return 'css';
  }
  if (extension === '.json') {
    return 'json';
  }
  return 'script';
}

// The runtime files the detector reads, relative to the repository root.
function listRuntimeFiles(root = REPO_ROOT) {
  const files = [];
  walk(path.join(root, 'src'), files);
  const runtime = files.filter((file) =>
    /\.(?:ts|tsx|js|jsx|css|html)$/.test(file) &&
    !/\.test\.tsx?$/.test(file) &&
    !/\.d\.ts$/.test(file));
  const pages = [
    path.join(root, 'manifest.json'),
    path.join(root, 'newtab.html')
  ].filter((file) => fs.existsSync(file));
  const assets = walk(path.join(root, 'assets'))
    .filter((file) => /\.(?:json|html)$/.test(file));
  return [...runtime, ...pages, ...assets];
}

function readLocaleKeys(root = REPO_ROOT) {
  const file = path.join(root, '_locales', SOURCE_LOCALE, 'messages.json');
  return Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')));
}

// The keys a runtime source asks for, and the dynamic prefixes it builds
// them from.
function collectRuntimeReferences(root = REPO_ROOT) {
  const referenced = new Set();
  const dynamicPrefixes = new Set();
  listRuntimeFiles(root).forEach((file) => {
    const kind = sourceKind(file);
    const text = stripComments(fs.readFileSync(file, 'utf8'), kind);
    collectStringLiterals(text, kind).forEach((literal) => {
      referenced.add(literal);
    });
    if (kind === 'script') {
      collectDynamicPrefixes(text).forEach((prefix) => dynamicPrefixes.add(prefix));
    }
    if (kind === 'json') {
      // The manifest's __MSG_key__ values name locale strings.
      let match;
      const msg = /__MSG_([A-Za-z0-9_]+)__/g;
      while ((match = msg.exec(text))) {
        referenced.add(match[1]);
      }
    }
  });
  return { referenced, dynamicPrefixes };
}

// The keys no runtime source references. `allowlist` holds keys referenced in
// a way the detector cannot see; `prefixAllowlist` holds dynamic prefixes the
// test documents.
function findDeadMessages({ root = REPO_ROOT, allowlist = [], prefixAllowlist = [] } = {}) {
  const keys = readLocaleKeys(root);
  const { referenced, dynamicPrefixes } = collectRuntimeReferences(root);
  const allowed = new Set(allowlist);
  const prefixes = [...new Set([...dynamicPrefixes, ...prefixAllowlist])];
  const dead = keys.filter((key) => {
    if (allowed.has(key) || referenced.has(key)) {
      return false;
    }
    return !prefixes.some((prefix) => key.startsWith(prefix));
  });
  return { keys, referenced, dynamicPrefixes: [...dynamicPrefixes], dead };
}

function main(argv) {
  const check = argv.includes('--check');
  const { keys, dynamicPrefixes, dead } = findDeadMessages();
  console.log(`${keys.length} message keys; ${dynamicPrefixes.length} dynamic prefix(es): ` +
    `${dynamicPrefixes.map((prefix) => `${prefix}*`).join(', ') || '(none)'}`);
  if (dead.length === 0) {
    console.log('Every message key is referenced.');
    return 0;
  }
  console.log(`${dead.length} unreferenced message key(s):`);
  dead.forEach((key) => console.log(`  ${key}`));
  if (check) {
    console.error('Remove the unreferenced keys from both locales, or document why the key is not dead.');
    return 1;
  }
  return 0;
}

module.exports = {
  REPO_ROOT,
  collectDynamicPrefixes,
  collectRuntimeReferences,
  collectStringLiterals,
  findDeadMessages,
  listRuntimeFiles,
  readLocaleKeys,
  stripComments
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
