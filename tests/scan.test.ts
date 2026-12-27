import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type * as SDK from '@remnote/plugin-sdk';
import { compare, currentDocument, openCopy, type Reader, type Source } from '../src/scan';
import { fixture } from './fixture';

const { RemType } = createRequire(import.meta.url)('@remnote/plugin-sdk/dist/lib') as typeof SDK;
const fresh = () => fixture(RemType);
const scan = ({ api, sources }: { api: Reader; sources: Source[] }) =>
  compare(api, sources, new AbortController().signal, () => {});

test('two courses: one copied card, ambiguous term omitted; open both copies without changing content', async t => {
  const f = fresh();
  f.courses();
  const logs = [t.mock.method(console, 'log'), t.mock.method(console, 'warn'), t.mock.method(console, 'error')];
  const before = JSON.stringify([...f.rows]);
  assert.deepEqual(await currentDocument(f.api), f.sources[0]);
  f.select('chem');
  assert.deepEqual(await currentDocument(f.api), f.sources[1]);
  const result = await scan(f);
  assert.equal(result.partial, false);
  assert.equal(result.groups.length, 1);
  const group = result.groups[0];
  assert.equal(group.answer, 'H₂O');
  for (const copy of group.copies) assert.equal(await openCopy(f.api, copy.id), true);
  assert.deepEqual(f.opened.sort(), ['bio-water', 'chem-water']);
  assert.equal(JSON.stringify([...f.rows]), before);
  assert.ok(logs.every(log => !log.mock.callCount()));
  f.rows.delete('chem-water');
  assert.equal(await openCopy(f.api, 'chem-water'), false);
  f.select('bio-cell');
  assert.equal(await currentDocument(f.api), undefined);
});

test('active reverse copies display the back first and open both originals, never a repeated ID', async () => {
  const f = fresh();
  f.courses('backward');
  f.rows.get('chem')!.children!.push('bio-water');
  const { groups, excluded } = await scan(f);
  assert.equal(groups.length, 1);
  const group = groups[0];
  assert.deepEqual([group.direction, group.question, group.answer], ['backward', 'H₂O', 'Water']);
  assert.deepEqual([excluded.inactive, excluded.complex, excluded.repeated], [0, 0, 1]);
  for (const { id } of group.copies) assert.ok(await openCopy(f.api, id));
  assert.deepEqual(f.opened.sort(), ['bio-water', 'chem-water']);
});

test('a reverse card cannot match forward or both, even in swapped order, or an unverified reverse', async () => {
  const f = fresh();
  const backward = { getPracticeDirection: async () => 'backward' as const };
  f.put('original', 'bio', 'Water', 'H₂O', {
    ...backward, getCards: async () => [{ remId: 'original', type: 'backward' }],
  });
  f.rows.get('chem')!.children!.push('original');
  for (const [front, back] of [['Water', 'H₂O'], ['H₂O', 'Water']]) {
    f.put(`forward-${front}`, 'chem', front, back);
    const id = `both-${front}`;
    f.put(id, 'chem', front, back, {
      getPracticeDirection: async () => 'both',
      getCards: async () => ['forward', 'backward'].map(type => ({ remId: id, type })),
    });
  }
  f.put('paused', 'chem', 'Water', 'H₂O', { ...backward, getCards: async () => [] });
  f.put('wrong-direction', 'chem', 'Water', 'H₂O', backward);
  f.put('foreign', 'chem', 'Water', 'H₂O', {
    ...backward, getCards: async () => [{ remId: 'original', type: 'backward' }],
  });
  f.put('extra', 'chem', 'Water', 'H₂O', {
    ...backward, getCards: async () => ['backward', 'forward'].map(type => ({ remId: 'extra', type })),
  });
  const { groups, excluded } = await scan(f);
  assert.deepEqual(groups, []);
  assert.deepEqual([excluded.repeated, excluded.inactive, excluded.complex], [1, 1, 3]);
});

