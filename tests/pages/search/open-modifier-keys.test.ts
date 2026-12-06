import { describe, expect, it } from 'vitest';
import { SURFACES, openSearchSurface, type SurfaceMessage } from './surfaces';

// Both search boxes: Enter opens with the surface's default tab, Shift+Enter
// opens a result in the other of the current and a new tab, and Ctrl/Cmd+Enter
// (or a middle click) opens it in the background. Option/Alt does nothing.

const isOpen = (message: SurfaceMessage) => message.action === 'createTab' || message.action === 'searchOrNavigate';

// Where the press opened its result; the New Tab loads the current tab itself.
async function openWith(
  name: (typeof SURFACES)[number],
  query: string,
  init: KeyboardEventInit
): Promise<unknown> {
  const surface = await openSearchSurface(name);
  await surface.type(query);
  await surface.settle(60);
  const before = surface.messages.length;
  surface.press('Enter', init);
  await surface.settle(120);
  const opened = surface.messages.slice(before).filter(isOpen).pop();
  if (opened) {
    return opened.disposition;
  }
  return surface.navigation() ? 'currentTab' : null;
}

describe.each(SURFACES)('%s open modifier keys', (name) => {
  // The overlay opens results in a new tab by default, New Tab in itself.
  const [plain, other] = name === 'overlay' ? ['newTab', 'currentTab'] : ['currentTab', 'newTab'];

  it.each([
    ['Enter', {}, plain],
    ['Shift+Enter', { shiftKey: true }, other],
    ['Ctrl+Enter', { ctrlKey: true }, 'backgroundTab'],
    ['Cmd+Enter', { metaKey: true }, 'backgroundTab']
  ])('opens an address with %s in the %s', async (_keys, init, expected) => {
    expect(await openWith(name, 'example.com/docs', init)).toBe(expected);
  });

  it('opens an address the same way with Option/Alt+Enter as with Enter alone', async () => {
    expect(await openWith(name, 'example.com/docs', { altKey: true })).toBe(plain);
  });

  it('opens a search the same way with Option/Alt+Enter as with Enter alone', async () => {
    expect(await openWith(name, 'cats', { altKey: true })).toBe(plain);
  });
});
