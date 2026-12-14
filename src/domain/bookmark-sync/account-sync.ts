// Whether Chrome still mirrors bookmarks to an account on this profile.
// Chrome marks a bookmark that belongs to the account with syncing: true; a
// profile with account sync off has none, and a build that does not report
// the flag at all reads as unknown, which is reported as "no".
//
// The settings page warns on it because the account sync and this extension's
// WebDAV sync are two carriers of the same bookmarks: while both run, every
// item this extension creates is uploaded to the account as a second one, and
// an item deleted here can come back from the account.

interface BookmarkNodeLike {
  syncing?: boolean;
  children?: readonly BookmarkNodeLike[];
}

function hasAccountBookmarks(nodes: readonly BookmarkNodeLike[] | null | undefined): boolean {
  if (!nodes || !nodes.length) return false;
  const pending: BookmarkNodeLike[] = [...nodes];
  // A hostile or corrupt tree must not spin here.
  let guard = 100_000;
  while (pending.length && guard > 0) {
    guard -= 1;
    const node = pending.pop();
    if (!node) continue;
    if (node.syncing === true) return true;
    if (node.children && node.children.length) pending.push(...node.children);
  }
  return false;
}

export { hasAccountBookmarks };
export type { BookmarkNodeLike };
