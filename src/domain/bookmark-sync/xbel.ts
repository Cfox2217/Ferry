// XBEL reading and writing for the bookmark sync. The format is the one
// floccus uses: an <xbel> root whose children are <folder> and <bookmark>
// elements with stable numeric id attributes; a bookmark's tags live in
// <info><metadata owner="https://floccus.org"><tag>…</tag></metadata></info>.
// Keeping the format identical lets a Lumno folder share a file with floccus.
import { XMLParser } from 'fast-xml-parser';
import type { BookmarkSyncItem } from './types';

// The metadata owner floccus writes bookmark tags under.
const FLOCCUS_METADATA_OWNER = 'https://floccus.org';

// The comment floccus writes above the tree, so another client can hand out
// ids that were never used before.
const HIGHEST_ID_PATTERN = /highestId\s*:\s*(\d+)\s*:/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// fast-xml-parser's preserveOrder tree: objects by element name (or '#text').
// Anything else a parser may hand back is ignored.
type XmlNode = Record<string, unknown>;

function readNodes(value: unknown): XmlNode[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is XmlNode => isRecord(entry));
}

function attribute(node: XmlNode, name: string): unknown {
  const attributes = node[':@'];
  return isRecord(attributes) ? attributes[name] : undefined;
}

// cyrb53: a fast 53-bit string hash. Synchronous, unlike crypto.subtle, which
// id derivation cannot await. Never returns 0.
function hashText(text: string): number {
  let first = 0xdeadbeef;
  let second = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 2654435761);
    second = Math.imul(second ^ code, 1597334677);
  }
  first = Math.imul(first ^ (first >>> 16), 2246822507);
  first ^= Math.imul(second ^ (second >>> 13), 3266489909);
  second = Math.imul(second ^ (second >>> 16), 2246822507);
  second ^= Math.imul(first ^ (first >>> 13), 3266489909);
  return 4294967296 * (2097151 & second) + (first >>> 0) || 1;
}

function emptyItem(type: BookmarkSyncItem['type'], id = '', parentId = ''): BookmarkSyncItem {
  return { id, parentId, type, title: '', url: '', tags: [], children: [] };
}

// The root of a tree as the sync works with it: one synthetic folder whose
// children are the synced items. It is never written or deleted itself.
function createRoot(id = '0'): BookmarkSyncItem {
  return emptyItem('folder', id, '');
}

function isFolder(item: BookmarkSyncItem): boolean {
  return item.type === 'folder';
}

function isBookmark(item: BookmarkSyncItem): boolean {
  return item.type === 'bookmark';
}

// Numeric ids in the file, so a newly created item gets one no other item
// has ever had. Negative ids are derived ones and are left out on purpose.
function highestNumericId(root: BookmarkSyncItem): number {
  let highest = 0;
  const visit = (item: BookmarkSyncItem): void => {
    const id = Number(item.id);
    if (Number.isFinite(id) && id > highest) highest = id;
    item.children.forEach(visit);
  };
  visit(root);
  return highest;
}

function parseHighestId(text: string, root: BookmarkSyncItem): number {
  const match = HIGHEST_ID_PATTERN.exec(text);
  const declared = match ? Number(match[1]) : 0;
  return Math.max(declared, highestNumericId(root));
}

function assignDerivedIds(root: BookmarkSyncItem): void {
  const used = new Set<string>();
  const collect = (folder: BookmarkSyncItem): void => {
    for (const child of folder.children) {
      if (child.id) used.add(child.id);
      if (isFolder(child)) collect(child);
    }
  };
  collect(root);

  const occurrences = new Map<string, number>();
  const assign = (folder: BookmarkSyncItem): void => {
    for (const child of folder.children) {
      child.parentId = folder.id;
      if (!child.id) {
        const key = isBookmark(child)
          ? `bookmark\u0000${child.url}`
          : `folder\u0000${folder.id}\u0000${child.title}`;
        const occurrence = occurrences.get(key) || 0;
        occurrences.set(key, occurrence + 1);
        let id = -hashText(`${key}\u0000${occurrence}`);
        while (used.has(String(id))) id = id === -Number.MAX_SAFE_INTEGER ? -1 : id - 1;
        used.add(String(id));
        child.id = String(id);
      }
      if (isFolder(child)) assign(child);
    }
  };
  assign(root);
}

function tagText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return '';
}

function readParsedBookmark(node: XmlNode, parentId: string): BookmarkSyncItem {
  const children = readNodes(node.bookmark);
  const item = emptyItem('bookmark', '', parentId);
  const rawId = attribute(node, '@_id');
  if (typeof rawId !== 'undefined' && String(rawId).trim() !== '') item.id = String(rawId);
  item.url = tagText(attribute(node, '@_href'));
  const titleNode = children.find((child) => Array.isArray(child.title));
  if (titleNode) {
    const text = readNodes(titleNode.title).find((child) => typeof child['#text'] !== 'undefined');
    item.title = text ? tagText(text['#text']) : '';
  }
  // Tags: <info><metadata owner="https://floccus.org"><tag>…</tag></metadata></info>
  for (const child of children) {
    for (const infoChild of readNodes(child.info)) {
      const owner = attribute(infoChild, '@_owner');
      if (owner !== FLOCCUS_METADATA_OWNER) continue;
      for (const metadataChild of readNodes(infoChild.metadata)) {
        const tagNodes = readNodes(metadataChild.tag);
        if (!tagNodes.length) continue;
        const parts = tagNodes.map((part) => tagText(part['#text'])).join('');
        if (parts) item.tags.push(parts);
      }
    }
  }
  return item;
}

