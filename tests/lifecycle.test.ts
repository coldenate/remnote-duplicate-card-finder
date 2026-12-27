import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { buildSync } from 'esbuild';

// Exercise the actual entry point without loading the SDK's browser renderer.
const entry = buildSync({
  entryPoints: ['src/widgets/index.tsx'], external: ['@remnote/plugin-sdk'],
  bundle: true, format: 'cjs', write: false,
}).outputFiles[0].text;

function fixture() {
  const commands: (() => Promise<void>)[] = [];
  const errors: string[] = [];
  let widget = false, registered = 0, removed = 0, opened = 0;
  const plugin = {
    app: {
      async registerWidget() { registered++; widget = true; },
      async unregisterWidget() { removed++; widget = false; },
      async registerCommand(command: { action: () => Promise<void> }) { commands.push(command.action); },
      async toast(text: string) { errors.push(text); },
    },
    window: { async openWidgetInRightSidebar() { opened++; } },
  };
  type Hook = (instance: typeof plugin) => Promise<void>;
  let activate!: Hook, deactivate!: Hook;
  runInNewContext(entry, { require: () => ({
    WidgetLocation: { RightSidebar: 'right-sidebar' },
    declareIndexPlugin(on: Hook, off: Hook) { activate = on; deactivate = off; },
  }) });
  return {
    ...plugin, commands, errors, on: () => activate(plugin), off: () => deactivate(plugin),
    counts: () => ({ widget, registered, removed, opened }),
  };
}

test('closing during registration discards the late widget and skips command registration', async () => {
  const f = fixture(), wait = Promise.withResolvers<void>();
  const register = f.app.registerWidget;
  f.app.registerWidget = async () => { await wait.promise; await register(); };
  const starting = f.on();
  await f.off();
  wait.resolve();
  await starting;
  assert.equal(f.commands.length, 0);
  assert.equal(f.counts().widget, false);
});

test('duplicate activation is idempotent and retained commands stay inert across reactivation', async () => {
  const f = fixture();
  await Promise.all([f.on(), f.on()]);
  await f.on();
  assert.equal(f.commands.length, 1);
  await f.off();
  await f.off();
  await f.commands[0]();
  await f.on();
  await f.commands[0]();
  await f.commands[1]();
  assert.deepEqual(f.counts(), { widget: true, registered: 2, removed: 1, opened: 1 });
});

test('a delayed removal cannot close a reactivated widget', async () => {
  const f = fixture(), wait = Promise.withResolvers<void>();
  const remove = f.app.unregisterWidget;
  f.app.unregisterWidget = async () => { await wait.promise; await remove(); };
  await f.on();
  const stopping = f.off(), starting = f.on();
  await new Promise<void>(resolve => setImmediate(resolve));
  wait.resolve();
  await Promise.all([stopping, starting]);
  assert.equal(f.counts().widget, true);
});

test('failed opens and teardown do not reject or leave an actionable command', async () => {
  const f = fixture();
  await f.on();
  const fail = async () => { throw new Error('synthetic rejection'); };
  const open = f.window.openWidgetInRightSidebar;
  f.window.openWidgetInRightSidebar = fail;
  await f.commands[0]();
  assert.equal(f.errors.length, 1);
  f.app.toast = fail;
  await f.commands[0]();
  f.app.unregisterWidget = fail;
  await f.off();
  f.window.openWidgetInRightSidebar = open;
  await f.commands[0]();
  assert.equal(f.counts().opened, 0);
});

test('failed command registration removes its widget and permits a clean retry', async () => {
  const f = fixture();
  const register = f.app.registerCommand;
  f.app.registerCommand = async command => { await register(command); throw new Error('unavailable'); };
  await f.on();
  await f.commands[0]();
  assert.equal(f.counts().widget, false);
  f.app.registerCommand = register;
  await f.on();
  await f.commands[1]();
  assert.equal(f.counts().opened, 1);
});
