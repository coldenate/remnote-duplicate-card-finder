import type { Reader, Row } from '../src/scan';

export function fixture(types: Reader['types'], navigate?: (id: string) => void) {
  const rows = new Map<string, Row>();
  const batches: string[][] = [];
  const opened: string[] = [];
  let current = 'bio';
  function put(id: string, parent: string | null, front: string, back?: string, overrides?: Partial<Row>) {
    const row: Row = {
      _id: id, parent, text: [front], backText: back ? [back] : undefined, children: [], type: types.DEFAULT_TYPE,
      isDocument: async () => !parent,
      getPracticeDirection: async () => 'forward',
      getCards: async () => [{ remId: id, type: 'forward' }],
      isCardItem: async () => false,
      isProperty: async () => false,
      openRemInContext: async () => { opened.push(id); navigate?.(id); },
      ...overrides,
    };
    rows.set(id, row);
    if (parent) rows.get(parent)?.children?.push(id);
    return row;
  }
  const sources = [{ id: 'bio', title: 'Biology' }, { id: 'chem', title: 'Chemistry' }];
  for (const { id, title } of sources) put(id, null, title);
  const api: Reader = {
    types,
    window: { getFocusedPaneId: async () => 'pane', getOpenPaneRemId: async () => current },
    rem: {
      findOne: async id => rows.get(id),
      findMany: async ids => {
        batches.push(ids);
        // Missing and unordered results are both possible.
        return ids.map(id => rows.get(id)).filter((row): row is Row => !!row).reverse();
      },
    },
  };
  function courses(direction: 'forward' | 'backward' = 'forward') {
    for (const { id } of sources) {
      const water = `${id}-water`;
      put(water, id, direction === 'backward' ? 'Water' : 'What is the formula for water?', 'H₂O', {
        getPracticeDirection: async () => direction,
        getCards: async () => [{ remId: water, type: direction }],
      });
      put(`${id}-cell`, id, 'Cell', id === 'bio' ? 'The basic unit of life' : 'A device that converts chemical energy into electricity');
    }
  }
  return { api, put, rows, batches, opened, sources, courses, select(id: string) { current = id; } };
}
