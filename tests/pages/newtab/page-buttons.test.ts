import { describe, expect, it } from 'vitest';
import { createBrowserFake } from '../../fakes/browser';
import { expectElement, getElement } from '../../fakes/dom';
import { bootReadyNewtab } from './boot';

// The appearance button always shows; its old visibility switch is gone.
const APPEARANCE_CONTROL = '.x-nt-wallpaper-control';

describe('New Tab page buttons', () => {
  it('shows the appearance button from the first frame', async () => {
    const browser = createBrowserFake();
    await bootReadyNewtab(browser);
    const control = expectElement(getElement(document, APPEARANCE_CONTROL), APPEARANCE_CONTROL);
    expect([control.hidden, control.hasAttribute('inert')]).toEqual([false, false]);
    expect(control.getAttribute('aria-hidden')).not.toBe('true');
  });
});
