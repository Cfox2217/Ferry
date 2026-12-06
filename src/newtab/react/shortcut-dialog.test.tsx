import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createShortcutDialog,
  type ShortcutDialogController,
  type ShortcutDialogOptions,
  type ShortcutDialogPayload
} from './shortcut-dialog';
import { MODE_ADD, MODE_EDIT, clampEnterOffset, getEnterOffset, normalizeMode } from './shortcut-dialog-helpers';
import { getTags } from '../../../tests/fakes/dom';

let frameCallbacks: Map<number, FrameRequestCallback>;
let nextFrameId: number;
let controllers: ShortcutDialogController[];

function flushAnimationFrames(): void {
  const pending = Array.from(frameCallbacks.values());
  frameCallbacks.clear();
  pending.forEach((callback) => callback(performance.now()));
}

function setInputValue(input: HTMLInputElement, value: string): void {
  const valueSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )?.set;
  valueSetter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function createController(
  onSubmit: (payload: Readonly<ShortcutDialogPayload>) => boolean | Promise<boolean>,
  overrides: Partial<ShortcutDialogOptions> = {}
): ShortcutDialogController {
  const result: { controller: ShortcutDialogController | null } = {
    controller: null
  };
  act(() => {
    result.controller = createShortcutDialog({
      documentObj: document,
      windowObj: window,
      closeDelayMs: 0,
      t: (_key, fallback) => fallback,
      onSubmit,
      ...overrides
    });
  });
  const controller = result.controller;
  if (!controller) {
    throw new Error('Expected the shortcut dialog controller to be created.');
  }
  controllers.push(controller);
  controller.mount(document.body);
  return controller;
}

beforeEach(() => {
  frameCallbacks = new Map();
  nextFrameId = 1;
  controllers = [];
  Object.defineProperty(window, 'requestAnimationFrame', {
    configurable: true,
    value: vi.fn((callback: FrameRequestCallback) => {
      const frameId = nextFrameId;
      nextFrameId += 1;
      frameCallbacks.set(frameId, callback);
      return frameId;
    })
  });
  Object.defineProperty(window, 'cancelAnimationFrame', {
    configurable: true,
    value: vi.fn((frameId: number) => {
      frameCallbacks.delete(frameId);
    })
  });
});

afterEach(() => {
  act(() => {
    controllers.forEach((controller) => controller.destroy());
  });
  vi.useRealTimers();
});

