# Making Site API requests

## Select the correct surface

- Choose each operation using the [interface guide](cli-and-mcp.md). Use `https://civitai.com/api/v1/` for documented Site endpoints. Verify the current contract for additions beyond the bundled snapshot.
- Use OAuth at `https://auth.civitai.com/api/auth/oauth/` when building an app for other users. Use a personal API key only for the user's own scripts and automation.
- Do not use the Site API to submit image, video, audio, or training jobs. That belongs to Civitai's separate Orchestration API.
- Use a separate local metadata tool instead when the main task is inspecting or rewriting local artifact metadata rather than querying Civitai.

## Establish freshness

Treat bundled endpoint details as a 2026-07-28 official capture verified unchanged by a complete live refresh on 2026-08-04, not as a permanent contract.

1. Prefer the official developer site and its `llms.txt`; do not substitute a stale GitHub copy.
2. When current behavior matters, run `scripts/Update-CivitaiSiteDocs.ps1` into a workspace scratch directory and compare the relevant official Markdown pages with the bundled reference.
3. Fetch `GET /enums` live instead of hardcoding model types or base-model families.
4. For MCP, trust the connected server's live `tools/list` schema over the bundled catalog.
5. If live refresh is blocked, state the baseline date and do not claim the details are current.

The PowerShell launchers run their bundled Node clients with `node --use-system-ca`, which uses the operating system certificate store. Do not disable certificate validation, add an insecure callback, or replace system trust with a bundled CA file.

## Query safely

1. Inspect the project for an existing client, fixtures, cached responses, or retry policy before adding another implementation.
2. Choose the narrowest endpoint and request only the fields or page size needed.
3. Make model discovery mature-inclusive: set `nsfw=true` on every `GET /models` list or search request. The bundled helper injects it when absent. Respect an explicit `nsfw=false` only when the current request asks for SFW-only results. Treat `true` as inclusive, not as "only NSFW." Mature content is not a reason to omit an otherwise relevant name, description, metadata field, or preview. For other discovery endpoints, use their most inclusive documented content setting rather than assuming they accept the models endpoint's Boolean parameter.
4. Start anonymously for public reads. Add `-UseToken` only for a documented authenticated or mixed behavior.
5. Keep credentials out of prompts, command arguments, source files, URLs, logs, and screenshots. The helper reads `CIVITAI_TOKEN`, then `CIVITAI_API_KEY`, from the current process environment.
6. Encode every query value. Treat cursors as opaque and pass them back unchanged.
7. Use cursor pagination for full-text model searches and deep traversal. Never combine `query` with `page`; never drive a loop from reported totals when `nextCursor` or `nextPage` is available.
8. Follow the [retry policy](site-api-contract.md#retry-policy). Only safe reads may retry. Stop on a deferred read or uncertain write.
9. Preserve the raw response or a redacted fixture when exact contract evidence matters. Treat unknown image `meta` keys as opaque.
10. For a strategy, example, or download-plan request, fetch at most one sample page and do not start the full traversal. Before a complete catalog crawl, estimate the page count from a sample, name the output/checkpoint path, and bound the run.

## Use the request helper

Resolve `scripts/Invoke-CivitaiSiteApi.ps1` from the parent skill directory.

```powershell
# Public model lookup
& $api -Path 'models/827184'

# Live enum discovery
& $api -Path 'enums'

# Search with encoded query parameters
& $api -Path 'models' -Query @{ limit = 20; types = 'LORA'; baseModels = 'Illustrious' }

# Identify a local file without uploading it
$sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $modelPath).Hash
$version = & $api -Path "model-versions/by-hash/$sha256"
$version | Select-Object id, modelId, name, air, status
$version.files | Where-Object { $_.hashes.SHA256 -eq $sha256 } |
    Select-Object id, name, type, primary, sizeKB, hashes

# Read-only bulk SHA256 lookup
& $api -Method POST -Path 'model-versions/by-hash/ids' -Body @($sha256)
```

Project the response immediately when only identity evidence is needed; version objects can contain large preview-image collections.

For cursor traversal, keep a visible page cap unless the user explicitly requested the complete catalog. Update the query with `response.metadata.nextCursor` and stop when it is absent. A request to explain the strategy is not authorization to execute the crawl.

## Respect side-effect boundaries

- Treat ordinary `GET` calls and both bulk hash `POST` endpoints as read-only.
- Do not call `POST /vault/toggle-version` without explicit authorization. A second call reverses the first. If the outcome is unknown, stop. Use an authorized membership check before deciding whether any further action is needed.
- Do not download model files, install the CLI, use Buzz, generate content, publish, comment, react, message, moderate, or perform any other MCP write without explicit authorization for that action.
- Before a download, resolve the exact model version and file, show the destination and expected SHA256, and prefer a CLI `--dry-run`. Verify the completed file.
- Never assume permission from the presence of a token. Separate authentication from authorization and from user intent.

## Report evidence

Lead with the requested result, then include:

- the exact endpoint and non-secret parameters;
- whether the request was anonymous or authenticated;
- the retrieval timestamp and baseline/live status;
- exact IDs, hashes, AIR strings, and file/version distinctions;
- pagination or region/content-filter limitations;
- any ambiguity, missing fields, moderation state, or unpublished/private indistinguishability.

For a complete creator inventory, reconcile the category counts with the returned item count. Include every non-workflow category or label the displayed table as partial.

Do not expose bearer tokens or token-bearing URLs in the report.
