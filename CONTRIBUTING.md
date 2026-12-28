# Working on Civitai Assistant

Use Node.js 24 or newer and Python 3.10 or newer (`python` on Windows, `python3` on Linux). The tests run offline with the standard libraries. Keep local account files, tokens, article plans, upload journals and media outside the plugin directory. Use synthetic examples in tests and issue reports.

1. Run `npm test` from the repository root. This checks plugin discovery metadata, release contents, draft safeguards, media verification and the website.
2. Run `npm run site:build` and `npm run site:preview`. Check the printed URL with a keyboard and a phone-sized viewport. Use `-- --out=dist-second` with both commands for another build.
3. Open a pull request. Explain the user-visible behavior and include verification results. Keep live writes out of CI.

## Release integrity

The portable ZIP contains the directory under `plugins/` and, after 1.1.0, a copy of the root MIT license. The repository marketplace is for local installation. The release inventory in [release.json](release.json) pins each plugin file and the final ZIP. Review changes against the previous package before updating this record.

For 1.1.0 the bit-for-bit build used Windows CPython 3.14.11 with zlib 1.3.1.zlib-ng. Run `python -I -B scripts/package.py` with that runtime. Add `--write` to save a matching archive without overwriting anything. Other compression runtimes may produce different ZIP bytes even when all file hashes match. Never publish a mismatching archive.

Require Linux, Windows, dependency review and both CodeQL checks on a pull request. Check the merged revision and its Pages verification before releasing. Compare the digest GitHub reports with the ZIP digest in the release record.

For private reports see [SECURITY.md](SECURITY.md).

## Publish a new stable version

1. Update the version in the two plugin manifests, package.json and the lockfile. Update the README and website download links and document the changes in CHANGELOG.md. Review the file list in release.json for any additions or removals. Leave its version unchanged for this step.
2. Run `python -I -B scripts/package.py --prepare` once to compute the new inventory and ZIP digest. Inspect the diff and run `npm test`. New versions use uncompressed ZIP entries for repeatable bytes across platforms. Use `python3` on Linux.
3. Merge through a protected pull request. Wait for the main branch checks, CodeQL and Pages verification on the merged commit.
4. In [Release plugin](https://github.com/chriscollins500/civitai-assistant/actions/workflows/release.yml), select main and enter the version without the v. Leave Publish unchecked for verification. For 1.1.0 this checks the original public ZIP and never republishes it.
5. For an approved new release, run again with Publish checked. The workflow rebuilds the archive, verifies provenance, checks the draft digest, publishes and verifies the public download. Published assets are immutable. If interrupted, inspect releases, drafts, tags and the run log before any further action. Resolve an existing draft manually. Correct an already published asset with a new version.

## Repository settings

The social preview source is [.github/social-preview.svg](.github/social-preview.svg). Render at 1280 × 640 pixels for GitHub. Once the maintainer has an active GitHub Sponsors listing, rename `.github/FUNDING.yml.example` to `.github/FUNDING.yml` and enable the sponsorship button in repository settings.
