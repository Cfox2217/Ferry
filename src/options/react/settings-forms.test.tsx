import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BlacklistForm,
  type BlacklistFormRenderModel,
  type BlacklistFormSaveHandler
} from './settings-forms';
import { createReactRootController } from '../../shared/react/root-controller';
import { getElement, getTags } from '../../../tests/fakes/dom';
import { queryHtmlElement, queryHtmlTag } from '../../shared/dom-lookup';

let controllers: Array<{ destroy(): void }> = [];

const blacklistModel: BlacklistFormRenderModel = {
  copy: {
    addLabel: '添加',
    cancelLabel: '取消',
    matchLabel: '匹配方式',
    modes: [
      {
        label: '当前页面',
        labelKey: 'blacklist_match_exact',
        mode: 'exact',
        placeholder: 'example.com/page',
        prefix: '',
        tooltip: '只屏蔽这一页',
        tooltipKey: 'blacklist_match_exact_tooltip',
        urlLabel: '完整 URL',
        urlLabelKey: 'blacklist_label_full_url'
      },
      {
        label: '当前站点路径',
        labelKey: 'blacklist_match_prefix',
        mode: 'prefix',
        placeholder: 'example.com/docs/',
        prefix: 'http(s)://',
        tooltip: '屏蔽路径',
        tooltipKey: 'blacklist_match_prefix_tooltip',
        urlLabel: 'URL 规则',
        urlLabelKey: 'blacklist_label_url'
      },
      {
        label: '整个网站',
        labelKey: 'blacklist_match_suffix',
        mode: 'suffix',
        placeholder: 'example.com',
        prefix: 'http(s)://',
        tooltip: '屏蔽整个网站',
        tooltipKey: 'blacklist_match_suffix_tooltip',
        urlLabel: '网站域名',
        urlLabelKey: 'blacklist_label_domain'
      }
    ]
  }
};

const BLACKLIST_FORM_ID = 'blacklist-form';

// A blacklist form drawn in a host, re-rendered with a new reset version on demand.
function createBlacklistFormFixture(onSave: BlacklistFormSaveHandler, attach = true) {
  const host = document.createElement('div');
  if (attach) {
    document.body.appendChild(host);
  }
  const controller = createReactRootController(
    host,
    ({ resetVersion }: { resetVersion: number }) => (
      <BlacklistForm frameId={BLACKLIST_FORM_ID} model={blacklistModel} onSave={onSave} resetVersion={resetVersion} />
    )
  );
  controllers.push(controller);
  let resetVersion = 0;
  act(() => controller.render({ resetVersion }));
  return {
    host,
    frame: () => getElement(host, `#${BLACKLIST_FORM_ID}`),
    reset() {
      resetVersion += 1;
      controller.render({ resetVersion });
    }
  };
}

afterEach(() => {
  act(() => controllers.forEach((controller) => controller.destroy()));
  controllers = [];
  document.body.textContent = '';
});

describe('Options settings forms', () => {
  it('switches blacklist presentation and submits the selected mode', async () => {
    const onSave = vi.fn().mockResolvedValue({ ok: true });
    const { host, frame } = createBlacklistFormFixture(onSave);
    expect(frame().className).toBe('_x_extension_shortcut_form_2024_unique_');
    const buttons = getTags(host, 'button:not(._x_extension_info_button_2026_unique_)', 'button');
    const checkboxes = getTags(host, 'input[type="checkbox"]', 'input');
    act(() => buttons[0]?.click());
    act(() => checkboxes[0]?.click());
    const textInput = queryHtmlTag(host, 'input:not([type="checkbox"])', 'input');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(textInput, 'example.com/page');
      textInput?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      buttons[2]?.click();
      await Promise.resolve();
    });

    expect(onSave).toHaveBeenCalledWith('example.com/page', ['exact']);
    expect(frame().dataset.expanded).toBe('false');
  });

  it('keeps a blacklist form open after adapter validation fails', async () => {
    const { host, frame } = createBlacklistFormFixture(
      vi.fn().mockResolvedValue({ ok: false, error: '请输入网站域名。' }),
      false
    );
    const buttons = getTags(host, 'button:not(._x_extension_info_button_2026_unique_)', 'button');
    act(() => buttons[0]?.click());
    await act(async () => {
      buttons[2]?.click();
      await Promise.resolve();
    });

    expect(frame().dataset.expanded).toBe('true');
    expect(host.querySelector('._x_extension_shortcut_error_2024_unique_')?.textContent)
      .toBe('请输入网站域名。');
  });

  it('closes and clears a blacklist form on a new reset version', () => {
    const { host, frame, reset } = createBlacklistFormFixture(vi.fn().mockResolvedValue({ ok: true }));
    const openButton = queryHtmlTag(host, 'button', 'button');
    const textInput = queryHtmlTag(host, 'input:not([type="checkbox"])', 'input');

    act(() => openButton?.click());
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(textInput, 'example.com');
      textInput?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => reset());

    expect(frame().dataset.expanded).toBe('false');
    expect(queryHtmlTag(host, 'input:not([type="checkbox"])', 'input')?.value)
      .toBe('');
    expect(getTags(host, 'input[type="checkbox"]', 'input')[2]?.checked)
      .toBe(true);
  });

  it('keeps the blacklist draft while closing and starts each open empty', () => {
    const { host, frame } = createBlacklistFormFixture(vi.fn().mockResolvedValue({ ok: true }));
    const openButton = queryHtmlTag(host, 'button', 'button');
    const fields = queryHtmlElement(host, '._x_extension_shortcut_form_fields_2024_unique_');
    const textInput = queryHtmlTag(host, 'input:not([type="checkbox"])', 'input');
    const cancelButton = queryHtmlTag(host, '._x_extension_shortcut_secondary_2024_unique_', 'button');
    expect(fields?.hasAttribute('inert')).toBe(true);
    expect(cancelButton?.style.display).toBe('');

    act(() => openButton?.click());
    expect(fields?.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(textInput);
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(textInput, 'example.com');
      textInput?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => cancelButton?.click());

    expect(frame().dataset.expanded).toBe('false');
    expect(fields?.hasAttribute('inert')).toBe(true);
    expect(textInput?.value).toBe('example.com');
    expect(cancelButton?.style.display).toBe('');
    expect(document.activeElement).toBe(openButton);

    act(() => openButton?.click());
    expect(textInput?.value).toBe('');
  });
});


