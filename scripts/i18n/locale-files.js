// Reading the UI copy files: _locales/<locale>/messages.json.
const fs = require('fs');
const path = require('path');
const { importSource } = require('../node/source-module');

const REPO_ROOT = path.join(__dirname, '..', '..');
const SOURCE_LOCALE = 'en';

function messagesPath(locale) {
  return path.join(REPO_ROOT, '_locales', locale, 'messages.json');
}

function readMessages(locale) {
  const file = messagesPath(locale);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

// The _locales folders the extension ships, from the one list the UI reads
// (src/domain/settings/locale.ts).
async function readUiLocaleIds() {
  const { UI_LOCALES } = await importSource('src/domain/settings/locale.ts');
  return UI_LOCALES.map((entry) => entry.id);
}

// The {name} tokens a string fills in at runtime.
function getTemplateTokens(value) {
  return (String(value).match(/\{[A-Za-z0-9_]+\}/g) || []).sort();
}

function countLineBreaks(value) {
  return (String(value).match(/\n/g) || []).length;
}

module.exports = {
  REPO_ROOT,
  SOURCE_LOCALE,
  messagesPath,
  readMessages,
  readUiLocaleIds,
  getTemplateTokens,
  countLineBreaks
};
