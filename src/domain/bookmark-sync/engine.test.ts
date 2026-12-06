import { describe, expect, it } from 'vitest';
import { planBookmarkSync } from './engine';
import { createMappings, localToRemote, remoteToLocal } from './mappings';
import type { BookmarkSyncItem } from './types';
import { findItem, hydrateTree, serializeTree } from './tree';
import { parseXbel, serializeXbel } from './xbel';

function folder(id: string, title: string, children: BookmarkSyncItem[] = []): BookmarkSyncItem {
  return { id, parentId: '', type: 'folder', title, url: '', tags: [], children };
}

function bookmark(id: string, title: string, url: string): BookmarkSyncItem {
  return { id, parentId: '', type: 'bookmark', title, url, tags: [], children: [] };
}

function tree(children: BookmarkSyncItem[]): BookmarkSyncItem {
  return folder('root-local', 'root', children);
}

function remoteTree(children: BookmarkSyncItem[]): BookmarkSyncItem {
  const root = folder('0', 'root', children);
  const assign = (item: BookmarkSyncItem, parentId: string): void => {
    item.parentId = parentId;
    item.children.forEach((child) => assign(child, item.id));
  };
  root.children.forEach((child) => assign(child, root.id));
  return root;
}

function localTree(children: BookmarkSyncItem[]): BookmarkSyncItem {
  const root = tree(children);
  const assign = (item: BookmarkSyncItem, parentId: string): void => {
    item.parentId = parentId;
    item.children.forEach((child) => assign(child, item.id));
  };
  root.children.forEach((child) => assign(child, root.id));
  return root;
}

function planned(overrides: Partial<Parameters<typeof planBookmarkSync>[0]> = {}) {
  return planBookmarkSync({
    localRoot: localTree([]),
    remoteRoot: remoteTree([]),
    cacheRoot: null,
    mappings: createMappings(),
    highestId: 0,
    ...overrides
  });
}

describe('XBEL', () => {
  it('round-trips folders, bookmarks, ids and floccus tags', () => {
    const root = remoteTree([
      folder('10', 'Reading', [bookmark('11', 'Example', 'https://example.org/')])
    ]);
    root.children[0].children[0].tags = ['tag-a', 'tag-b'];
    const parsed = parseXbel(serializeXbel(root));
    expect(parsed.highestId).toBe(11);
    expect(parsed.root.children[0].title).toBe('Reading');
    expect(parsed.root.children[0].children[0]).toMatchObject({
      id: '11',
      title: 'Example',
      url: 'https://example.org/',
      tags: ['tag-a', 'tag-b']
    });
  });

  it('derives stable negative ids for items written without them', () => {
    const text = '<xbel version="1.0"><bookmark href="https://example.org/"><title>Example</title></bookmark></xbel>';
    const first = parseXbel(text);
    const second = parseXbel(text);
    expect(Number(first.root.children[0].id)).toBeLessThan(0);
    expect(first.root.children[0].id).toBe(second.root.children[0].id);
  });

  it('rejects text that is not XBEL', () => {
    expect(() => parseXbel('{"not":"xbel"}')).toThrow('xbel-invalid');
  });
});

