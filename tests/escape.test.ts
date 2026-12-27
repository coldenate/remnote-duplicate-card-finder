import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindScanEscape } from '../src/Finder';

test('Escape works with body or sidebar focus and releases its listener after a scan', () => {
  const doc = Object.assign(new EventTarget(), { body: new EventTarget() });
  const button = new EventTarget();
  const panel = {
    ownerDocument: doc,
    contains: (target: EventTarget) => target === button,
  } as unknown as HTMLElement;
  let canceled = 0;
  const unbind = bindScanEscape(panel, () => { canceled++; });
  function press(target: EventTarget, key = 'Escape', composing = false) {
    const event = new Event('keydown', { cancelable: true });
    // Simulate the original target of a key event bubbling up to the document.
    Object.defineProperty(event, 'target', { value: target });
    Object.assign(event, { key, isComposing: composing });
    doc.dispatchEvent(event);
    return event.defaultPrevented;
  }
  assert.ok(press(doc.body));
  assert.ok(press(button));
  assert.equal(press(new EventTarget()), false);
  assert.equal(press(doc.body, 'Enter'), false);
  assert.equal(press(doc.body, 'Escape', true), false);
  unbind();
  assert.equal(press(doc.body), false);
  assert.equal(canceled, 2);
});
