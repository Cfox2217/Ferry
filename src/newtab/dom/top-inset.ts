// How much of the viewport's top the page keeps clear: the visual viewport's
// inset. Menus, the folder menu and the layout start below it.
import { getNewtabVisualViewportInsets } from '../viewport-insets';

const NEWTAB_FLOATING_TOP_GAP_PX = 12;
const BOOKMARK_CASCADE_TOP_GAP_PX = 4;

function getNewtabTopOccupiedInsetPx(): number {
  return getNewtabVisualViewportInsets().top;
}

function getNewtabViewportTopPaddingPx(): number {
  return getNewtabTopOccupiedInsetPx() + Math.min(8, NEWTAB_FLOATING_TOP_GAP_PX);
}

function getBookmarkCascadeViewportTopPaddingPx(): number {
  const occupiedTopInset = getNewtabTopOccupiedInsetPx();
  return occupiedTopInset > 0
    ? occupiedTopInset + BOOKMARK_CASCADE_TOP_GAP_PX
    : 8;
}

export { getBookmarkCascadeViewportTopPaddingPx, getNewtabTopOccupiedInsetPx, getNewtabViewportTopPaddingPx };
