# Civitai Assistant

Community plugin for Codex · 1.1.0

Ask “Which Civitai model is this file from?” The assistant can calculate a fingerprint locally and look it up on Civitai. Only the fingerprint needs to leave your computer. A match can identify the exact model, version and file. If there is no match, the assistant should say so.

## Try it

- “Show me the filename, size and checksum for this version. Preview only.”
- “Which models by this creator match my search?”
- “Draft a reply to this comment here. Don’t post anything.”

The skill guides the assistant. It does not enforce permissions by itself. Keep host approvals enabled, limit account permissions and review the destination, visibility and cost before approving changes. Model search includes mature results by default. Ask for safe-only results to narrow it.

## Use the plugin

Extract the ZIP. In a host that imports Agent Plugins 1.0, select the folder containing `plugin.json`. The Codex compatibility manifest is in `.codex-plugin/`. To use just the skill in a compatible host, copy the entire `skills/civitai-site-api/` directory to its skills folder, including references and scripts.

For a local Codex marketplace, create a new folder called `civitai-local`. Inside it, put this extracted folder at `plugins/civitai-assistant/` and save the following as `.agents/plugins/marketplace.json`. Keep the marketplace directory in place.

```json
{
  "name": "civitai-local",
  "plugins": [
    {
      "name": "civitai-assistant",
      "source": {
        "source": "local",
        "path": "./plugins/civitai-assistant"
      },
      "policy": {
        "installation": "AVAILABLE",
        "authentication": "ON_INSTALL"
      },
      "category": "Productivity"
    }
  ]
}
```

Run these commands from inside `civitai-local` and start a fresh session.

```sh
codex plugin marketplace add .
codex plugin add civitai-assistant@civitai-local
```

## Choose what to connect

The package includes the skill, guides and optional request helpers. It contains no account, credential, CLI binary or hosted server. Configure only the parts you want. Existing connections remain under your control.

| Goal | Setup |
| --- | --- |
| Public lookups | Use an available HTTPS client with the [Site API](https://developer.civitai.com/site/reference.md). Start anonymously. |
| Account actions | Connect the [official Platform MCP](https://mcp.civitai.com/llms.txt) at `https://mcp.civitai.com/mcp` using your host’s secure authentication settings. Check the connected identity before changes. |
| Preview or transfer files | Use the [official CLI](https://github.com/civitai/cli) on PATH or supply its trusted path. Check its own login separately. |

Never paste keys into chat or package them with the plugin. Read the [authentication guide](skills/civitai-site-api/references/authentication-and-oauth.md) for account setup.

## Multimedia articles

Ask “Plan a new Civitai article with these two screenshots and a short video. Keep everything local.” In a host with local script access, the companion can also upload approved files and create an unpublished article after you authorize it. It checks the saved article against the original plan. Existing articles stay separate.

See the [article guide](skills/civitai-site-api/references/articles.md) for the JSON format, optional ZIP, local Node and ffprobe requirements, secure account setup and recovery. It uses internal site endpoints that can change. Hosts without local execution can prepare the content and guide you through the editor.

## Optional helper

Use a current Node.js release with `--use-system-ca` support. PowerShell 7 is optional. From the plugin folder, save `{"path":"models/4201","maxRetries":0}` in a local file called `lookup.json`. The following command performs one anonymous lookup.

```sh
node --use-system-ca skills/civitai-site-api/scripts/civitai-site-api.mjs --request-file lookup.json
```

Keep request files outside shared packages. For the PowerShell wrapper and bulk lookups see [requests](skills/civitai-site-api/references/requests.md). Check current site documentation before relying on a dated reference or a tool that may have changed.

This independent community package is available for evaluation. Civitai has not endorsed it.
