// Shapes the input mode controller (search-input-mode.ts) hands to several
// of its modules here.
import type { SearchSourceType, SearchTextIndex } from '../../../domain/search/types';
import type { RemixIconName } from '../../ui/remix-icon';
import type { ThemeRgb } from '../../../domain/favicon/types';

// Message text by key, with {name} placeholders filled from values.
type FormatMessage = (key: string, fallback: string, values?: Record<string, string>) => string;

type CssDeclaration = [property: string, value: string];

// An inline style text from declarations.
type CssText = (pairs: CssDeclaration[]) => string;

// Sets one style property; ignores a missing element.
type SetStyle = (
  element: ElementCSSInlineStyle | null | undefined,
  property: string,
  value: string
) => void;

// Whether an element shows: its data-visible, else its display.
type IsElementVisible = (element: Element | null | undefined) => boolean;

// The surface's CSS custom properties the mode tag and menu draw with.
interface InputModeVars {
  tagBg: string;
  tagText: string;
  panelBorder: string;
  panelBg: string;
  panelText: string;
  panelShadow: string;
  panelRadius: string;
  panelGap: string;
}

// Red, green and blue, 0-255.
type Rgb = number[];

// A search mode's colors, as the surface works them out (from the site's
// icon for a site search). Only these fields are read here.
interface InputModeTheme {
  accent?: string;
  accentRgb?: ThemeRgb;
  // The caret color while the mode is on.
  placeholderText?: string;
}

// An entry of the mode menu, as the surface lists it.
interface ModeMenuItem {
  id: string;
  label: string;
  // The group title it sits under; a new title starts where it changes.
  group?: string;
  // The group's key when the surface lets groups move.
  groupKey?: string;
  active?: boolean;
  // More text the filter matches.
  searchTerms?: string[];
  // A built-in line icon (bookmark).
  menuIconName?: string;
  // A Remix icon class for the glyph.
  iconName?: RemixIconName;
  theme?: InputModeTheme | null;
  // What the item stands for, handed back to the surface's select.
  kind?: string;
  // The local source a local scope item narrows search to.
  sourceType?: SearchSourceType;
}

// Where a run of a label's characters starts and ends.
interface ModeMenuRange {
  start: number;
  end: number;
}

// What the filter matches an item against.
interface ModeMenuSearchIndex {
  // The normalized label, one character per entry of labelMap.
  label: string;
  // The label range each normalized character came from.
  labelMap: Readonly<ModeMenuRange>[];
  units: SearchTextIndex | null;
  searchTerms: string[];
}

interface ModeMenuMatch {
  matched: boolean;
  ranges: ModeMenuRange[];
}

// An item the menu shows, with what the filter matches it against.
interface ModeMenuEntry {
  // Shown as the selected mode.
  checked: boolean;
  group: string;
  item: ModeMenuItem;
  labelText: string;
  searchIndex: Readonly<ModeMenuSearchIndex>;
}

// Swaps the image to the icon's cached data URL once there is one.
type AttachFaviconData = (image: HTMLImageElement, iconUrl: string, iconHost: string) => void;

// What the controller knows of the mode a Tab hint points at: its name and
// the hint's own text.
interface InputModeProvider {
  key?: string;
  name?: string;
  // Replaces "Search with {site}" in the Tab hint.
  tabHintLabel?: string;
};

// What the mode prefix shows besides its text, and how it changes.
interface PrefixContentOptions {
  modeId?: string;
  iconName?: RemixIconName;
  menuIconName?: string;
  // Keep an icon animation that is running.
  preserveIconAnimation?: boolean;
  animateIcon?: boolean;
  animateOutgoingIcon?: boolean;
}

export type {
  AttachFaviconData,
  CssDeclaration,
  CssText,
  FormatMessage,
  InputModeTheme,
  InputModeVars,
  InputModeProvider,
  IsElementVisible,
  ModeMenuEntry,
  ModeMenuItem,
  ModeMenuMatch,
  ModeMenuRange,
  ModeMenuSearchIndex,
  PrefixContentOptions,
  Rgb,
  SetStyle
};