describe('planBookmarkSync', () => {
  it('merges two existing trees on the first sync without deleting anything', () => {
    const local = localTree([
      folder('lf', 'Folder', [bookmark('lb', 'Local', 'https://local.example/')])
    ]);
    const remote = remoteTree([
      folder('rf', 'Folder', [bookmark('rb', 'Remote', 'https://remote.example/')])
    ]);
    const mappings = createMappings();
    const plan = planBookmarkSync({ localRoot: local, remoteRoot: remote, cacheRoot: null, mappings, highestId: 100 });

    expect(localToRemote(mappings, 'folder', 'lf')).toBe('rf');
    // The remote bookmark came down locally, the local one goes up.
    expect(plan.local.creates).toHaveLength(1);
    expect(plan.local.creates[0]).toMatchObject({ remoteId: 'rb', parentId: 'lf', type: 'bookmark' });
    expect(plan.local.removes).toHaveLength(0);
    expect(findItem(plan.remoteRoot, 'rf')?.children.map((child) => child.title)).toEqual(['Local', 'Remote']);
  });

  it('takes a changed remote bookmark when the local side did not change it', () => {
    const base = localTree([bookmark('lb', 'Old', 'https://example.org/')]);
    const local = localTree([bookmark('lb', 'Old', 'https://example.org/')]);
    const remote = remoteTree([bookmark('1', 'New', 'https://example.org/')]);
    const mappings = createMappings();
    mappings.bookmarks.localToRemote.lb = '1';
    mappings.bookmarks.remoteToLocal['1'] = 'lb';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 1
    });
    expect(plan.local.updates).toEqual([{ id: 'lb', title: 'New', url: 'https://example.org/' }]);
    expect(plan.remoteChanged).toBe(false);
  });

  it('pushes a local change to the remote file', () => {
    const base = localTree([bookmark('lb', 'Old', 'https://example.org/')]);
    const local = localTree([bookmark('lb', 'New', 'https://example.org/')]);
    const remote = remoteTree([bookmark('1', 'Old', 'https://example.org/')]);
    const mappings = createMappings();
    mappings.bookmarks.localToRemote.lb = '1';
    mappings.bookmarks.remoteToLocal['1'] = 'lb';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 1
    });
    expect(plan.local.updates).toHaveLength(0);
    expect(plan.remoteChanged).toBe(true);
    expect(findItem(plan.remoteRoot, '1')?.title).toBe('New');
  });

  it('lets this device win when both changed the same bookmark', () => {
    const base = localTree([bookmark('lb', 'Old', 'https://example.org/')]);
    const local = localTree([bookmark('lb', 'Local', 'https://example.org/')]);
    const remote = remoteTree([bookmark('1', 'Remote', 'https://example.org/')]);
    const mappings = createMappings();
    mappings.bookmarks.localToRemote.lb = '1';
    mappings.bookmarks.remoteToLocal['1'] = 'lb';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 1
    });
    expect(plan.summary.conflicts).toBe(1);
    expect(findItem(plan.remoteRoot, '1')?.title).toBe('Local');
  });

  it('deletes a bookmark on the server when it was deleted locally and unchanged there', () => {
    const base = localTree([bookmark('lb', 'Old', 'https://example.org/')]);
    const local = localTree([]);
    const remote = remoteTree([bookmark('1', 'Old', 'https://example.org/')]);
    const mappings = createMappings();
    mappings.bookmarks.localToRemote.lb = '1';
    mappings.bookmarks.remoteToLocal['1'] = 'lb';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 1
    });
    expect(findItem(plan.remoteRoot, '1')).toBeNull();
    expect(plan.local.removes).toHaveLength(0);
  });

  it('deletes a bookmark locally when the server deleted it and it is unchanged', () => {
    const base = localTree([bookmark('lb', 'Old', 'https://example.org/')]);
    const local = localTree([bookmark('lb', 'Old', 'https://example.org/')]);
    const remote = remoteTree([]);
    const mappings = createMappings();
    mappings.bookmarks.localToRemote.lb = '1';
    mappings.bookmarks.remoteToLocal['1'] = 'lb';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 1
    });
    expect(plan.local.removes).toMatchObject([{ id: 'lb', isFolder: false }]);
  });

  it('moves a bookmark on the server when it was moved locally', () => {
    const base = localTree([
      folder('la', 'A'), folder('lb', 'B', [bookmark('lk', 'Link', 'https://example.org/')])
    ]);
    const local = localTree([
      folder('la', 'A'), folder('lb', 'B')
    ]);
    local.children[0].children.push(bookmark('lk', 'Link', 'https://example.org/'));
    local.children[0].children[0].parentId = 'la';
    const remote = remoteTree([
      folder('1', 'A'), folder('2', 'B', [bookmark('3', 'Link', 'https://example.org/')])
    ]);
    const mappings = createMappings();
    mappings.folders.localToRemote.la = '1';
    mappings.folders.remoteToLocal['1'] = 'la';
    mappings.folders.localToRemote.lb = '2';
    mappings.folders.remoteToLocal['2'] = 'lb';
    mappings.bookmarks.localToRemote.lk = '3';
    mappings.bookmarks.remoteToLocal['3'] = 'lk';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 3
    });
    expect(findItem(plan.remoteRoot, '3')?.parentId).toBe('1');
  });

  it('creates remote parents before remote children for a local-only subtree', () => {
    const local = localTree([
      folder('lf', 'New', [bookmark('lb', 'Link', 'https://example.org/')])
    ]);
    const plan = planned({ localRoot: local });
    expect(plan.local.creates).toHaveLength(0);
    expect(plan.summary.remoteChanges).toBe(2);
    expect(plan.remoteRoot.children[0].title).toBe('New');
    expect(plan.remoteRoot.children[0].children[0].title).toBe('Link');
  });

  it('plans local parents before their children for a remote-only subtree', () => {
    const remote = remoteTree([
      folder('rf', 'New', [bookmark('rb', 'Link', 'https://example.org/')])
    ]);
    const mappings = createMappings();
    const plan = planBookmarkSync({
      localRoot: localTree([]), remoteRoot: remote, cacheRoot: null, mappings, highestId: 2
    });
    expect(plan.local.creates.map((create) => create.type)).toEqual(['folder', 'bookmark']);
    expect(plan.local.creates[1].parentId).toBe(plan.local.creates[0].tempId);
    expect(remoteToLocal(mappings, 'folder', 'rf')).toBe(plan.local.creates[0].tempId);
  });

  it('reorders the server folder when the local order changed', () => {
    const base = localTree([
      bookmark('lb1', 'One', 'https://one.example/'),
      bookmark('lb2', 'Two', 'https://two.example/')
    ]);
    const local = localTree([
      bookmark('lb2', 'Two', 'https://two.example/'),
      bookmark('lb1', 'One', 'https://one.example/')
    ]);
    const remote = remoteTree([
      bookmark('1', 'One', 'https://one.example/'),
      bookmark('2', 'Two', 'https://two.example/')
    ]);
    const mappings = createMappings();
    mappings.bookmarks.localToRemote.lb1 = '1';
    mappings.bookmarks.remoteToLocal['1'] = 'lb1';
    mappings.bookmarks.localToRemote.lb2 = '2';
    mappings.bookmarks.remoteToLocal['2'] = 'lb2';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 2
    });
    expect(plan.remoteRoot.children.map((child) => child.id)).toEqual(['2', '1']);
  });

  it('keeps a local folder the server deleted when something inside it changed', () => {
    const base = localTree([
      folder('lf', 'Folder', [bookmark('lb', 'Kept', 'https://kept.example/')])
    ]);
    const local = localTree([
      folder('lf', 'Folder', [
        bookmark('lb', 'Kept', 'https://kept.example/'),
        bookmark('ln', 'New', 'https://new.example/')
      ])
    ]);
    const remote = remoteTree([]);
    const mappings = createMappings();
    mappings.folders.localToRemote.lf = '1';
    mappings.folders.remoteToLocal['1'] = 'lf';
    mappings.bookmarks.localToRemote.lb = '2';
    mappings.bookmarks.remoteToLocal['2'] = 'lb';
    const plan = planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 2
    });
    expect(plan.local.removes).toHaveLength(0);
    const restored = findItem(plan.remoteRoot, plan.remoteRoot.children[0].id);
    expect(restored?.children.map((child) => child.title)).toEqual(['Kept', 'New']);
  });

  it('refuses a server file that lost every item while this device still has them', () => {
    const base = localTree([
      bookmark('lb1', 'One', 'https://one.example/'),
      bookmark('lb2', 'Two', 'https://two.example/')
    ]);
    const local = localTree([
      bookmark('lb1', 'One', 'https://one.example/'),
      bookmark('lb2', 'Two', 'https://two.example/')
    ]);
    const remote = remoteTree([]);
    const mappings = createMappings();
    mappings.bookmarks.localToRemote.lb1 = '1';
    mappings.bookmarks.remoteToLocal['1'] = 'lb1';
    mappings.bookmarks.localToRemote.lb2 = '2';
    mappings.bookmarks.remoteToLocal['2'] = 'lb2';
    expect(() => planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 2
    })).toThrow('deletion-failsafe');
  });

  it('refuses a sync that would delete most of the tree', () => {
    const items = Array.from({ length: 10 }, (_, index) =>
      bookmark(`lb${index}`, `Item ${index}`, `https://item${index}.example/`));
    const base = localTree(items.map((item) => bookmark(item.id, item.title, item.url)));
    const local = localTree(items.map((item) => bookmark(item.id, item.title, item.url)));
    const remote = remoteTree([]);
    const mappings = createMappings();
    items.forEach((item, index) => {
      mappings.bookmarks.localToRemote[item.id] = String(index + 1);
      mappings.bookmarks.remoteToLocal[String(index + 1)] = item.id;
    });
    expect(() => planBookmarkSync({
      localRoot: local, remoteRoot: remote, cacheRoot: base, mappings, highestId: 10
    })).toThrow('deletion-failsafe');
  });

  it('keeps the cache serialization round-trippable', () => {
    const local = localTree([folder('f', 'Folder', [bookmark('b', 'Link', 'https://example.org/')])]);
    const copy = hydrateTree(serializeTree(local));
    expect(copy).toEqual(local);
  });
});
