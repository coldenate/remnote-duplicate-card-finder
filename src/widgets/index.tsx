import { declareIndexPlugin, WidgetLocation, type RNPlugin } from '@remnote/plugin-sdk';

const location = WidgetLocation.RightSidebar;
const active = new WeakMap<RNPlugin, { registered: boolean }>();
const removing = new WeakMap<RNPlugin, Promise<void>>();

async function removeWidget(plugin: RNPlugin) {
  // A host shutting down may have already removed the widget.
  const done = plugin.app.unregisterWidget('finder', location).catch(() => {});
  removing.set(plugin, done);
  await done;
  if (removing.get(plugin) === done) removing.delete(plugin);
}

async function deactivate(plugin: RNPlugin) {
  const session = active.get(plugin);
  active.delete(plugin);
  if (session?.registered) await removeWidget(plugin);
}

declareIndexPlugin(async plugin => {
  if (active.has(plugin)) return;
  const session = { registered: false };
  active.set(plugin, session);
  const current = () => active.get(plugin) === session;
  const cleanup = removing.get(plugin);
  if (cleanup) await cleanup;
  if (!current()) return;
  try {
    await plugin.app.registerWidget('finder', location, {
      widgetTabTitle: 'Duplicate cards',
      dontOpenByDefaultInTabLocation: true,
    });
    if (!current()) {
      if (!active.has(plugin)) await removeWidget(plugin);
      return;
    }
    session.registered = true;
    await plugin.app.registerCommand({
      id: 'find-duplicate-cards',
      name: 'Cross-Document Duplicate Finder',
      action: async () => {
        if (!current()) return;
        try {
          await plugin.window.openWidgetInRightSidebar('finder');
        } catch {
          if (current()) await plugin.app.toast('Could not open Duplicate Finder. Try again.').catch(() => {});
        }
      },
    });
  } catch {
    if (!current()) return;
    await deactivate(plugin);
    if (!active.has(plugin)) await plugin.app.toast('Could not start Duplicate Finder. Re-enable the plugin to retry.').catch(() => {});
  }
}, deactivate);