test('strict NFC and boundary trim, no case folding, punctuation changes, whitespace collapse or math rewriting', async () => {
  const f = fresh();
  f.put('a', 'bio', ' Café\r\nx  y ', ' α\rβ ');
  f.put('b', 'chem', '', 'α\nβ', { text: ['Cafe', '\u0301\nx  y'] });
  for (const [i, pair] of [['Café\nx y','α\nβ'], ['Café\nx  y','Α\nβ'], ['Café\nx  y','α\nβ.'], ['café\nx  y','α\nβ']].entries()) {
    f.put(String(i), 'chem', pair[0], pair[1]);
  }
  f.put('plus', 'bio', 'x+y', 'z');
  f.put('minus', 'chem', 'x−y', 'z');
  f.put('same1', 'bio', 'local', 'only');
  f.put('same2', 'bio', 'local', 'only');
  const { groups } = await scan(f);
  assert.deepEqual(groups.map(g => [g.question, g.answer, g.copies.length]), [['Café\nx  y', 'α\nβ', 2]]);
});

test('directions, paused cards, Concepts, properties, multiline items, clozes and media fail closed', async () => {
  const f = fresh();
  f.put('a', 'bio', 'Q', 'A');
  const add = (id: string, overrides: Parameters<typeof f.put>[4]) => f.put(id, 'chem', 'Q', 'A', overrides);
  add('paused', { getCards: async () => [] });
  add('reverse', { getPracticeDirection: async () => 'backward',
    getCards: async () => [{ remId: 'reverse', type: 'backward' }] });
  add('none', { getPracticeDirection: async () => 'none' });
  add('concept', { type: RemType.CONCEPT });
  add('prop', { isProperty: async () => true });
  add('multi', { isCardItem: async () => true });
  add('mismatch', { getCards: async () => [{ remId: 'foreign', type: 'forward' }] });
  add('cloze', { text: [{ i: 'm', text: 'Q', cId: 'gap' }] });
  add('image', { backText: ['A', { i: 'i', url: 'example.png' }] });
  add('math', { text: [{ i: 'x', text: 'Q' }] });
  for (const source of ['chem', 'bio']) {
    const id = `${source}-both`;
    f.put(id, source, 'Q', 'A', { getPracticeDirection: async () => 'both',
      getCards: async () => ['backward','forward'].map(type => ({ remId: id, type })) });
  }
  const { groups, excluded } = await scan(f);
  assert.deepEqual(groups.map(g => [g.direction, g.copies.length]), [['both', 2]]);
  assert.deepEqual([excluded.inactive, excluded.complex, excluded.rich], [2, 4, 3]);
});

test('portal contents, repeated references, nested source and cycle never supply a second copy', async () => {
  const f = fresh();
  const card = f.put('a', 'bio', 'Q', 'A');
  f.put('portal', 'chem', 'Portal', undefined, { type: RemType.PORTAL });
  f.put('hidden', 'portal', 'Q', 'A');
  f.rows.get('bio')!.children!.push('chem', card._id);
  f.rows.get('chem')!.children!.push('bio', card._id);
  const result = await scan(f);
  assert.deepEqual(result.groups, []);
  assert.equal(result.excluded.portals, 1);
  assert.equal(result.excluded.repeated, 4);
  assert.deepEqual(f.batches.flat().sort(), ['a','bio','chem','portal']);
});

test('zero, one, duplicate, and six sources rejected before any reads; five distinct sources accepted', async () => {
  const f = fresh();
  const all = Array.from({length: 6}, (_, i) => ({ id: String(i), title: 'Same title' }));
  for (const sources of [[], [all[0]], [all[0], all[0]], all]) {
    await assert.rejects(scan({ api: f.api, sources }), RangeError);
  }
  assert.deepEqual(f.batches, []);
  for (const { id, title } of all) { f.put(id, null, title); f.put(`c${id}`, id, 'Q', 'A'); }
  const result = await scan({ api: f.api, sources: all.slice(0, 5) });
  assert.equal(result.groups[0].copies.length, 5);
});

test('deleted source stops early; inaccessible child and rejected batch are partial, never silent misses', async () => {
  const f = fresh();
  f.courses();
  f.rows.delete('chem');
  const deleted = await scan(f);
  assert.ok(deleted.partial);
  assert.deepEqual(deleted.missing, [1]);
  assert.equal(deleted.checked, 2);
  const g = fresh();
  g.courses();
  g.put('lost', 'bio', 'branch');
  g.put('leaf', 'lost', 'Q', 'A');
  g.rows.delete('lost');
  const result = await scan(g);
  assert.ok(result.partial);
  assert.equal(result.groups.length, 1);
  assert.equal(result.excluded.unavailable, 1);
  assert.ok(!g.batches.flat().includes('leaf'));
  const read = g.api.rem.findMany;
  g.api.rem.findMany = ids => ids.includes('lost') ? Promise.reject(new Error('denied')) : read(ids);
  const denied = await scan(g);
  assert.ok(denied.partial);
  assert.equal(denied.excluded.unavailable, 5);
});

