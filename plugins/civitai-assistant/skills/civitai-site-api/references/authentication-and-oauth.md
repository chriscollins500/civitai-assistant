# Authentication and OAuth

Use personal tokens for the user's own automation and OAuth for applications used by other people.

## Contents

- [Personal API tokens](#personal-api-tokens)
- [OAuth flow](#oauth-flow)
- [OAuth endpoints](#oauth-endpoints)
- [Scopes](#scopes)
- [Buzz limits](#buzz-limits)
- [Operational safeguards](#operational-safeguards)

## Personal API tokens

- Prefer `Authorization: Bearer <token>`.
- Avoid `?token=`. It can leak through URLs, histories, logs, analytics, proxies, and caches.
- Use anonymous calls for public data. Add a token only for documented authenticated behavior.
- Never embed a personal token in distributed browser, desktop, or mobile code.
- Keep tokens out of chat. Use the current process environment or a user-approved local secret store.
- Treat tokens as account-scoped bearer credentials. Delete and replace a suspected leaked key from Civitai account settings.

The bundled PowerShell helper reads `CIVITAI_TOKEN`, then `CIVITAI_API_KEY`, from the current process only. It never appends the token to a URL.

## OAuth flow

Civitai supports Authorization Code with mandatory PKCE S256 and refresh tokens.

1. Register the exact redirect URIs. HTTPS is required except for localhost development.
2. Generate a 43-128 character verifier, its base64url SHA256 challenge, and a random state value.
3. Store verifier and state server-side, bound to the initiating session.
4. Navigate the user to `https://auth.civitai.com/api/auth/oauth/authorize`.
5. Validate the returned state before exchanging the single-use code.
6. Exchange the code at `/token` with the verifier, client ID, exact redirect URI, and confidential-client secret when applicable.
7. Store tokens server-side. Access tokens last one hour; refresh tokens last 30 days.
8. Persist the newly rotated refresh token before discarding the old one.
9. Revoke or discard tokens on sign-out, and treat `invalid_grant` after user revocation as an expected reauthorization path.

Call `auth.civitai.com` directly. The legacy `civitai.com/api/auth/oauth/*` routes issue a cross-origin `308`; clients commonly strip the bearer header on the `/userinfo` redirect.

## OAuth endpoints

| Endpoint | Purpose | Important constraints |
|---|---|---|
| `GET/POST /api/auth/oauth/authorize` | Sign-in and consent | `response_type=code`; exact redirect URI; state required; PKCE method must be S256; 10 requests/minute/user. |
| `POST /api/auth/oauth/token` | Code exchange, refresh, or client credentials | Form encoded; code is single-use/10 minutes; refresh rotates; client credentials is confidential-client only; 20 requests/minute/client ID. |
| `POST /api/auth/oauth/revoke` | Revoke access or refresh token | Requires a user session or confidential client credentials; always returns `200 {}`; public clients without a session discard locally. |
| `GET /api/auth/oauth/userinfo` | OIDC identity claims | Bearer access token; `UserRead`; use the auth host directly. |

PKCE is mandatory for both public and confidential clients. A client secret does not replace it.

## Scopes

Scopes are a decimal bitmask. OR only the bits the action needs and treat the `scope` returned by `/token` as authoritative because registration defines a ceiling.

| Scope | Value | Capability |
|---|---:|---|
| `UserRead` | 1 | Profile, settings, and email; always granted. |
| `ModelsRead` / `Write` / `Delete` | 4 / 8 / 16 | Model access and management. |
| `MediaRead` / `Write` / `Delete` | 32 / 64 / 128 | Images, video, posts, and uploads. |
| `ArticlesRead` / `Write` / `Delete` | 256 / 512 / 1024 | Article access and management. |
| `BountiesRead` / `Write` / `Delete` | 2048 / 4096 / 8192 | Bounty access and management; write can spend Buzz. |
| `AIServicesRead` / `Write` | 16384 / 32768 | Generation/training history and AI-service spend. |
| `BuzzRead` | 65536 | Buzz balance/history. |
| `CollectionsRead` / `Write` | 131072 / 262144 | Collection access and management. |
| `SocialWrite` | 524288 | Follow, react, comment, and review. |
| `SocialTip` | 1048576 | Reserved; currently ineffective for API/OAuth callers. |
| `NotificationsRead` / `Write` | 2097152 / 4194304 | Notification access and settings. |
| `VaultRead` / `Write` | 8388608 / 16777216 | Vault access and management. |
| `Full` | 33554431 | Every defined bit; avoid unless genuinely required. |

The 2026-07-28 quickstart text contains a numerical inconsistency: it describes `UserRead | AIServicesRead | AIServicesWrite | BuzzRead` as `114689`, but one sample authorize URL uses `98305`, which omits `AIServicesRead`. Compute the bitmask from the intended bits and verify the returned scope instead of copying that URL value.

An API boundary can return `403 insufficient_scope`. Reauthorize with the smallest additional scope; do not silently escalate to Full.

`AIServicesWrite` authorizes submitting generation/training/scan work; it does not by itself authorize publishing or uploading the resulting media to Civitai. Add `MediaWrite` only when the app also performs that distinct platform action.

## Buzz limits

- `AIServicesWrite` permits AI-service spend against the consenting user's balance and is subject to a user-controlled per-app budget.
- `BountiesWrite` can spend Buzz but is not covered by the AI-services per-app cap.
- The orchestrator can report the same broad insufficient-funds error for an empty balance and a per-app cap. Do not depend on exact message text.
- Use orchestration `whatif=true` for cost preview, not as proof a spend will be accepted.
- Do not retry insufficient-funds responses. Let the user change balance, budget, or consent.
- Do not persist assumptions about a user's cap; it can change outside the app.

## Operational safeguards

- Prefer confidential clients when a trusted backend can protect the secret; use public clients only when the runtime cannot keep one.
- Never ship access tokens, refresh tokens, client secrets, or PKCE verifiers to browser-visible storage when a backend is available.
- Rotate a confidential client secret only after the new secret is deployed; rotation immediately invalidates the old secret but not existing access/refresh tokens.
- Deleting an OAuth app invalidates its tokens and consents.
- Treat revoke's `200 {}` as protocol behavior, not proof that the token existed or belonged to the caller.
- Do not request Delete or Buzz-spending scopes unless the product genuinely needs them.
