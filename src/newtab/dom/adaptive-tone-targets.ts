// The surfaces whose text and glass follow the wallpaper's tone: the
// shortcut icons and group headers, the top content, the bookmarks heading
// and pager, and under a glass style every plate, panel and dialog, each
// with the part of the page its tone is sampled from.
import { queryHtmlElements } from '../../shared/dom-lookup';
import { NEWTAB_GLASS_ADAPTIVE_SELECTOR } from '../newtab-config';
import type { AdaptiveToneTarget } from '../wallpaper/wallpaper-adaptive-tone';
import { getShortcutTileIcon } from './shortcut-tiles';
import { getTopContentSample } from './top-content';

interface AdaptiveToneTargetsDeps {
  // The search box.
  root: HTMLElement;
  shortcutGrid: HTMLElement;
  shortcutTiles: readonly HTMLElement[];
  shortcutGroupHeaders: readonly HTMLElement[];
  topContentContainer: HTMLElement;
  // The bookmarks section's heading, on the left of its header.
  bookmarkTitleWrap: HTMLElement;
  bookmarkPagerPrevButton: HTMLElement;
}

function createAdaptiveToneTargets(deps: AdaptiveToneTargetsDeps): () => AdaptiveToneTarget[] {
  const {
    root,
    shortcutGrid,
    shortcutTiles,
    shortcutGroupHeaders,
    topContentContainer,
    bookmarkTitleWrap,
    bookmarkPagerPrevButton
  } = deps;

  function createWallpaperAdaptiveToneTargets(): AdaptiveToneTarget[] {
    const bookmarkPager = bookmarkPagerPrevButton && bookmarkPagerPrevButton.parentElement
      ? bookmarkPagerPrevButton.parentElement
      : null;
    const shortcutIconTargets: Array<{ element: HTMLElement; forcedIconBackground: AdaptiveToneTarget['forcedIconBackground'] }> =
      shortcutTiles.map((tile) => ({
        element: tile,
        forcedIconBackground: 'shortcut-fallback'
      }));
    if (shortcutGrid) {
      queryHtmlElements(shortcutGrid, '.x-nt-shortcut-group-empty').forEach((slot) => {
        shortcutIconTargets.push({ element: slot, forcedIconBackground: 'shortcut-add' });
      });
    }
    queryHtmlElements(shortcutGrid, '.x-nt-shortcut-tile--add').forEach((addTile) => {
      shortcutIconTargets.push({ element: addTile, forcedIconBackground: 'shortcut-add' });
    });
    // The shortcuts' icons read one sample over the whole row and keep one ink, so a
    // folder or the add button never flips tone against its neighbor where the
    // wallpaper under the row changes from light to dark.
    const shortcutIconSample = shortcutIconTargets.map(({ element }) => getShortcutTileIcon(element) || element);
    const shortcutToneTargets = shortcutIconTargets.map(({ element, forcedIconBackground }): AdaptiveToneTarget => ({
      element,
      sampleElement: shortcutIconSample,
      toneGroup: 'shortcut-icons',
      minWidth: 42,
      minHeight: 42,
      iconButton: true,
      forcedIconBackground
    }));
    // A group's menu button and title placeholder fill with the header's solid tone
    // while pointed at or open.
    shortcutGroupHeaders.forEach((header) => {
      shortcutToneTargets.push({
        element: header,
        sampleElement: header.querySelector('.x-nt-shortcut-group-title') || header,
        minWidth: 112,
        minHeight: 32,
        iconButton: true
      });
    });
    const topContentSample = getTopContentSample(topContentContainer);
    // The heading and the pager sit at the two ends of one wide row, so each
    // reads the wallpaper under itself and keeps its own ink where the
    // wallpaper changes tone between them.
    const targets: AdaptiveToneTarget[] = [
      {
        element: topContentContainer,
        sampleElement: topContentSample,
        minWidth: 220,
        minHeight: 72
      },
      {
        element: bookmarkTitleWrap,
        sampleElement: bookmarkTitleWrap,
        minWidth: 112,
        minHeight: 32
      },
      // The pager also holds the manager button. Keep them on the pager's
      // shared tone target so one visual toolbar does not split into
      // independently sampled colors.
      {
        element: bookmarkPager,
        sampleElement: bookmarkPager,
        minWidth: 92,
        minHeight: 42,
        iconButton: true
      }
    ];
    return targets.concat(shortcutToneTargets, createGlassToneTargets());
  }

  // Under a glass style each plate also samples the wallpaper right behind it, to set how dense its
  // tint is and how much saturation it keeps (glass-style.css reads both).
  function createGlassToneTargets(): AdaptiveToneTarget[] {
    if (!document.body || !document.body.hasAttribute('data-glass-style')) {
      return [];
    }
    // Plates in one row share an ink (light or dark text), so neighbors never alternate.
    const groupOf = (element: Element): string => {
      if (element.closest('.x-nt-shortcuts-section')) {
        return 'shortcuts';
      }
      if (element.closest('#_x_extension_newtab_bookmarks_2024_unique_')) {
        return element.matches('.x-nt-bookmark-card') ? 'bookmarks' : 'bookmarks-header';
      }
      return element === root ? 'search' : '';
    };
    // Looked up by id: this can run before the page structure further down has been created.
    const suggestionsSurface = document.getElementById('_x_extension_newtab_suggestions_surface_2026_unique_');
    const suggestionsList = document.getElementById('_x_extension_newtab_suggestions_container_2024_unique_');
    // The search stack reads as one sheet: the bar, the plate behind the results and the result rows
    // (a separate layer) share one ink and one tint, sampled over everything the open plate can
    // cover. The sample stays the same as the list opens, closes or grows with each keystroke, so the
    // tint never jumps and the plate never repaints for a new one.
    const searchStackSample = {
      getBoundingClientRect() {
        const bar = root.getBoundingClientRect();
        const reach = Number.parseFloat(suggestionsList
          ? window.getComputedStyle(suggestionsList).getPropertyValue('--x-nt-suggestions-max-height')
          : '') || 594;
        return new DOMRect(bar.left, bar.top, bar.width,
          Math.max(bar.height, Math.min(window.innerHeight - bar.top, bar.height + reach)));
      }
    };
    const targets = queryHtmlElements(document, NEWTAB_GLASS_ADAPTIVE_SELECTOR).map((element): AdaptiveToneTarget => ({
      element,
      sampleElement: element === root ? searchStackSample : element,
      glass: true,
      glassGroup: groupOf(element)
    }));
    [suggestionsSurface, suggestionsList].forEach((element) => {
      if (element) {
        targets.push({
          element,
          sampleElement: searchStackSample,
          glass: true,
          glassGroup: 'search',
          // The result rows' own icons and chips switch to their dark-theme styling with the ink.
          paletteSwap: element === suggestionsList
        });
      }
    });
    // Floating panels and menus take the same material and ink as the plates; flipped to light ink
    // they switch their controls to the dark palette (paletteSwap). They follow the plates' ink
    // rather than weigh in on it (floating).
    queryHtmlElements(document,
      '.x-nt-wallpaper-panel, ._x_extension_menu_surface_2024_unique_, .x-lumno-feature-hint, ' +
      '.x-nt-feedback-popover, .x-lumno-toast'
    ).forEach((element) => {
      targets.push({ element, sampleElement: element, glass: true, paletteSwap: true, floating: true });
    });
    // A dialog samples the wallpaper under itself and sets its ink on its backdrop layer, which hands
    // it down to the dialog and its controls; the WeChat group dialog's card is in its shadow root.
    queryHtmlElements(document,
      '.x-nt-shortcut-dialog-backdrop, #_x_extension_community_qr_dialog_2026_unique_'
    ).forEach((element) => {
      const dialog = element.shadowRoot
        ? element.shadowRoot.querySelector('.card')
        : element.querySelector('.x-nt-shortcut-dialog');
      if (dialog) {
        targets.push({ element, sampleElement: dialog, glass: true, paletteSwap: true, floating: true });
      }
    });
    return targets;
  }

  return createWallpaperAdaptiveToneTargets;
}

export { createAdaptiveToneTargets };
export type { AdaptiveToneTargetsDeps };
