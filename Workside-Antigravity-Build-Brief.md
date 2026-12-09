# Workside build brief for Antigravity

You are the product engineer and interaction designer for Workside. Build an installable Chrome extension that improves selected writing or AI prompts inside the app where the user is already working. Deliver the browser editing experience first, then add local file context and a Windows companion in the order below.

**Highlight text. Improve it. Put it back where it belongs.**

Select text → open Workside → choose an improvement → preview → replace → continue typing.

For the portfolio demo, the user can attach a passage from a local file, see which evidence informed a rewrite or AI prompt, and apply the result in place. The small editing card and reliable replacement are the core product.

## 1. Build brief and working agreements

- Inspect the workspace before changing anything. If the existing Workside Chrome starter is present, reuse its selection context menu, OpenRouter integration, keyless Copy prompt workflow, test cases, and side panel where they fit. If only the ZIP is present, unpack it into a working folder. If neither is available, initialize a clean project.
- Start Milestone A with deterministic model responses in a browser fixture. Implement and run the tests as you go. Continue into Milestone B using the same editor adapters and UI. Use the exit criteria to decide when each milestone is ready.
- Version 1 targets desktop Chrome on Windows, Gmail compose, and the ChatGPT composer. Include standard web text areas and read-only selections as lower-risk surfaces. Maintain a support matrix for specific editor and operation combinations.
- Account-dependent sites need a real, authorized browser session for live validation. Continue with fixture coverage when a session is unavailable, and label the corresponding integration as unverified. A website may move to Copy-only while its replacement and undo behavior is being verified.
- Use synthetic emails, prompts, logs, and release notes for demos and tests. Keep credentials, real emails, employer data, and user documents out of the repository and screenshots.

## 2. The three product workflows

### Rewrite an email in Gmail

Select “Build failed again. I’ll check it and update you.” Invoke Workside from the extension shortcut or right-click menu. Open the card by the selection. Choose **Make professional** and show one result:

> The build failed again. I’ll review the logs and share an update once I’ve identified the cause.

Allow the user to adjust the tone, preview the original, and choose **Replace**. Replace that exact selection, dismiss the card, restore editor focus, and let native Undo reverse the edit where verified.

### Improve a prompt in ChatGPT

Select “Fix my Jenkins pipeline.” Offer **Improve prompt** and preview a prompt with a goal, context, constraints, and a useful output format. Identify missing evidence with up to two compact actions, such as **Add failed stage log** and **Add Jenkinsfile excerpt**. The generated prompt should ask for the first three diagnostic steps and verification criteria. It should leave root cause open until more evidence is provided. Place the improved prompt back in the composer when the user clicks **Replace prompt**. The user sends it.

### Explain a selection and add real context

For a read-only log or document snippet, offer **Explain** and **Next steps** with a **Copy** action. Once local search ships, let the user attach a synthetic release-note passage reading “Build 142 passed Dev smoke checks. UAT approval is pending.” Show the passage as a removable chip and cite it in the preview. The rewritten update should preserve the build number and both statuses. Keep citation details in the preview unless the user chooses to insert them.

## 3. UI and interaction specification

### Surfaces

| Surface | Role | Required elements |
| --- | --- | --- |
| On-page card | Default invoked surface for one selection | Action row, preview, optional custom instruction, primary action, dismiss |
| Side panel | Longer responses, original-versus-suggestion comparison, and file context | Expand from card when needed, reuse the active request state, visible attachments |
| Extension settings | Setup and control | Shortcut help, provider connection, theme setting, clear data, site support details |
| Desktop command palette | Later milestone for local search and use outside Chrome | One search field, matching passages, keyboard navigation, preview, Esc to hide |

Keep the page free of floating buttons while Workside is idle. The toolbar icon and right-click item are discoverable entry points. Choose a configurable default Chrome command such as Ctrl+Shift+Y if available, and show the bound shortcut in onboarding. Offer the context menu when a shortcut is unavailable.

### Visual direction

Build a compact editing tool with a clear typographic hierarchy. Use a locally bundled variable Geist font if redistribution is suitable, with system UI as the fallback. Use typography, spacing, and contrast to lead the eye to the suggested text and action. Use small, familiar line icons alongside text labels. Keep decoration to a minimum.

| Design token | Light | Dark |
| --- | --- | --- |
| Card surface | #FCFDFB | #1B211D |
| Text | #17221D | #EFF5F0 |
| Secondary text | #4D5D54 | #B2C2B6 |
| Border | #D7E1D9 | #39463D |
| Primary accent | #2452D7 | #AABEFF |
| Primary button label | #FFFFFF | #142452 |