test('cancel during direction lookup discards results and prevents more SDK calls', async () => {
  const f = fresh();
  const stop = new AbortController();
  let extra = 0;
  f.put('stop', 'bio', 'Q', 'A', {
    getPracticeDirection: async () => { stop.abort(); return 'forward'; },
    isCardItem: async () => { extra++; return false; },
  });
  for (let i = 0; i < 40; i++) f.put(String(i), 'chem', 'note');
  await assert.rejects(compare(f.api, f.sources, stop.signal, () => {}), { name: 'AbortError' });
  assert.equal(extra, 0);
  assert.equal(f.batches.length, 2);
  assert.equal((await scan(f)).checked, 43);
});

test('wide tree bounds SDK calls, checks both courses and distinguishes exact cap from truncation', async t => {
  const f = fresh();
  let pending = 0, peak = 0, directionCalls = 0;
  for (let i = 0; i < 1998; i++) {
    f.put(String(i), i ? 'bio' : 'chem', 'Q', 'A', { getPracticeDirection: async () => {
      directionCalls++;
      peak = Math.max(peak, ++pending);
      await Promise.resolve();
      pending--;
      return 'forward';
    } });
  }
  assert.equal((await scan(f)).partial, false);
  f.batches.length = 0;
  directionCalls = 0;
  for (let i = 1998; i < 6000; i++) f.put(String(i), 'bio', 'Q', 'A');
  const result = await scan(f);
  const ids = f.batches.flat();
  assert.ok(result.partial && result.capped);
  assert.equal(result.groups[0].copies.length, 1998);
  assert.equal(ids.length, 2000);
  assert.equal(new Set(ids).size, 2000);
  assert.equal(directionCalls, 1998);
  assert.equal(f.batches.length, 251);
  assert.equal(Math.max(...f.batches.map(b => b.length)), 8);
  assert.equal(peak, 8);
  t.diagnostic(`${f.batches.length} findMany calls, ${ids.length} IDs, ${directionCalls} direction calls, peak ${peak}`);
});

test('slow metadata does not reorder matches or copies in the same batch', async () => {
  const f = fresh();
  f.courses('backward');
  const release = Promise.withResolvers<void>();
  for (const { id } of f.sources) f.put(id + '-new', id, 'Second question', 'New answer');
  f.rows.get('bio-water')!.getCards = async () => {
    await release.promise;
    return [{ remId: 'bio-water', type: 'backward' }];
  };
  f.rows.get('chem-water')!.getCards = async () => {
    await new Promise<void>(resolve => setImmediate(resolve));
    setImmediate(release.resolve);
    return [{ remId: 'chem-water', type: 'backward' }];
  };
  const { groups } = await scan(f);
  assert.deepEqual(groups.map(g => g.question), ['H₂O', 'Second question']);
  assert.deepEqual(groups[0].copies.map(c => c.id), ['bio-water', 'chem-water']);
});

test('closing the finder during a lookup stops navigation and further document reads', async () => {
  const f = fresh();
  f.courses();
  const read = f.api.rem.findOne;
  let controller = new AbortController();
  let documentReads = 0;
  f.rows.get('bio')!.isDocument = async () => { documentReads++; return true; };
  f.api.rem.findOne = async id => { controller.abort(); return read(id); };
  await assert.rejects(openCopy(f.api, 'bio-water', controller.signal), { name: 'AbortError' });
  assert.deepEqual(f.opened, []);
  controller = new AbortController();
  await assert.rejects(currentDocument(f.api, controller.signal), { name: 'AbortError' });
  assert.equal(documentReads, 0);
});

