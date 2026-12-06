// The New Tab clock: what the top of the page shows, and the clock's face,
// size, seconds and 12-hour time.
import { defineSetting } from './define';
import { custom, flag, integer } from './schema';

// What the top of the New Tab shows.
type NewtabTopContentMode = 'brand' | 'time' | 'off';

// A face of the clock: a font the system already has, drawn at the weight
// and spacing its digits read best at.
interface NewtabTimeFont {
  id: string;
  // Its name in English; labelKey names it in the page's language.
  label: string;
  labelKey: string;
  family: string;
  weight: number;
  // Letter spacing, in em.
  tracking: number;
  // The space around the colon and how far it rises from the baseline, in em.
  colonGap: number;
  colonShift: number;
}

const NEWTAB_TOP_CONTENT_BRAND: NewtabTopContentMode = 'brand';
const NEWTAB_TOP_CONTENT_TIME: NewtabTopContentMode = 'time';
const NEWTAB_TOP_CONTENT_OFF: NewtabTopContentMode = 'off';
// The clock's size at full window width, in px; narrower windows scale it
// down in proportion.
const NEWTAB_TIME_FONT_SIZE_MIN = 32;
const NEWTAB_TIME_FONT_SIZE_MAX = 96;
const NEWTAB_TIME_FONT_SIZE_DEFAULT = 72;
const NEWTAB_TIME_FONT_DEFAULT = 'system';

// The extension's one system stack, the same value as --lumno-font-sans in
// tokens.css.
const SYSTEM_FONT_STACK = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, " +
  "'Helvetica Neue', Arial, 'PingFang SC', sans-serif";
// The system's serif and monospace: New York and SF Mono on macOS, Palatino
// Linotype and a console face on Windows.
const SERIF_FONT_STACK = "ui-serif, 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, " +
  "'Noto Serif', serif";
const MONO_FONT_STACK = "ui-monospace, 'SF Mono', 'Cascadia Mono', Consolas, Menlo, " +
  "'DejaVu Sans Mono', monospace";

// Each face is light at display size and set a little tighter than text, so
// the digits read as one mark. Their colons are cut for lowercase text and
// sit low between lining digits; each face lifts its own to the digits'
// middle, and the stylesheet fades it.
const SYSTEM_TIME_FONT: NewtabTimeFont = Object.freeze({
  id: NEWTAB_TIME_FONT_DEFAULT,
  label: 'Sans',
  labelKey: 'newtab_time_font_sans',
  family: SYSTEM_FONT_STACK,
  weight: 300,
  tracking: -0.02,
  colonGap: 0,
  colonShift: -0.11
});
const NEWTAB_TIME_FONTS: readonly NewtabTimeFont[] = Object.freeze([
  SYSTEM_TIME_FONT,
  Object.freeze<NewtabTimeFont>({
    id: 'serif',
    label: 'Serif',
    labelKey: 'newtab_time_font_serif',
    family: SERIF_FONT_STACK,
    weight: 300,
    tracking: -0.02,
    colonGap: 0.01,
    colonShift: -0.11
  }),
  // A monospace digit fills its cell, so the face sets tighter.
  Object.freeze<NewtabTimeFont>({
    id: 'mono',
    label: 'Mono',
    labelKey: 'newtab_time_font_mono',
    family: MONO_FONT_STACK,
    weight: 300,
    tracking: -0.04,
    colonGap: -0.02,
    colonShift: -0.09
  })
]);

// The original key, from when the top of the page was a brand switch: a
// stored false still means off.
const newtabTopContentMode = defineSetting({
  key: '_x_extension_newtab_wordmark_visible_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value): NewtabTopContentMode => {
    if (value === NEWTAB_TOP_CONTENT_TIME) {
      return NEWTAB_TOP_CONTENT_TIME;
    }
    if (value === NEWTAB_TOP_CONTENT_OFF || value === false) {
      return NEWTAB_TOP_CONTENT_OFF;
    }
    return NEWTAB_TOP_CONTENT_BRAND;
  })
});

const newtabTimeFontSize = defineSetting({
  key: '_x_extension_newtab_time_font_size_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: integer({
    min: NEWTAB_TIME_FONT_SIZE_MIN,
    max: NEWTAB_TIME_FONT_SIZE_MAX,
    fallback: NEWTAB_TIME_FONT_SIZE_DEFAULT,
    blankIsMissing: true
  })
});

// The face a stored id names. The bundled faces that went away, and the
// older default "open-sans", read as the system face, so none needs a
// migration.
function getNewtabTimeFont(value: unknown): NewtabTimeFont {
  return NEWTAB_TIME_FONTS.find((font) => font.id === value) || SYSTEM_TIME_FONT;
}

const newtabTimeFont = defineSetting({
  key: '_x_extension_newtab_time_font_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value) => getNewtabTimeFont(value).id)
});

const newtabTimeSecondsVisible = defineSetting({
  key: '_x_extension_newtab_time_seconds_visible_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(false)
});

// Off keeps the 24-hour clock; on draws 1-12 with the locale's AM/PM.
const newtabTime12Hour = defineSetting({
  key: '_x_extension_newtab_time_12_hour_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(false)
});

// The settings the wordmark and clock area above the search box draws from.
const NEWTAB_TOP_CONTENT_SETTINGS = [
  newtabTopContentMode,
  newtabTimeFont,
  newtabTimeFontSize,
  newtabTimeSecondsVisible,
  newtabTime12Hour
];

export {
  NEWTAB_TOP_CONTENT_SETTINGS,
  NEWTAB_TIME_FONTS,
  NEWTAB_TIME_FONT_DEFAULT,
  NEWTAB_TIME_FONT_SIZE_DEFAULT,
  NEWTAB_TIME_FONT_SIZE_MAX,
  NEWTAB_TIME_FONT_SIZE_MIN,
  NEWTAB_TOP_CONTENT_BRAND,
  NEWTAB_TOP_CONTENT_OFF,
  NEWTAB_TOP_CONTENT_TIME,
  getNewtabTimeFont,
  newtabTime12Hour,
  newtabTimeFont,
  newtabTimeFontSize,
  newtabTimeSecondsVisible,
  newtabTopContentMode
};
export type { NewtabTimeFont, NewtabTopContentMode };