- Default card width 380–420 px, with a viewport-aware narrow layout. Use 12 px radius, 12–16 px inner padding, roughly 36 px controls, 13–14 px controls and labels, and 15 px preview text at roughly 1.5 line height. Keep styling scoped to the extension UI and avoid inheriting website CSS.
- Anchor below the selection when there is room. Flip above or clamp to the viewport when needed. For text areas without reliable range coordinates, anchor to the field edge. Work at 125–200% browser zoom, near viewport edges, and inside scrollable compose windows. Keep the action row reachable when the preview scrolls.
- Use a short entrance transition, around 120 ms, and respect reduced-motion preferences. Support system light and dark themes. Use visible focus indicators, accessible names, screen-reader status updates, and text labels for errors. Restore focus to the editor on dismissal or replacement where the original target remains valid.
- Keep the first view compact. Show three recommended actions and a secondary **More** menu. Offer **Rewrite**, **Shorten**, and **Fix grammar** for email. Offer **Improve prompt**, **Add detail**, and **Shorten** for prompts. Include **Ask for a change** to accept directions like “Friendly, under 70 words.” Pressing Enter in that field generates a preview. Applying text requires a separate, explicit action.

### States and copy

| State | Behavior |
| --- | --- |
| Open | Show the available actions immediately. Keep the selected text accessible in an **Original** disclosure. |
| Generating | Keep the card in place. Show a concise status and **Cancel**. Discard results for canceled or superseded requests. |
| Preview | Put the suggestion first. Offer **Replace** or **Replace prompt** for verified editors, **Copy** for read-only or unsupported editors, and **Try again**. |
| Selection changed | Keep the preview and show “Selection changed. Copy this suggestion or select the text again.” Disable Replace. |
| Connection required | Show **Connect model** and **Copy prompt**. Use the extension’s own settings page to enter a key. |
| Timeout or rate limit | Retain the request. Show a clear message with **Retry** and **Copy prompt**. |
| Applied | Close the card, return to the editor, and announce “Text replaced” without taking focus. |

Design the initial, loading, result, and stale-selection states before adding optional actions. View them together at real extension size and in light and dark mode.

## 4. Engineering design

### Browser extension

- Use Manifest V3. Prefer Vite, React, and TypeScript for the card and settings UI. Keep the editor adapters separate from view code. Put the card in a scoped Shadow DOM root and use an isolated-world content script. Scope access to a user gesture and the current tab where supported. Add permissions for specific features as they ship.
- Capture selection before moving focus into the card. Build adapters for supported text inputs and textareas, supported rich-text editors, and read-only selections. Track tab, frame, document lifetime, editor identity, selected text, range or offsets, and enough surrounding context to detect a stale target. Store DOM references only in the content script and treat them as invalid after navigation or detachment.
- Apply through the verified editor adapter and revalidate immediately before writing. Verify that the full draft retains unrelated text, surrounding formatting, and the correct selection target. Check that undo reverses only the Workside edit. Test multiline and Unicode input. For a selection spanning links or mixed formatting, verify preservation in that adapter before enabling replacement. Use Copy when the edit cannot be applied predictably.
- Use the service worker or another privileged extension context for provider calls. Keep API keys out of page scripts, renderer messages, fixtures, and logs. A typed message boundary should validate request shape and sender context. Avoid coupling the feature to fragile Gmail or ChatGPT CSS classes where semantic editor targeting works. Handle multiple compose windows and tab switches explicitly.

### AI actions and local context

- Separate the prompt builder, provider adapter, output validation, and editor application. Start with OpenRouter for live calls, plus a deterministic demo provider. Support a manual **Copy prompt** flow without a key. Show users which text will be sent to a cloud provider, including any attached excerpt. Keep a request identifier so late responses cannot overwrite a newer preview.
- Keep the selected text, optional user instructions, and attached passages in distinct fields. Treat passages as reference data. A rewrite preserves the user’s meaning, names, dates, amounts, and commitments. Prompt improvement retains intent, exposes unknowns as missing inputs, and avoids fabricating context. Use structured results with a suggestion, optional missing inputs, and source IDs for attached passages. Validate the result locally. Render model text as plain text. Model output cannot apply edits or send messages on its own.
- Add a local Windows companion with Tauri, React, and SQLite FTS5. Start with user-selected folders containing Markdown, text, and logs. Add text-based PDF and DOCX extraction later. Persist file path, structured section or location, extracted passage, and a stable source ID. Use BM25 and show matched snippets with location. Reindex changed files and remove deleted files and revoked folders from the index.
- Connect Chrome to the installed companion through a registered Native Messaging host. The desktop app owns folder access and the index. The extension requests search snippets and attaches only the passages the user selects. Keep the index local. If no companion is installed, the core extension works and users can paste an excerpt manually.
- Add an optional local model after measuring it on the target 8 GB Windows laptop. Search, preview, and prompt export should remain usable with the model off. Treat cloud processing as an explicit user choice.

