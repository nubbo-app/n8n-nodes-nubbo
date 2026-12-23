# n8n-nodes-nubbo — Claude guide

> This repo is public. Commits, PRs, README and code carry no internal paths, issue or decision references, personal names or AI attribution.

n8n community nodes «Nubbo» and «Nubbo Trigger», published to npm as `n8n-nodes-nubbo`, built on the public Nubbo API (`https://api.nubbo.app/v1/docs`).

## Git

- Commits are authored and committed by «Nubbo <info@nubbo.app>». Conventional Commits, English.
- Nothing is published from a laptop. npm releases go through the manual workflow `Publish` on `main`, with npm trusted publishing (OIDC, no token) and provenance.

## Package

- Scaffolded with `@n8n/node-cli`: `npm run lint`, `npm run build`, `npm run dev` (local n8n with the node linked). Lint must stay clean: it runs the same rules as `npx @n8n/scan-community-package`, which n8n uses for verification.
- No runtime `dependencies`; only `n8n-workflow` as a peer. Imports are limited to `n8n-workflow` and `crypto`; no Node globals such as `setTimeout` or `process` (use `sleep` from `n8n-workflow`).
- English only, sentence-case actions, options sorted by name.
- Layout: `nodes/Nubbo/Nubbo.node.ts` (resource and operation router), `NubboTrigger.node.ts` (polling), `GenericFunctions.ts` (authenticated requests, `Retry-After`, errors, pagination, idempotency keys), `Transfer.ts` (uploads and downloads), `descriptions/` (node properties), `ActivityTypes.ts` (the public activity types of the API; update it when the API adds or removes one).
- Every Nubbo call goes through `nubboRawRequest`/`nubboApiRequest` with the credential. Presigned URLs are called with the plain `httpRequest` helper, never with the credential, so the API key never reaches a storage provider.
- POST and PATCH calls that create or change something send an `Idempotency-Key` from the execution, node, run and item. The upload start sends none (it creates nothing visible and a replay after an abort would return a dead upload); `complete` carries one bound to the upload id.
- The trigger keeps `cursor` and a filter fingerprint in the node's static data, seeds without emitting on the first poll and after a filter change, sends `X-Nubbo-Flow: <workflow id>:<node id>` on every poll (`:test` added for manual tests, which never touch the stored cursor), sends `excludeOwnKey=true` while «Ignore Changes Made by This Key» is on (the API drops those events before counting; the option stays out of the filter fingerprint, so turning it on or off never re-seeds), returns nothing on `API_TRIGGER_TOO_FREQUENT` and re-seeds on `API_CURSOR_INVALID`. «Ignore Changes Made by This Key» sends `excludeOwnKey=true`, so the API leaves the key's own events out before counting; it stays out of the filter fingerprint (the API keeps it out of the cursor too), so turning it on or off never re-seeds.
- The trigger's optional filters live in «Options». The top-level `prefix` and `types` stay as hidden fields: n8n drops the saved value of a field that is no longer declared, and nodes saved before 0.2.7 keep their filter there. A value in «Options» wins, also when empty.
- When the API adds or changes a route, update the description, the router and the README table in the same PR.
- The credential connects to production (`https://api.nubbo.app`) only; do not add other environments to `credentials/NubboApi.credentials.ts`.
- Release: bump `version` in `package.json` and `CHANGELOG.md`, merge to `main`, then run the publish workflow with the version as input.

