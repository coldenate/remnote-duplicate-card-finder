import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Results } from '../src/Finder';
import type { Report } from '../src/scan';

test('partial reports avoid the host’s hidden .warning class and explain each coverage gap', () => {
  const report: Report = {
    sources: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
    groups: [], missing: [], checked: 2, partial: false, capped: false, linksCapped: false,
    excluded: { portals: 0, repeated: 0, complex: 0, rich: 0, inactive: 0, other: 0, unavailable: 0 },
  };
  function render(changes: Partial<Report>) {
    return renderToStaticMarkup(createElement(Results, { report: { ...report, ...changes }, open() {} }));
  }
  assert.doesNotMatch(render({}), /role="alert"/);
  const cases: [Partial<Report>, RegExp][] = [
    [{ checked: 2000, capped: true }, /Reached the 2,000 Rem limit/],
    [{ missing: [1] }, /Source 2 is missing/],
    [{ linksCapped: true }, /Too many repeated or invalid child links/],
    [{ excluded: { ...report.excluded, unavailable: 1 } }, /1 inaccessible or moved/],
  ];
  for (const [change, reason] of cases) {
    const html = render({ partial: true, ...change });
    const alert = html.match(/<div [^>]*role="alert"[^>]*>.*?<\/div>/)?.[0];
    assert.ok(alert);
    assert.match(alert, /class="finder-coverage-alert"/);
    assert.match(alert, /Partial coverage/);
    assert.match(alert, reason);
  }
});