### Future editor integrations

Keep Google Docs, Word desktop, and general Windows applications in the support matrix. Ship clipboard-assisted workflows first. Add site-specific or app-specific integration when a supported selection and replacement path is available. Standardize **Copy** as the fallback across all surfaces.

## 5. Milestones and release gates

| Milestone | Deliverable | Exit criteria |
| --- | --- | --- |
| A. Interaction and editing | Loadable extension, demo fixture, card, shortcut, context menu, deterministic preview | Complete select → preview → apply → undo in a standard text area and a rich-text fixture. Verify correct behavior when the target changes. |
| B. Browser beta | Gmail compose and ChatGPT composer validation, provider integration, keyless copy, support matrix | Record exact supported combinations after live testing. Verify that the user can finish an email rewrite and a prompt improvement without leaving the page. |
| C. Portfolio feature | Local folder search, attached passage, citation preview | Select → search → attach → generate → replace on a synthetic release update. Verify that deleting a file or removing its folder removes its results. |
| D. Desktop reach | Windows tray, global shortcut, clipboard workflow, optional local model | Shortcut shows a compact palette, Esc hides it, and the copy-and-paste workflow works in documented apps. |

## 6. Test plan and quality targets

| Scenario | Required result |
| --- | --- |
| Partial selection with repeated words | Exactly the chosen occurrence changes. Surrounding text stays intact. |
| Multiline selection, emoji, links, mixed style | Replacement meets the adapter’s documented limits and preserves content outside the selection. Unsupported formatting falls back to Copy. |
| Editor changes during generation | Preview remains available for Copy. No write occurs to the changed target. |
| Two drafts, tab switch, or navigation | Results stay tied to the originating editor. Applying in the wrong editor is impossible in the tested paths. |
| Undo, Escape, keyboard-only operation | One Undo restores the edit in supported paths. Escape restores focus. Controls are usable without a mouse. |
| No API key, timeout, malformed result, rate limit | Explain what happened. Keep the selected text in the active workflow and preserve the copy fallback. |
| Browser zoom, edge placement, dark mode | Card fits the viewport. Keyboard focus and primary actions stay visible. |
| Read-only content and sensitive input | Read-only content offers Copy. Password fields are excluded. No page content is sent before the user requests processing. |
| Attached evidence | Source preview opens at the relevant location where supported. Suggested facts remain supported by the selected passages. |

Use browser end-to-end tests with local fixtures and provider mocks, plus a manual smoke checklist for live editors. Target a p95 of 150 ms from warm invocation to a visible card and a p95 of 300 ms for search over a documented 500-file text fixture. Require zero stale-target writes across the test suite. Report model latency separately.

Build a 40-task evaluation set of synthetic emails, prompts, and retrieval tasks. Track time from selection to accepted edit, time to first useful result, key-fact preservation, replacement/undo pass rate by editor, Recall@5 for search, and how often citations support the claims. Compare at least one complete workflow against manual copy-and-paste AI chat. Publish sample size and measurement conditions with the results.

## 7. Deliverables

1. Installable unpacked Chrome build, source code, build commands, and a short setup guide.
2. A bundled demo workspace and a local test page with no account or API key required to try the full interaction.
3. Screenshots of the card in light and dark mode, plus keyboard behavior and editor support documented in the README.
4. A record of automated test results and live checks, with verified, copy-only, and pending support clearly marked.
5. A 60-second portfolio demo showing an email rewrite, an improved AI prompt, and the local-file workflow once complete.

Start by opening the existing project, implementing Milestone A, and running the browser fixture. In your handoff, include the install path, tests run, screenshots or a recording when available, and which live editor checks are still pending.

## Implementation references

- [Chrome activeTab permission](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab/)
- [Chrome content scripts and isolated worlds](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)
- [MDN editing commands and undo behavior](https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand)
- [SQLite FTS5](https://www.sqlite.org/fts5.html)
- [Tauri global shortcuts](https://v2.tauri.app/plugin/global-shortcut/)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
