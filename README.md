# Civitai Assistant

[![Project checks](https://github.com/chriscollins500/civitai-assistant/actions/workflows/checks.yml/badge.svg)](https://github.com/chriscollins500/civitai-assistant/actions/workflows/checks.yml)
[![CodeQL](https://github.com/chriscollins500/civitai-assistant/actions/workflows/codeql.yml/badge.svg)](https://github.com/chriscollins500/civitai-assistant/actions/workflows/codeql.yml)

Ever found a model in your downloads folder and wondered which version you grabbed? Civitai Assistant helps ChatGPT and Codex answer that question, look up how an image was made, and put together a Civitai article with pictures, video and a ZIP.

**[Download Civitai Assistant 1.1.0](https://github.com/chriscollins500/civitai-assistant/releases/download/v1.1.0/civitai-assistant-1.1.0.zip)** · [Setup guide](https://chriscollins500.github.io/civitai-assistant/#setup) · [Report a problem](https://github.com/chriscollins500/civitai-assistant/issues/new/choose)

![A little robot organizing a gallery of green dragon illustrations](site/assets/02-dragon-gallery.png)

## Start with a question

> What can you do with Civitai in this chat? Check what’s connected without making any changes.

A plugin gives the assistant instructions and optional tools in the conversation you already have open. This community plugin includes a skill and local scripts. It doesn’t sign you into Civitai, grant file access or include a hosted server. Your host and connected tools determine what’s available.

| Try asking | What it uses |
| --- | --- |
| “Which version is this file? Keep the file on my computer.” | A local SHA-256 calculation and a public Civitai lookup using the fingerprint |
| “What prompt and settings did the creator share?” | Available Civitai image metadata |
| “Show me the file size and checksum before downloading.” | The official CLI or public file details |
| “Plan a guide with these screenshots, a video and a sample ZIP. Keep it local.” | The optional article companion in offline mode |

## Add the plugin

**ChatGPT** · If your workspace supports ZIP imports, open **Plugins**, choose **Add ZIP file**, select the release ZIP and review the contents. In a chat, use **@** to select Civitai Assistant. Availability depends on your account and workspace. [ChatGPT plugin guide](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)

**Codex** · With Git and a Codex CLI that supports plugin marketplaces, run the following commands. Keep the checkout in place and start a new session.

```sh
git clone https://github.com/chriscollins500/civitai-assistant.git
cd civitai-assistant
codex plugin marketplace add .
codex plugin add civitai-assistant@civitai-local
```

For manual setup, see the [portable installation instructions](plugins/civitai-assistant/README.md). GitHub’s automatic source archives contain the entire repository. Use the named release ZIP for plugin imports.

## Connect only what you need

- [Public API](https://developer.civitai.com/site/reference.md) for catalog lookups. Start anonymously.
- [Platform MCP](https://mcp.civitai.com/llms.txt) for supported account actions. Connect it through your host’s secure settings.
- [Official CLI](https://github.com/civitai/cli) for local queries and file transfers.
- [Article companion](plugins/civitai-assistant/skills/civitai-site-api/references/articles.md) for new multimedia drafts. Requires local Node.js, ffprobe and a configured Civitai token for remote actions. It uses internal site endpoints that can change. Creation uploads files and saves a new unpublished draft. It cannot edit or publish one.

Review files, visibility and Buzz costs before authorizing changes. Keep host permissions enabled. Never paste credentials into chat or include private files in an issue. Model searches can include mature results. Ask for safe-only results if preferred.

## Development

Use Node.js 24 or newer. Run `npm test` for offline checks, `npm run site:build` to build the website and `npm run site:preview` to preview it locally. The [plugin source](plugins/civitai-assistant/) and [local marketplace](.agents/plugins/marketplace.json) are separate from the Pages site.

Independent community project by Chris Collins. No affiliation with or endorsement by Civitai or OpenAI.