describe('shortcut dialog React island', () => {
  it('keeps the helper and controller contract', () => {
    expect(MODE_ADD).toBe('add');
    expect(MODE_EDIT).toBe('edit');
    expect(normalizeMode('edit', null)).toBe('add');
    expect(normalizeMode('edit', { id: 'one' })).toBe('edit');
    expect(clampEnterOffset(50, 28)).toBe(28);
    expect(getEnterOffset(90, 100)).toBe(-6);

    const controller = createController(() => false);
    expect(Object.isFrozen(controller)).toBe(true);
    expect(controller.element.dataset.reactIsland).toBe('shortcut-dialog');
    expect(controller.getState()).toEqual({
      mode: 'add',
      itemType: 'bookmark',
      editingId: '',
      open: false,
      busy: false
    });
  });

  it('opens in edit mode, submits controlled values, and restores focus', async () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();
    const submissions: Readonly<ShortcutDialogPayload>[] = [];
    const controller = createController((payload) => {
      submissions.push(payload);
      return true;
    });

    act(() => {
      controller.open({
        mode: 'edit',
        itemType: 'bookmark',
        shortcut: {
          id: 'shortcut-one',
          title: 'Example',
          url: 'https://example.com/'
        },
        sourceElement: trigger
      });
    });

    const inputs = getTags(controller.element, 'input[type="text"]', 'input');
    expect(controller.element.hidden).toBe(false);
    expect(document.activeElement).toBe(inputs[0]);

    act(() => {
      flushAnimationFrames();
    });

    expect(controller.element.dataset.open).toBe('true');
    expect(controller.getState()).toEqual({
      mode: 'edit',
      itemType: 'bookmark',
      editingId: 'shortcut-one',
      open: true,
      busy: false
    });
    expect(document.activeElement).toBe(inputs[0]);
    expect(inputs[0].value).toBe('Example');
    expect(inputs[1].value).toBe('https://example.com/');
    expect(
      controller.element.querySelector('.x-nt-shortcut-dialog-title')?.textContent
    ).toBe('Edit shortcut');

    act(() => {
      setInputValue(inputs[0], 'Edited');
      setInputValue(inputs[1], 'https://edited.example/');
    });

    let saved = false;
    await act(async () => {
      saved = await controller.submit();
    });

    expect(saved).toBe(true);
    expect(submissions).toEqual([
      {
        title: 'Edited',
        url: 'https://edited.example/',
        mode: 'edit',
        itemType: 'bookmark',
        itemId: 'shortcut-one'
      }
    ]);
    expect(controller.element.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });

  it('renames a folder in the same form, with no URL field', async () => {
    const submissions: Readonly<ShortcutDialogPayload>[] = [];
    const controller = createController((payload) => {
      submissions.push(payload);
      return true;
    });

    act(() => {
      controller.open({
        mode: 'edit',
        itemType: 'folder',
        shortcut: { id: 'folder-9', title: 'Design' }
      });
    });

    const inputs = getTags(controller.element, 'input[type="text"]', 'input');
    expect(inputs).toHaveLength(1);
    expect(inputs[0].value).toBe('Design');
    expect(
      controller.element.querySelector('.x-nt-shortcut-dialog-title')?.textContent
    ).toBe('Rename folder');

    act(() => {
      setInputValue(inputs[0], 'Designed');
    });
    await act(async () => {
      expect(await controller.submit()).toBe(true);
    });

    expect(submissions).toEqual([
      {
        title: 'Designed',
        url: '',
        mode: 'edit',
        itemType: 'folder',
        itemId: 'folder-9'
      }
    ]);
  });

  it('adds a site with a fresh form, ignoring a previous edit', async () => {
    const submissions: Readonly<ShortcutDialogPayload>[] = [];
    const controller = createController((payload) => {
      submissions.push(payload);
      return true;
    });

    act(() => {
      controller.open({
        mode: 'edit',
        shortcut: { id: 'old', title: 'Old', url: 'https://old.example/' }
      });
    });
    act(() => {
      controller.close({ force: true });
    });
    act(() => {
      controller.open({});
    });

    const inputs = getTags(controller.element, 'input[type="text"]', 'input');
    expect(inputs[0].value).toBe('');
    expect(inputs[1].value).toBe('');
    expect(controller.getState()).toMatchObject({ mode: 'add', editingId: '' });
    expect(
      controller.element.querySelector('.x-nt-shortcut-dialog-title')?.textContent
    ).toBe('Add shortcut');

    act(() => {
      setInputValue(inputs[0], 'New site');
      setInputValue(inputs[1], 'https://new.example/');
    });
    await act(async () => {
      expect(await controller.submit()).toBe(true);
    });
    expect(submissions).toEqual([
      {
        title: 'New site',
        url: 'https://new.example/',
        mode: 'add',
        itemType: 'bookmark',
        itemId: ''
      }
    ]);
  });

  it('blocks close and replacement state while persistence is pending', async () => {
    let release: (() => void) | null = null;
    const controller = createController(() => new Promise<boolean>((resolve) => {
      release = () => resolve(true);
    }));

    act(() => {
      controller.open({ mode: 'edit', shortcut: { id: 'one', title: 'One', url: 'https://one.example/' } });
    });
    let submission: Promise<boolean> | null = null;
    act(() => {
      submission = controller.submit();
    });
    expect(controller.getState().busy).toBe(true);
    // A pending save refuses an outside close...
    expect(controller.close({})).toBe(false);
    expect(controller.element.hidden).toBe(false);
    // ...and a second submit.
    await act(async () => {
      expect(await controller.submit()).toBe(false);
    });
    expect(release).toBeTruthy();
    await act(async () => {
      release?.();
      await submission;
    });
    expect(controller.getState().busy).toBe(false);
    expect(controller.element.hidden).toBe(true);
  });

  it('stays open when a save reports failure', async () => {
    const submissions: Readonly<ShortcutDialogPayload>[] = [];
    const controller = createController((payload) => {
      submissions.push(payload);
      return false;
    });
    act(() => {
      controller.open({});
    });
    const inputs = getTags(controller.element, 'input[type="text"]', 'input');
    act(() => {
      setInputValue(inputs[0], 'Example');
      setInputValue(inputs[1], 'https://example.com/');
    });
    await act(async () => {
      expect(await controller.submit()).toBe(false);
    });
    expect(controller.element.hidden).toBe(false);
    expect(submissions).toHaveLength(1);
  });

  it('reports errors the save hands back, and clears them on close', async () => {
    const controller = createController(() => Promise.reject(new Error('storage failed')));
    act(() => {
      controller.open({ mode: 'edit', shortcut: { id: 'one', title: 'One', url: 'https://one.example/' } });
    });
    await act(async () => {
      expect(await controller.submit()).toBe(false);
    });
    expect(controller.element.hidden).toBe(false);
    act(() => {
      controller.setError('Could not update bookmark.');
    });
    expect(controller.element.textContent).toContain('Could not update bookmark.');
    act(() => {
      controller.close({ force: true });
    });
    expect(controller.element.querySelector('.x-nt-shortcut-error')?.getAttribute('data-visible')).toBe('false');
  });

  it('re-renders its copy in the page language', () => {
    let language = 'en';
    const controller = createController(() => false, {
      t: (key, fallback) => (language === 'en' ? fallback : `「${key}」`)
    });
    act(() => {
      controller.open({});
    });
    expect(
      controller.element.querySelector('.x-nt-shortcut-dialog-title')?.textContent
    ).toBe('Add shortcut');
    language = 'zh';
    act(() => {
      controller.updateLanguage();
    });
    expect(
      controller.element.querySelector('.x-nt-shortcut-dialog-title')?.textContent
    ).toBe('「newtab_shortcuts_dialog_title」');
  });

  it('traps focus, closes on Escape, and detaches cleanly', () => {
    const controller = createController(() => false);
    act(() => {
      controller.open({});
    });
    act(() => {
      flushAnimationFrames();
    });
    const focusables = () => Array.from(
      controller.element.querySelectorAll('input, button')
    ).filter((element): element is HTMLInputElement | HTMLButtonElement =>
      (element instanceof HTMLInputElement || element instanceof HTMLButtonElement) &&
      !element.disabled && element.tabIndex >= 0
    );
    const first = focusables()[0];
    const last = focusables()[focusables().length - 1];
    expect(document.activeElement).toBe(first);

    // Shift+Tab on the first field wraps to the last control.
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(last);
    // Tab on the last control wraps back to the first field.
    last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(first);

    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(controller.element.getAttribute('data-open')).toBe('false');
    expect(controller.getState().open).toBe(false);

    act(() => {
      controller.destroy();
    });
    expect(controller.element.isConnected).toBe(false);
  });

  it('isolates the page while open and releases it when closed', () => {
    const controller = createController(() => false);
    const sibling = document.createElement('div');
    document.body.appendChild(sibling);
    act(() => {
      controller.open({});
    });
    expect(sibling.hasAttribute('inert')).toBe(true);
    act(() => {
      controller.close({ force: true });
    });
    expect(sibling.hasAttribute('inert')).toBe(false);
    sibling.remove();
  });
});
