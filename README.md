# Cross-Document Duplicate Finder

[![Install from the RemNote marketplace](https://raw.githubusercontent.com/coldenate/remnote-duplicate-card-finder/main/.github/badges/remnote.svg)](https://www.remnote.com/plugins/remnote-duplicate-card-finder) [![GitHub release v1.1.0](https://raw.githubusercontent.com/coldenate/remnote-duplicate-card-finder/main/.github/badges/v1.1.0.svg)](https://github.com/coldenate/remnote-duplicate-card-finder/releases/tag/v1.1.0)

Compare basic text flashcards in **two to five documents**. See the question and answer once, then open each copy in its original notes. You decide whether to keep the repetition. The finder never edits, merges, deletes or reschedules cards.

[Install from the RemNote marketplace](https://www.remnote.com/plugins/remnote-duplicate-card-finder) or search for **Cross-Document Duplicate Finder** in **Settings → Plugins**.

## Compare two documents

1. In RemNote on desktop or web, open a document and run **Cross-Document Duplicate Finder** from the omnibar.
2. In the right sidebar, choose **Add current document**. Open the next document in the editor, add it the same way and choose **Compare cards**.
3. Review the question, answer and practice direction. Select **Open 1** or **Open 2** to visit a copy. Use **Next match** to continue.

![RemNote Guest shows two matches between Ocean Currents and Marine Biology. The first match asks what upwelling is and lists two copies.](public/screenshot.png)

In this example, **Open 1** takes you to *Marine Biology*, the second document you added. The number before a title identifies the source. The number after **Open** counts copies of this match. Pick by title when in doubt.

## What matches?

- Two different Rem in different documents must have the **same question, answer and practice direction**. Forward, reverse-only and two-way cards are separate. For a reverse-only card, the back is the question.
- The comparison normalizes outer whitespace, line endings and Unicode NFC. Capitalization, punctuation, internal spaces and plain-text math matter.
- Only active basic cards with plain text on both sides and no children qualify. The finder skips paused or disabled cards, Concepts, Descriptors, properties, formatted text, references, clozes, media, multiline cards and structured math.
- Each selected document starts a branch. The finder follows ordinary children, skips portals and counts each Rem ID once. Selecting a nested document makes it a separate source.

## Check how much was compared

Expand **Exclusions** to see what the finder skipped. A comparison requests up to **2,000 distinct Rem** across all sources, including the documents themselves, and follows at most **4,000 child links**.

**Partial coverage** means a limit was reached or a branch could not be read. A missing branch can hide matches. Try smaller documents or replace inaccessible sources. If fewer than two documents are readable, the comparison stops.

- **Another panel opened?** Return focus to the document and run the command again. If the sidebar opens without keyboard focus, click inside it before using Tab.
- **Can’t add a source?** Focus the document page itself. A zoomed bullet may lack a document target.
- **Notes changed?** The results are a snapshot. Choose **Compare again** to refresh them.
- **Want to stop?** Choose **Cancel** or press Escape in the sidebar to discard a running comparison. Reads already requested may finish. **Remove** drops a source from the list and leaves the document intact.

## Privacy and removal

The sandbox requests **All · Read** so the selected documents can be in separate branches. It reads the current document when added, the selected outlines during comparison and copies you open. It never indexes the knowledge base, stores a persistent copy of your text or sends it to an external service.

**Clear all** resets both the source list and the results immediately. Hiding the sidebar can leave them in memory. Disable or remove the plugin in **Settings → Plugins**.

## Support and license

[Report an issue](https://github.com/coldenate/remnote-duplicate-card-finder/issues) · [Version history](https://github.com/coldenate/remnote-duplicate-card-finder/blob/main/CHANGELOG.md)

Copyright © 2026 coldenate. This plugin is available under the [MIT License](LICENSE.txt). Bundled dependencies retain their own licenses. See the [third-party notices](THIRD-PARTY-NOTICES.txt).
