# Site API contract

Use this reference to choose an endpoint and avoid the recurring contract traps. The details are derived from the official developer-site snapshot recorded in `source-baseline.md`.

## Contents

- [Cross-cutting rules](#cross-cutting-rules)
- [Endpoint matrix](#endpoint-matrix)
- [Resource notes](#resource-notes)
- [AIR identifiers](#air-identifiers)
- [Identity and integrity](#identity-and-integrity)

## Cross-cutting rules

- Base URL: `https://civitai.com/api/v1/`.
- Public responses are JSON and are generally edge-cached for about five minutes. Authenticated calls bypass shared caching.
- Public CORS is open. Credentialed browser requests are restricted to allowed Civitai origins; use a local client when cross-origin auth fails.
- Region and green-domain policy can silently clamp mature content to SFW. Fewer results do not prove the requested NSFW filter was honored.
- The bundled helper adds `nsfw=true` to `GET /models` when the parameter is absent. This includes safe and mature parent records; it does not mean every returned model is marked `nsfw: true`. An explicit `nsfw=false` remains available for a request that specifically asks for SFW-only results.
- Error bodies are usually `{ "error": "..." }`, but some internal validation errors use `code`, `message`, and optional `issues`.
- Follow the [retry policy](#retry-policy) for transient failures.
- Page numbering is one-based. For most page-based lists, `page * limit > 1000` returns `429`; use cursors for deep traversal.
- Treat every cursor as opaque. Stop on missing `nextCursor` or `nextPage`, not on totals.
- Full-text `GET /models?query=...` requires cursor traversal and is incompatible with `page`.
- Fetch `GET /enums` live. Enum contents change as Civitai adds model families and file types.

## Retry policy

- Only GET and the two documented bulk hash POST routes may retry on HTTP 429 or 500–599. The default is four retries. Set `-MaxRetries 0` to disable them. The helper refuses redirects.
- Wait for the full `Retry-After` interval, in seconds or standard GMT HTTP date form. If the value is invalid or exceeds the automatic 30-second wait limit, stop and report the deferral. Without a header, back off exponentially up to 30 seconds. A timeout, malformed response or other HTTP error ends the operation.
- Never automatically repeat a write or an unrecognized POST. After an ambiguous result, verify the actual state using a separately authorized read. For Vault, use `GET /vault/check-vault` and compare membership with the intended outcome. A successful toggle returns `success: true` with a positive integer `vaultId` for addition and no ID for removal.

Checked [Vault](https://developer.civitai.com/site/reference/vault.md) and [errors](https://developer.civitai.com/site/guide/errors.md) on 2026-12-18. The allowlist and wait limit are local policy.

## Endpoint matrix

| Endpoint | Auth | Purpose and important limits |
|---|---|---|
| `GET /models` | Mixed | Search/list models. `limit` 1-100; supports cursor/page, query, IDs, creator, tag, types, base models, sorting, NSFW and generation filters. `favorites` and `hidden` require auth. |
| `GET /models/{id}` | Public | Fetch one model with creator, stats, tags, versions, files, and previews. |
| `GET /model-versions/{id}` | Mixed | Fetch a published version, files, hashes, previews, moderation/early-access fields, and canonical AIR. Auth may reveal unlocked early-access data. |
| `GET /model-versions/by-hash/{hash}` | Public | Resolve a recorded AutoV1, AutoV2, AutoV3, SHA256, BLAKE3, or CRC32 hash case-insensitively. |
| `POST /model-versions/by-hash` | Public | Read-only bulk lookup of up to 100 full 64-character SHA256 values; unmatched hashes are omitted. Returns full version objects. |
| `POST /model-versions/by-hash/ids` | Public | Read-only bulk lookup of up to 10,000 SHA256 values; returns `{modelVersionId, hash}` pairs and omits misses. |
| `GET /model-versions/mini/{id}` | Mixed | Lightweight download/generation capability record. Optional `epoch` selects a private training-result epoch. |
| `GET /images` | Public | Gallery search. Default 50, maximum 200; cursor/page; filters include post/model/version/user/media/base model. `withMeta=true` exposes free-form generation metadata. |
| `GET /articles` | Public | Public, scanned, published articles. Cursor only; maximum 100; title query, tag IDs, username, sort, NSFW. |
| `GET /articles/{id}` | Public | Full public article including body. Missing, private, draft, or unpublished all appear as `404`. |
| `GET /collections` | Public | Public collections. Cursor only for `Newest`; `Most Followers` plus cursor is `400`. Maximum 100. |
| `GET /collections/{id}` | Public | One public collection. Private and missing both appear as `404`. |
| `GET /creators` | Public | Published-model creators. Page only; maximum 200; username query. |
| `GET /tags` | Public | Model tags only. Page only; maximum 200; totals can be zero even when items exist. |
| `GET /users` | Public | Resolve IDs or perform username-prefix search. Always pass `ids` or `query`; otherwise the result is not useful. |
| `GET /me` | Authenticated | Token owner, tier, status, membership, and subscriptions. Missing, malformed, and revoked tokens all return `401`. |
| `GET /permissions/check` | Public | Bulk generation permission check for model-version IDs. Bearer identity is ignored; pass `userId` explicitly when intended. |
| `GET /vault/get` | Authenticated member | Get/create the caller's vault. Free-tier callers receive `200 {"vault":null}` rather than `403`. |
| `GET /vault/all` | Authenticated member | Page through vault items; maximum 200; supports text, type, category, base-model, date, and sort filters. |
| `GET /vault/check-vault` | Authenticated member | Bulk membership check for model-version IDs. |
| `POST /vault/toggle-version` | Authenticated member | Add or remove one version. This is a state-changing toggle, not a declarative set operation. |
| `GET /enums` | Public | Current model types, file types, base models, active base models, and base-model subtypes. |

## Resource notes

### Models and versions

- A model is the parent resource; a model version owns the actual files. Keep `modelId`, version `id`, and file `id` distinct.
- `GET /models` embeds `modelVersions[]`; avoid redundant version calls when the search response already contains the needed version and file fields.
- The standalone version response has only a small parent `model` object and reduced version stats. Fetch the model when creator or full model stats are needed.
- Anonymous callers see published versions and public files only.
- Moderated parents can expose `mode: Archived` or `TakenDown`. Archived responses drop files/download URLs; taken-down responses also drop previews. Healthy models omit `mode`.
- `files[].hashes` can contain AutoV1, AutoV2, AutoV3, SHA256, CRC32, and BLAKE3. Preserve the hash type with the value.
- `downloadUrl` identifies a download route but does not imply the user authorized a download. Gated files require authentication. Some public files allow anonymous downloads. See the [CLI guide](cli-and-mcp.md).

### Images

- `meta` is uploader/tool supplied and free-form. Preserve unknown keys and original types.
- `meta.civitaiResources` maps referenced resources to model-version IDs; top-level `modelVersionIds` is a deduplicated list.
- `hash` is a BlurHash, not a file cryptographic hash.
- Very broad `modelId` image queries can exceed an edge timeout. Prefer a narrower post/version query or cursor traversal.

### Articles and collections

- These public discovery endpoints always evaluate anonymously; a token does not reveal private records.
- Respect conservative rate limiting and `Retry-After` when returned.
- Tags on articles are tag IDs; model search uses a tag name.

### Permissions and vault

- `permissions/check` currently supports `entityType=ModelVersion` and `permission=Generate`.
- Empty `entityIds` can return an empty array instead of an object; handle both shapes.
- Vault records are snapshots that can survive deletion of the source model. Do not treat current model lookup failure as proof the vault record is invalid.
- Vault `status` may be `Pending`, `Stored`, or `Failed`; files and cover data are complete only after storage.

## AIR identifiers

Canonical form:

```text
urn:air:{ecosystem}:{type}:{source}:{id}[@{version}][+{fileId}][.{format}]
```

- Prefer the API's `air` field over hand construction.
- For Civitai resources, `id` is the model ID, `@version` is the model-version ID, and `+fileId` optionally pins a file.
- Diffusion-model or UNet primary files can produce AIR types `diffusionmodel` or `unet` even though the parent model type is `Checkpoint`.
- Use the full `urn:air:` form in downstream API requests.
- OCI image AIRs use `urn:air:oci:image:{registry}:{repo}@{tag-or-digest}` and belong to worker/orchestration resource handling, not normal Site API model discovery.

## Identity and integrity

- Never guess model or version IDs from filenames, names, trigger words, or visual similarity.
- Resolve a local model by a full cryptographic hash when possible. Compute locally; do not upload the model file.
- Treat unmatched bulk hashes as explicit misses because the API silently omits them.
- Compare SHA256 values case-insensitively; preserve the API's original value in evidence.
- Before downloading, identify the exact version/file, expected filename, byte/KB size, SHA256, destination, and whether the file is primary.
