# Official source baseline

## Provenance

This skill was built from a complete official Civitai developer-site snapshot downloaded on 2026-07-28 from `https://developer.civitai.com/llms.txt` and the linked `/site*.md` pages.

- 28 pages were fetched from `developer.civitai.com`.
- Every request returned HTTP 200 and `text/plain; charset=utf-8`.
- TLS used the Windows/system-default certificate trust path.
- The recovered copy was reconstructed from the preserved Codex task log on 2026-08-04.
- All 28 reconstructed UTF-8 files exactly match the original manifest byte counts.
- A fresh `llms.txt` crawl on 2026-08-04 returned the same 28 pages; every page SHA256 matched the recovered 2026-07-28 capture.
- GitHub copies are not the freshness authority for this skill.

## Page inventory

Guide:

- `/site.md`
- `/site/guide.md`
- `/site/guide/getting-started.md`
- `/site/guide/authentication.md`
- `/site/guide/pagination.md`
- `/site/guide/errors.md`
- `/site/guide/air.md`
- `/site/guide/cli.md`

REST reference:

- `/site/reference.md`
- `/site/reference/enums.md`
- `/site/reference/models.md`
- `/site/reference/model-versions.md`
- `/site/reference/images.md`
- `/site/reference/articles.md`
- `/site/reference/collections.md`
- `/site/reference/creators.md`
- `/site/reference/tags.md`
- `/site/reference/users.md`
- `/site/reference/permissions.md`
- `/site/reference/vault.md`

OAuth:

- `/site/oauth.md`
- `/site/oauth/quickstart.md`
- `/site/oauth/register-app.md`
- `/site/oauth/scopes.md`
- `/site/oauth/endpoints.md`
- `/site/oauth/buzz-limits.md`

Platform MCP:

- `/site/mcp.md`
- `/site/mcp/tools.md`

## Refresh procedure

1. Run `scripts/Update-CivitaiSiteDocs.ps1 -Destination <workspace-scratch-path>`.
2. Confirm the manifest source is the official `developer.civitai.com/llms.txt` and TLS trust is `Windows system certificate store`.
3. Compare page inventory, SHA256, headings, endpoint paths, auth classes, limits, response shapes, and warnings.
4. Review changes for contradictions before updating references. Do not mechanically replace safety guidance.
5. Update this baseline date and provenance only after a complete successful refresh.
6. Validate and forward-test the skill, bump the plugin version, replace the cachebuster, and reinstall only with activation approval.

If refresh cannot run, continue from this baseline but label it as dated.
