# Changelog

## 0.2.5

- **Ignore Changes Made by This Key** is applied by Nubbo (`excludeOwnKey`) instead of in the node, so the skipped events no longer count against the trigger events of the plan and the node no longer calls `/v1/me` while polling. Workflows keep their position when they update.
- The event types of **New Activity** match the events Nubbo can send: the share approval events (requested, approved, rejected, expired, cancelled) are added, and the saved search events and «Rule Paused Creator Removed», which never fire, are removed.

## 0.2.4

- Errors for the plan or the team state (`API_PLAN_REQUIRED`, `WORKSPACE_DRAFT_INACTIVE`, `WORKSPACE_READ_ONLY`) show the Nubbo page where the plan is upgraded or paid in their description, unless their message already names it.
- The credential test's 403 text points to the error of a node run, which says why the key cannot use the API and where to fix it.

## 0.2.3

- Moved to its own repository, https://github.com/nubbo-app/n8n-nodes-nubbo; no code changes.

## 0.2.2

- The Nubbo Trigger node carries the same description as the Nubbo node. n8n merges both into one entry in the nodes panel and shows the trigger's description there, so the entry now reads «One workspace for all your S3 storage. Automate it from n8n.» instead of the trigger text.

## 0.2.1

- Published from GitHub Actions with npm trusted publishing; no code changes.

## 0.2.0

- First release on npm.
- The Nubbo API credential connects to production (`api.nubbo.app`) only; the development environment option is removed.
- New package and node description: «One workspace for all your S3 storage. Automate it from n8n.»

## 0.1.0

- The Nubbo node, the Nubbo Trigger node and the Nubbo API credential. Not published to npm.
