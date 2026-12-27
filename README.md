<img src="public/logo.svg" width="72" height="72" alt="Two overlapping flashcards with matching marks">

# Cross-Document Duplicate Finder

Compare basic text flashcards across **two to five RemNote documents**. Open each matching card in its original notes to decide whether the repetition is useful. The finder never merges, deletes, edits or reschedules cards.

## Compare two courses

1. Open **Biology** as a document, not a zoomed bullet. Run **Cross-Document Duplicate Finder** from the Omnibar.
2. In the right sidebar, choose **Add current document**. Open **Chemistry** in the editor and add it the same way. Check the numbered list, then choose **Compare cards**.
3. Review the question, answer and direction. Use **Open 1** and **Open 2** to visit the copies in context. For longer reports, move between matches or page through copies.

The number before a document title is its position in your source list. The number after **Open** counts copies of the current match in the order found. For example, **Open 1** beside **2. Chemistry** takes you to the first copy, in Chemistry. Choose by document title.

![Illustration: Biology and Chemistry each contain Water ← H₂O. The reverse-only match asks H₂O and answers Water. Open 1 leads to Biology and Open 2 to Chemistry. The two Cell answers differ.](public/walkthrough.svg)

In this example **Water ← H₂O** is practiced in reverse: you see **H₂O** and recall **Water**. Both documents have that exact card. **Cell** means a unit of life in one course and an electrochemical device in the other, so it doesn't match. The finder compares text, not meaning. Check the surrounding notes even when the wording is identical.

## Install on desktop

Use a desktop RemNote client that supports **Settings → Plugins → Build → Develop from localhost**. If you only have the source, [build the ZIP](#build-and-check) first.

1. Extract the installation archive (`PluginZip.zip` for a local build) into an empty folder. Check that `manifest.json` is at its root.
2. Serve only that folder with a CORS-enabled static server bound to `127.0.0.1`.
3. In **Develop from localhost**, enter the server’s root URL with a trailing slash, choose **Develop** and review the read permission. Keep the server running while using the plugin.

This route does not require uploading a ZIP. The demo is a separate synthetic editor, not a plugin server.

The Omnibar command opens the finder. There are no settings to configure. **Remove** takes a document off the comparison list, not out of RemNote. **Cancel** or **Escape** in the sidebar stops a running comparison and discards its results. Reads already requested may finish.

## What counts as a match?

- Distinct Rem in different selected documents must have the same question, answer **and practice direction**. Forward, reverse-only and both-directions cards are separate. Swapping the sides of a forward card doesn't make it a reverse-only match.
- Only outer whitespace, line endings and Unicode NFC are normalized. Case, punctuation, internal spaces and plain-text math matter.
- Only active basic cards with plain text on both sides and no children qualify. The finder skips paused or disabled cards, Concepts, Descriptors, properties, multiline cards, formatted text, references, clozes, media and structured math.
- The finder follows ordinary child links, not portals. It counts a Rem ID once, even if encountered again. Selected documents are starting points, not candidate cards. A nested selection starts its own branch.

## Read the coverage warning

Each comparison requests up to **2,000 distinct Rem in total**, including the source documents. A separate limit of 4,000 child links keeps repeated or invalid links from stalling the scan. Expand **Exclusions** to see what was skipped. **Partial coverage** means the scan reached either limit or couldn't read part of a source. A missing branch can hide a match. If fewer than two documents are readable, the finder stops rather than reporting zero matches.

| Problem | What to do |
| --- | --- |
| Can't add a source or start comparing | Open a document page in the focused pane. Add at least two different documents. |
| Partial coverage | Try smaller documents. Remove missing sources and add readable replacements. |
| Expected card missing | Check both sides, direction and active status. Look for formatting, child notes or a portal. |
| Copy unavailable or notes changed | The report is a snapshot. Choose **Compare again** to refresh it. |

## Privacy and removal

The sandboxed plugin requests **All / Read** because the documents you choose can be anywhere and need not stay open together. It reads the active document when you add it, the chosen sources and their ordinary descendants during comparison, and individual copies you open. It doesn't index the knowledge base, save note text, log it or send it to a comparison service.

**Clear all** resets the sources and report immediately. Unmounting the widget also clears them; hiding the sidebar may not. To stop using the plugin, disable or remove it in **Settings → Plugins**. No notes or study schedules need to be restored.

## Build and check

Use Node.js 22.15 or newer and npm. From the directory containing `package.json`:

```sh
npm ci
npm run typecheck
npm test
npm run validate
npm run build
```

Validation uses the pinned RemNote SDK's manifest parser. The build writes `PluginZip.zip` in the project root. To try the two-course example without a knowledge base, run `npm run demo` and open the loopback address it prints. This is a synthetic editor, not a RemNote installation.

## License

Copyright © 2026 coldenate. This plugin is available under the [MIT License](LICENSE.txt). Bundled dependencies retain their own licenses. See the [third-party notices](THIRD-PARTY-NOTICES.txt).