test('a mismatched lookup cannot open or select another Rem', async () => {
  const f = fresh();
  f.api.rem.findOne = async () => f.rows.get('chem');
  assert.equal(await openCopy(f.api, 'gone'), false);
  assert.equal(await currentDocument(f.api), undefined);
  assert.deepEqual(f.opened, []);
});

test('abort at the final progress callback never returns a report', async () => {
  const f = fresh();
  const controller = new AbortController();
  await assert.rejects(compare(f.api, f.sources, controller.signal, () => controller.abort()), { name: 'AbortError' });
});

test('invalid IDs and unreadable child lists never produce SDK requests outside the tree', async () => {
  const f = fresh();
  f.courses();
  f.rows.get('chem')!.children!.push(...([null, 12, '', ' '] as unknown as string[]));
  f.put('bad', 'bio', 'Malformed', undefined, { children: 'not-an-array' as unknown as string[] });
  const result = await scan(f);
  assert.equal(result.groups.length, 1);
  assert.ok(result.partial);
  assert.equal(result.excluded.unavailable, 5);
  assert.deepEqual(f.batches.flat().sort(), [...f.rows.keys()].sort());
  for (const id of ['', ' ', null, 0]) {
    await assert.rejects(scan({ api: f.api, sources: [f.sources[0], { id: id as string, title: 'Invalid' }] }), RangeError);
  }
  const sparse = [...f.sources];
  delete sparse[1];
  await assert.rejects(scan({ api: f.api, sources: sparse }), RangeError);
  assert.equal(f.batches.length, 2);
});

test('repeated child links cannot monopolize a scan even below the distinct Rem limit', async () => {
  const f = fresh();
  f.courses();
  f.rows.get('chem')!.children!.push(...Array(10000).fill('chem-water'));
  const result = await scan(f);
  assert.equal(result.groups.length, 1);
  assert.equal(result.checked, 6);
  assert.equal(result.capped, false);
  assert.ok(result.partial && result.linksCapped);
  assert.ok(result.excluded.repeated > 0 && result.excluded.repeated <= 4000);
});

test('an unreadable row does not discard matches from the rest of its batch', async () => {
  const f = fresh();
  f.courses();
  const find = f.api.rem.findMany;
  f.api.rem.findMany = async ids => (await find(ids))?.map(row => row._id === 'chem-cell' ? null! : row);
  const result = await scan(f);
  assert.ok(result.partial);
  assert.equal(result.excluded.unavailable, 1);
  assert.equal(result.groups.length, 1);
});

test('unknown practice directions and sparse text cannot produce false matches', async () => {
  const f = fresh();
  for (const { id } of f.sources) {
    const key = id + '-unknown';
    f.put(key, id, 'Unknown', 'Direction', {
      getPracticeDirection: async () => 'other' as 'forward',
      getCards: async () => [{ remId: key, type: 'other' }],
    });
    const text = ['AB'];
    if (id === 'bio') text.length = 2;
    f.put(id + '-sparse', id, 'A', 'B', { text });
  }
  const result = await scan(f);
  assert.deepEqual(result.groups, []);
  assert.ok(result.partial);
  assert.equal(result.excluded.unavailable, 2);
  assert.equal(result.excluded.rich, 1);
});

test('a deep chain uses bounded iterative reads and still visits the second source', async () => {
  const f = fresh();
  for (let i = 0; i < 2400; i++) f.put('node' + i, i ? 'node' + (i - 1) : 'bio', 'Heading');
  f.put('sibling', 'chem', 'Other heading');
  const result = await scan(f);
  assert.ok(result.partial && result.capped);
  assert.equal(result.checked, 2000);
  assert.ok(f.batches[1].includes('sibling'));
  assert.equal(new Set(f.batches.flat()).size, 2000);
});

test('compare again refreshes renamed source labels without changing the selection or reading extra rows', async () => {
  const f = fresh();
  f.courses();
  const before = await scan(f);
  f.rows.set('chem', { ...f.rows.get('chem')!, text: ['Geology'] });
  const after = await scan(f);
  assert.deepEqual(after.sources, [f.sources[0], { id: 'chem', title: 'Geology' }]);
  assert.equal(before.sources[1].title, 'Chemistry');
  assert.equal(f.sources[1].title, 'Chemistry');
  assert.deepEqual(after.groups, before.groups);
  assert.equal(f.batches.length, 4);
});