function readParsedFolder(node: XmlNode, parentId: string): BookmarkSyncItem {
  const folder = emptyItem('folder', '', parentId);
  const rawId = attribute(node, '@_id');
  if (typeof rawId !== 'undefined' && String(rawId).trim() !== '') folder.id = String(rawId);
  for (const child of readNodes(node.folder)) {
    if (Array.isArray(child.title)) {
      const text = readNodes(child.title).find((part) => typeof part['#text'] !== 'undefined');
      folder.title = text ? tagText(text['#text']) : '';
    } else if (Array.isArray(child.bookmark)) {
      folder.children.push(readParsedBookmark(child, folder.id));
    } else if (Array.isArray(child.folder)) {
      folder.children.push(readParsedFolder(child, folder.id));
    }
  }
  return folder;
}

interface ParsedXbel {
  root: BookmarkSyncItem;
  highestId: number;
}

// Reads an XBEL document. Throws when the text is not one: the caller must
// not mistake an unrelated file for an empty bookmark tree.
function parseXbel(text: string): ParsedXbel {
  if (!text || !text.includes('<xbel')) {
    throw new Error('xbel-invalid');
  }
  const parser = new XMLParser({
    preserveOrder: true,
    ignorePiTags: true,
    ignoreAttributes: false,
    ignoreDeclaration: true,
    parseTagValue: false,
    // A finite cap keeps a hostile server file from expanding into an
    // entity bomb; real bookmark files stay far below it.
    processEntities: {
      maxTotalExpansions: 10_000,
      maxEntityCount: 1_000
    }
  });
  let parsed: unknown;
  try {
    parsed = parser.parse(text);
  } catch (error) {
    throw new Error('xbel-invalid', { cause: error });
  }
  const rootNode = Array.isArray(parsed)
    ? parsed.find((node): node is XmlNode => isRecord(node) && Array.isArray(node.xbel))
    : undefined;
  if (!rootNode) throw new Error('xbel-invalid');
  const root = createRoot();
  for (const child of readNodes(rootNode.xbel)) {
    if (Array.isArray(child.bookmark)) root.children.push(readParsedBookmark(child, root.id));
    else if (Array.isArray(child.folder)) root.children.push(readParsedFolder(child, root.id));
  }
  // Items written by another program may carry no ids. Give them stable
  // negative ones so the mappings keep pointing at the same item.
  assignDerivedIds(root);
  return { root, highestId: parseHighestId(text, root) };
}

function escapeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttribute(value: string): string {
  return escapeText(value)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function serializeTags(tags: string[]): string {
  if (!tags.length) return '';
  const inner = tags.map((tag) => `<tag>${escapeText(tag)}</tag>`).join('');
  return `<info><metadata owner="${FLOCCUS_METADATA_OWNER}">${inner}</metadata></info>`;
}

function serializeItem(item: BookmarkSyncItem): string {
  if (isBookmark(item)) {
    return `<bookmark href="${escapeAttribute(item.url)}" id="${escapeAttribute(item.id)}">`
      + `<title>${escapeText(item.title)}</title>${serializeTags(item.tags)}</bookmark>`;
  }
  const children = item.children.map(serializeItem).join('');
  return `<folder id="${escapeAttribute(item.id)}">`
    + `<title>${escapeText(item.title)}</title>${children}</folder>`;
}

// Writes the XBEL document floccus reads: the same declaration, DTD and
// highestId comment, so either extension can take over from the other.
function serializeXbel(root: BookmarkSyncItem, highestId = highestNumericId(root)): string {
  const tree = root.children.map(serializeItem).join('');
  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<!DOCTYPE xbel PUBLIC "+//IDN python.org//DTD XML Bookmark Exchange Language 1.0//EN//XML" "http://pyxml.sourceforge.net/topics/dtds/xbel.dtd">\n'
    + '<xbel version="1.0">\n'
    + `<!--- highestId :${highestId}: for Floccus bookmark sync browser extension -->\n`
    + tree
    + '\n</xbel>';
}

// A stable content hash of one item, ignoring ids and parents: used to tell
// whether a side changed an item since the last sync. Tags are left out
// because Lumno cannot edit them; a floccus tag change alone must not make
// the same bookmark look changed on every sync.
function itemContentHash(item: BookmarkSyncItem): string {
  const content = isBookmark(item)
    ? `bookmark\u0000${item.title}\u0000${item.url}`
    : `folder\u0000${item.title}`;
  return hashText(content).toString(36) + '-' + content.length.toString(36);
}

export {
  FLOCCUS_METADATA_OWNER,
  assignDerivedIds,
  createRoot,
  hashText,
  highestNumericId,
  isBookmark,
  isFolder,
  itemContentHash,
  parseXbel,
  serializeXbel
};
export type { ParsedXbel };
