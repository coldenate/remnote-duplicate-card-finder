# Cross-Document Duplicate Finder

## [1.1.0](https://github.com/coldenate/remnote-duplicate-card-finder/releases/tag/v1.1.0) · 2026-12-27

Added a RemNote Guest screenshot, a quick start guide and direct links to support and version history. Included the MIT license in the plugin package.

Updated the icon and explained reverse-only matches and exclusions. The test runner no longer requires a local IPC socket.

Kept match and copy order stable when host lookups finish at different times. Closing the finder during a copy lookup now prevents a late navigation. Comparing again refreshes renamed document labels.

Bounded traversal of repeated child links and preserved readable matches when a batch contains malformed data. Unsupported directions and incomplete text can no longer create spurious matches.

Kept partial coverage alerts visible when RemNote hides elements with its own warning class.

Disabled stale commands when closing or restarting the plugin. Repeated activation now registers one command. Failed launches display a retry message when RemNote can show it.

Escape now cancels a comparison after clicking the sidebar heading or other static text. The guide explains how the document and copy numbers relate.
