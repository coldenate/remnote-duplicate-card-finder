import type { PluginRem, RemType, RNPlugin } from '@remnote/plugin-sdk';

export const LIMIT = 2000;
// Repeated or invalid links don't consume the distinct-ID budget.
const LINK_LIMIT = 2 * LIMIT;
const BATCH = 8;
export type Row = Pick<PluginRem, '_id' | 'parent' | 'type' | 'text' | 'backText' | 'children' |
  'isDocument' | 'isCardItem' | 'isProperty' | 'getPracticeDirection' | 'openRemInContext'> & {
  getCards(): Promise<{ remId: string; type: string | { clozeId: string } }[]>;
};
export interface Reader {
  types: Pick<typeof RemType, 'DEFAULT_TYPE' | 'PORTAL'>;
  window: Pick<RNPlugin['window'], 'getFocusedPaneId' | 'getOpenPaneRemId'>;
  rem: {
    findOne(id: string): Promise<Row | undefined>;
    findMany(ids: string[]): Promise<Row[] | undefined>;
  };
}
export type Source = { id: string; title: string };
type Copy = { id: string; source: number };
type Group = { question: string; answer: string; direction: 'forward' | 'backward' | 'both'; copies: Copy[] };

function validId(id: unknown): id is string {
  return typeof id === 'string' && id.trim().length > 0;
}

function plain(text: Row['text']) {
  if (!Array.isArray(text)) return undefined;
  for (const part of text) if (typeof part !== 'string') return undefined;
  return text.join('').normalize('NFC').replace(/\r\n?/g, '\n').trim();
}

function sourceLabel(row: Row): Source {
  const title = Array.isArray(row.text) && row.text.map(part => typeof part === 'string' ? part : '…').join('').trim();
  return { id: row._id, title: title || 'Untitled document' };
}

export async function currentDocument(api: Reader, signal?: AbortSignal): Promise<Source | undefined> {
  signal?.throwIfAborted();
  const pane = await api.window.getFocusedPaneId();
  signal?.throwIfAborted();
  const id = pane && await api.window.getOpenPaneRemId(pane);
  signal?.throwIfAborted();
  if (!validId(id)) return;
  const row = await api.rem.findOne(id);
  signal?.throwIfAborted();
  if (!row || row._id !== id || row.type === api.types.PORTAL || !await row.isDocument()) return;
  return sourceLabel(row);
}

export async function openCopy(api: Reader, id: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (!validId(id)) return false;
  const row = await api.rem.findOne(id);
  signal?.throwIfAborted();
  if (!row || row._id !== id) return false;
  await row.openRemInContext();
  return true;
}

async function classify(row: Row, types: Reader['types'], signal: AbortSignal):
  Promise<keyof Report['excluded'] | Omit<Group, 'copies'>> {
  if (!row.backText?.length) return 'other';
  if (row.type !== types.DEFAULT_TYPE || row.children?.length) return 'complex';
  const front = plain(row.text);
  const back = plain(row.backText);
  if (front === undefined || back === undefined) return 'rich';
  if (!front || !back) return 'other';
  const direction = await row.getPracticeDirection();
  signal.throwIfAborted();
  if (direction === 'none') return 'inactive';
  if (direction !== 'forward' && direction !== 'backward' && direction !== 'both') return 'unavailable';
  if (await row.isCardItem()) return 'complex';
  signal.throwIfAborted();
  if (await row.isProperty()) return 'complex';
  signal.throwIfAborted();
  const cards = await row.getCards();
  if (!cards.length) return 'inactive';
  if (cards.length !== (direction === 'both' ? 2 : 1) || !cards.every(card => card.remId === row._id)) return 'complex';
  if (direction === 'both') {
    if (!cards.some(card => card.type === 'forward') || !cards.some(card => card.type === 'backward')) return 'complex';
  } else if (cards[0].type !== direction) return 'complex';
  return direction === 'backward'
    ? { question: back, answer: front, direction }
    : { question: front, answer: back, direction };
}

// Keep the host's child arrays, not a second queue of every ID in a wide tree.
class Branch {
  private queue: { parent: string; children: string[]; index: number }[] = [];
  add(parent: string, children: string[]) {
    if (children.length) this.queue.push({ parent, children, index: 0 });
  }
  next() {
    const head = this.queue[0];
    if (!head) return;
    const id = head.children[head.index++];
    if (head.index >= head.children.length) this.queue.shift();
    return { id, parent: head.parent };
  }
}

