# Working on Civitai Assistant

Use Node.js 24 or newer. The tests run offline with the standard library. Keep local account files, tokens, article plans, upload journals and media outside the plugin directory. Use synthetic examples in tests and issue reports.

1. Run `npm test` from the repository root. This checks plugin discovery metadata, release contents, draft safeguards, media verification and the website.
2. Run `npm run site:build` and `npm run site:preview`. Check the printed URL with a keyboard and a phone-sized viewport. Use `-- --out=dist-second` with both commands for another build.
3. Open a pull request. Explain the user-visible behavior and include verification results. Keep live writes out of CI.

## Release integrity

The portable ZIP contains only the directory under `plugins/`. The repository marketplace is for local installation. The release inventory in [release.json](release.json) pins each plugin file and the final ZIP. Review changes against the previous package before updating this record.

For 1.1.0 the bit-for-bit build used Windows CPython 3.14.11 with zlib 1.3.1.zlib-ng. Run `python -I -B scripts/package.py` with that runtime. Add `--write` to save a matching archive without overwriting anything. Other compression runtimes may produce different ZIP bytes even when all file hashes match. Never publish a mismatching archive.

Require Linux, Windows, dependency review and both CodeQL checks on a pull request. Check the merged revision and its Pages verification before releasing. Compare the digest GitHub reports with the ZIP digest in the release record.

For private reports see [SECURITY.md](SECURITY.md).
