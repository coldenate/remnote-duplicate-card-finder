import { declareIndexPlugin, WidgetLocation } from '@remnote/plugin-sdk';

const location = WidgetLocation.RightSidebar;
declareIndexPlugin(async plugin => {
  await plugin.app.registerWidget('finder', location, {
    widgetTabTitle: 'Duplicate cards',
    dontOpenByDefaultInTabLocation: true,
  });
  await plugin.app.registerCommand({
    id: 'find-duplicate-cards',
    name: 'Cross-Document Duplicate Finder',
    action: async () => { await plugin.window.openWidgetInRightSidebar('finder'); },
  });
}, async plugin => {
  await plugin.app.unregisterWidget('finder', location);
});