export async function compare(api: Reader, sources: Source[], signal: AbortSignal, progress: (n: number) => void) {
  const invalidSources = 'Choose 2–5 different documents.';
  if (!Array.isArray(sources) || sources.length < 2 || sources.length > 5) throw new RangeError(invalidSources);
  const visited = new Set<string>();
  for (const source of sources) {
    if (!validId(source?.id) || visited.has(source.id)) throw new RangeError(invalidSources);
    visited.add(source.id);
  }
  const branches = sources.map(() => new Branch());
  const refreshed = sources.slice();
  const excluded = { portals: 0, repeated: 0, complex: 0, rich: 0, inactive: 0, other: 0, unavailable: 0 };
  const index = new Map<string, Group>();
  const missing: number[] = [];
  let capped = false;
  let links = 0;
  let linksCapped = false;
  let cursor = 0;
  let batch: (Copy & { parent?: string })[] = sources.map(({ id }, source) => ({ id, source }));
  while (batch.length) {
    signal.throwIfAborted();
    let rows: Row[] | undefined;
    try {
      rows = await api.rem.findMany(batch.map(item => item.id));
    } catch {
      // Every requested ID in a rejected batch counts against coverage and the cap.
      rows = undefined;
    }
    signal.throwIfAborted();
    const byId = new Map<string, Row>();
    if (Array.isArray(rows)) {
      for (const row of rows.slice(0, batch.length)) if (row) byId.set(row._id, row);
    }
    const matches = await Promise.all(batch.map(async ({ id, source, parent }) => {
      signal.throwIfAborted();
      const row = byId.get(id);
      if (parent === undefined) {
        let valid = false;
        try {
          valid = !!row && row.type !== api.types.PORTAL && await row.isDocument();
        } catch {
          // Missing metadata leaves this source unreadable.
        }
        if (!valid || !row || !Array.isArray(row.children)) { missing.push(source); return; }
        refreshed[source] = sourceLabel(row);
      }
      if (!row || !Array.isArray(row.children) || (parent !== undefined && row.parent !== parent)) {
        excluded.unavailable++;
        return;
      }
      if (row.type === api.types.PORTAL) { excluded.portals++; return; }
      branches[source].add(id, row.children);
      if (parent === undefined) return;
      let result;
      try {
        result = await classify(row, api.types, signal);
      } catch {
        signal.throwIfAborted();
        excluded.unavailable++;
        return;
      }
      if (typeof result === 'string') { excluded[result]++; return; }
      return { id, source, result };
    }));
    signal.throwIfAborted();
    // Keep the traversal order even when host lookups finish out of order.
    for (const match of matches) {
      if (!match) continue;
      const { id, source, result } = match;
      const key = JSON.stringify([result.direction, result.question, result.answer]);
      let group = index.get(key);
      if (!group) {
        group = { ...result, copies: [] };
        index.set(key, group);
      }
      group.copies.push({ id, source });
    }
    progress(visited.size);
    signal.throwIfAborted();
    if (sources.length - missing.length < 2) break;
    batch = [];
    let empty = 0;
    while (!capped && !linksCapped && batch.length < BATCH && empty < branches.length) {
      const source = cursor++ % branches.length;
      const child = branches[source].next();
      if (!child) { empty++; continue; }
      empty = 0;
      if (++links > LINK_LIMIT) { linksCapped = true; break; }
      if (!validId(child.id)) { excluded.unavailable++; continue; }
      if (visited.has(child.id)) { excluded.repeated++; continue; }
      if (visited.size === LIMIT) { capped = true; break; }
      visited.add(child.id);
      batch.push({ ...child, source });
    }
  }
  const groups = [...index.values()].filter(group => group.copies.some(copy => copy.source !== group.copies[0].source));
  return { sources: refreshed, groups, missing, excluded, capped, linksCapped, checked: visited.size,
    partial: capped || linksCapped || !!missing.length || excluded.unavailable > 0 };
}
export interface Report {
  sources: Source[];
  groups: Group[];
  missing: number[];
  excluded: Record<'portals' | 'repeated' | 'complex' | 'rich' | 'inactive' | 'other' | 'unavailable', number>;
  capped: boolean;
  linksCapped: boolean;
  checked: number;
  partial: boolean;
}
