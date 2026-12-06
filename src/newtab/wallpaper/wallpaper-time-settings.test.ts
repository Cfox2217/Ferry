import { beforeEach, describe, expect, it, vi } from 'vitest';
import zhCnMessages from '../../../_locales/zh_CN/messages.json';
import {
  createRuntime,
  installBroadcastChannel,
  installMatchMedia,
  openPanel,
  panelActions,
  panelState
} from '../../../tests/fakes/wallpaper/runtime';
import { newtabTimeFont, newtabTimeSecondsVisible, newtabTopContentMode } from '../../domain/settings/newtab-time';

vi.mock('../react/wallpaper-view', async () => ({
  createWallpaperViewController: (await import('../../../tests/fakes/wallpaper/view-recorder')).createRecordingWallpaperView
}));

beforeEach(() => {
  installMatchMedia();
  installBroadcastChannel();
});

const zhMessages: Record<string, { message: string } | undefined> = zhCnMessages;

async function setup() {
  const harness = await createRuntime();
  harness.runtime.createControls();
  openPanel(harness.runtime);
  return { ...harness, search: () => panelState(harness.runtime).search };
}

describe('the content above the search bar', () => {
  it('shows the brand mark by default, without time settings', async () => {
    const { search } = await setup();
    expect(search().topContent.tabs.active).toBe('brand');
    expect(search().timeFont.visible).toBe(false);
    expect(search().seconds.visible).toBe(false);
    expect(search().timeFont.value).toBe('open-sans');
    expect(search().timeFont.options.map((option) => option.label))
      .toEqual(['Open Sans', 'Geist', 'JetBrains Mono', 'Bricolage Grotesque', 'Unbounded', 'Bitcount']);
  });

  it('shows the time\'s font and seconds once the time is chosen', async () => {
    const { runtime, settings, search } = await setup();
    panelActions(runtime).selectTopContent('time');
    expect(settings.get(newtabTopContentMode)).toBe('time');
    expect(search().timeFont.visible).toBe(true);
    expect(search().seconds.visible).toBe(true);
  });

  it('follows a face another device picks, and falls back to Open Sans for an unknown one', async () => {
    const { runtime, settings, search } = await setup();
    panelActions(runtime).selectTopContent('time');
    await settings.set(newtabTimeFont, 'geist');
    expect(search().timeFont.value).toBe('geist');
    await settings.set(newtabTimeFont, 'papyrus');
    expect(settings.get(newtabTimeFont)).toBe('open-sans');
  });

  it('saves the seconds switch', async () => {
    const { runtime, settings, search } = await setup();
    panelActions(runtime).selectTopContent('time');
    panelActions(runtime).setTimeSecondsVisible(true);
    expect(settings.get(newtabTimeSecondsVisible)).toBe(true);
    expect(search().seconds.toggle.checked).toBe(true);
  });

  it('follows settings changed on another device', async () => {
    const { runtime, settings, search } = await setup();
    panelActions(runtime).selectTopContent('time');
    panelActions(runtime).setTimeSecondsVisible(true);
    await settings.set(newtabTimeSecondsVisible, false);
    expect(search().seconds.toggle.checked).toBe(false);
    await settings.set(newtabTopContentMode, 'off');
    expect(search().topContent.tabs.active).toBe('off');
    expect(search().timeFont.visible).toBe(false);
  });

  it('labels its settings in the page language', async () => {
    const { runtime, settings } = await createRuntime({
      t: (key, fallback) => zhMessages[key]?.message ?? fallback ?? ''
    });
    await settings.set(newtabTopContentMode, 'time');
    runtime.createControls();
    const { search } = panelState(runtime);
    expect(search.topContent.title).toBe('搜索框上方内容');
    expect(search.topContent.tabs.label).toBe('搜索框上方内容');
    expect(search.topContent.tabs.options.map((option) => [option.value, option.label]))
      .toEqual([['brand', '品牌标识'], ['time', '时间'], ['off', '隐藏']]);
    expect(search.topContent.tabs.active).toBe('time');
    expect(search.seconds.title).toBe('显示秒数');
    expect(search.seconds.toggle.label).toBe('显示秒数');
    expect(search.seconds.visible).toBe(true);
  });
});
