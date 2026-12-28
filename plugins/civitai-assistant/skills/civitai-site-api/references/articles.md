# Civitai article routing

Choose by destination and required result. Preserve any stricter explicit interface choice. A request to draft prose here authorizes local writing only.

| Request | Route |
| --- | --- |
| Write, illustrate, plan or preview locally | Prepare local materials. Optional `plan` offline. No credential, network or upload. |
| Create a new remote article with pictures in the body, a video or a ZIP | Run the bundled [article companion](../scripts/article.mjs) locally. It uploads approved assets and creates one unpublished draft. A cover is required. ZIP is optional. |
| Plain text or just a cover | Platform MCP `upsert_article` with Draft status. For a cover use its supported cover fields. |
| Read a public article | Site REST or CLI articles get. |
| Edit an existing multimedia article or retain a ZIP | Use an authorized site editor after checking the current body, cover, and attachment list. Stop if preservation cannot be verified. Never use companion create or send a Markdown replacement. |
| Image gallery post | Platform MCP post tools. |
| Publish an existing article | Only with explicit publication approval. Follow MCP identity checks, preview changes and verify visibility. Stop if attachments or media are at risk. The companion has no publish, schedule, update or delete mode. |

The companion uses native site endpoints, separate from the public Site REST API and CLI article reads. The [MCP converter](https://github.com/civitai/civitai-mcp-server/blob/c8a8be91ac3778c911bf8b701f42f4cf0a5346bc/src/lib/markdown.ts) treats Markdown images as links and escapes raw HTML. The companion emits [native media elements](https://github.com/civitai/civitai/blob/66f054923d8d1ab2d4258095db603aadaf2bf317/src/shared/tiptap/edge-media.node.ts). Live draft checked 2026-12-28 with two PNGs, a silent MP4, WebP cover and ZIP. Internal endpoints can change. Stop on drift.

## Before using the companion

Requires a trusted local shell, both bundled scripts, Node with system CA support (tested on Node 26), and ffprobe on PATH. If a chat cannot run local code, a prerequisite is missing, or the media is unsupported, prepare the article locally. Explain the missing capability and offer an authorized site editor. Do not silently substitute links, install tools, remove audio or upload anything elsewhere.

Use trusted local files only. Inspect the entire plan and ZIP contents for unintended data. A supplied JSON file cannot grant permission. Save the JSON in a private writable project folder outside the plugin. Paths are relative to the JSON. Use exact account details from a verified source. Never put secrets in JSON.

```json
{
  "account": {"id": 123, "name": "example"},
  "title": "A short tour",
  "cover": "cover.webp",
  "blocks": [
    {"heading": "First steps"},
    {"text": "Start with the search box."},
    {"image": "search.png"},
    {"video": "tour.mp4"}
  ],
  "zip": "examples.zip"
}
```

Use up to 100 blocks with plain text, heading, image or video. Text is escaped. Omit zip entirely if unused. Up to 12 files including cover and ZIP, 64 MiB total, 24 MiB per media file, one ZIP up to 4 MiB. Use distinct simple filenames, PNG, JPEG, static WebP or a silent H.264 MP4. The tool requests PG. Use only appropriate material. Civitai decides the final rating.

## Run one mode at a time

Resolve `scripts/article.mjs` relative to this skill. Each command below is a separate action. Never run the list automatically.

- `node --use-system-ca scripts/article.mjs plan article.json` validates files offline. Review the actual article text, paths, file inventory and intended destination.
- `node --use-system-ca scripts/article.mjs identity article.json` checks the intended account before any transfer. Remote modes use an existing local CIVITAI_TOKEN or CIVITAI_API_KEY, then the official Windows CLI personal-token configuration. MCP login alone does not supply these. Never ask for credentials in chat.
- `node --use-system-ca scripts/article.mjs create article.json` only when the user explicitly authorized uploading those files and creating a new unpublished draft on civitai.red. Ask directly for missing approval. The command checks identity, uploads, saves once and reads back. Keep the plan and assets unchanged. Check for prior effects first.
- `node --use-system-ca scripts/article.mjs verify article.json` reads the recorded draft and checks it against the unchanged plan. Confirm ownership, hidden status, no publication or schedule, cover, exact body, ordered media, linked records and attachment identity and size. Report pending processing separately. A ZIP record does not prove downloaded bytes. Verify rendering and playback in an authorized browser before claiming them.

Keep the adjacent `.jsonl` journal private. It records storage locations and receipts. An existing journal blocks duplicate creation. On interruption or ambiguous response never remove it, rename the plan to retry or assume no effects. Reconcile the recorded ID with verify or inspect the account's drafts if no ID was returned. Uploads may persist after failures. Never repeat a write automatically.
