# Civitai Assistant

[![Project checks](https://github.com/chriscollins500/civitai-assistant/actions/workflows/checks.yml/badge.svg)](https://github.com/chriscollins500/civitai-assistant/actions/workflows/checks.yml)
[![CodeQL](https://github.com/chriscollins500/civitai-assistant/actions/workflows/codeql.yml/badge.svg)](https://github.com/chriscollins500/civitai-assistant/actions/workflows/codeql.yml)

I like AI and I like automation.

Civitai has an MCP, an API and a CLI. Between the three of them you can get AI to do a whole lot of things on Civitai automagically.

I call it time saving. 😂

I’ve been using versions of this in various custom GPTs for a while. When I had to remake a few of them, I updated the skills I already had, added some new ones and put them all together in a plugin for ChatGPT and Codex. I figured I’d share it.

**[Download Civitai Assistant 1.1.0](https://github.com/chriscollins500/civitai-assistant/releases/download/v1.1.0/civitai-assistant-1.1.0.zip)** · [Setup guide](https://chriscollins500.github.io/civitai-assistant/#setup) · [Report a problem](https://github.com/chriscollins500/civitai-assistant/issues/new/choose)

[Discussions](https://github.com/chriscollins500/civitai-assistant/discussions) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)

![A little robot organizing a gallery of green dragon illustrations](site/assets/02-dragon-gallery.png)

## TL;DR / BLUF

Want to know how someone made an image, whether you’ve already downloaded that model or how much Buzz a generation will cost? Just ask. You can even have it put together a Civitai article with screenshots, a video and a ZIP and leave it as a draft for you to review.

What you can do depends on what you’ve connected. Here’s the first thing I’d ask.

> What can you do with Civitai in this chat? Check what’s connected without making any changes.

The part I like is that I can bring the plugin into the conversation I’m already having. I don’t have to open a separate custom GPT and explain what I’ve been working on all over again.

Using another AI agent? Point it at the [skill folder](plugins/civitai-assistant/skills/civitai-site-api/) and ask if it can adapt the instructions and tools to its own plugin format.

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

Use Node.js 24 or newer and Python 3.10 or newer. See the [release instructions](CONTRIBUTING.md#publish-a-new-stable-version). Run `npm test` for offline checks, `npm run site:build` to build the website and `npm run site:preview` to preview it locally. The [plugin source](plugins/civitai-assistant/) and [local marketplace](.agents/plugins/marketplace.json) are separate from the Pages site.

Independent community project by Chris Collins. No affiliation with or endorsement by Civitai or OpenAI.
