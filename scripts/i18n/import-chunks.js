// Merges translated chunks back into the locale files:
//   node scripts/i18n/import-chunks.js <work-dir> [locale ...]
// Reads every <work-dir>/<locale>/out-NN.json written for export-chunks.js
// and writes _locales/<locale>/messages.json in the English key order.
// Run scripts/check/check-locales.js afterwards.
const fs = require('fs');
const path = require('path');
const files = require('./locale-files');

async function main() {
  const uiLocales = await files.readUiLocales();
  const [workDir, ...requested] = process.argv.slice(2);
  if (!workDir) {
    console.error('Usage: node scripts/i18n/import-chunks.js <work-dir> [locale ...]');
    process.exit(1);
  }
  const locales = requested.length
    ? requested
    : fs.readdirSync(workDir).filter((name) => uiLocales.ids.includes(name));
  const sourceMessages = files.readMessages(files.SOURCE_LOCALE);
  let failed = false;

  locales.forEach((locale) => {
    const localeDir = path.join(workDir, locale);
    const chunkNames = fs.existsSync(localeDir)
      ? fs.readdirSync(localeDir).filter((name) => /^out-\d+\.json$/.test(name)).sort()
      : [];
    const translated = {};
    chunkNames.forEach((name) => {
      try {
        Object.assign(translated, JSON.parse(fs.readFileSync(path.join(localeDir, name), 'utf8')));
      } catch (error) {
        console.error(`${locale}/${name}: ${error.message}`);
        failed = true;
      }
    });

    const messages = files.readMessages(locale) || {};
    const nextMessages = {};
    Object.keys(sourceMessages).forEach((key) => {
      const text = translated[`m:${key}`];
      if (typeof text === 'string' && text.trim()) {
        nextMessages[key] = { message: text };
      } else if (messages[key]) {
        nextMessages[key] = messages[key];
      }
    });
    files.writeMessages(locale, nextMessages);

    console.log(`${locale}: ${Object.keys(nextMessages).length}/${Object.keys(sourceMessages).length} messages, ` +
      `(${chunkNames.length} chunk file(s))`);
  });
  if (failed) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
