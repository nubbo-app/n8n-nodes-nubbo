# Changelog

## 0.3.0

- **Move**, **Rename** and **Operation › Get** say that a move or a folder rename that continues in the background returns `operationId` and `status` instead of the result. The README shows an example and how to follow it with **Operation › Get**. The output itself is unchanged.
- The README explains `sourcesLeft`, which **Move** and **Rename** already return when some originals are still in the old place.
- Temporary `502`, `503` and `504` answers are retried up to five times, with growing waits or after the wait Nubbo asks for. Repeated writes carry an idempotency key, so a change whose answer was lost is not made twice. Deleting a link, file request, gallery, embed, rule or label is not retried.
- New file actions: **Copy**, **Compress**, **Add to Favorites**, **Remove From Favorites**, **Hide** and **Show**. New trash actions: **Delete** and **Empty**, which cannot be undone. **Operation › Cancel** stops a background operation.
- **Operation › Wait Until Done** checks a background operation until it ends, up to a maximum wait you set.
- **Project** can create, update, archive and delete projects.
- New resources: **Nubbo AI**, **Statistic**, **Team Access**, **Team Invitation** and **Team Member**.
- **File › Get Many** and **File › Search** filter by favorites and by hidden items, **Activity › Get Many** by file request and folder, and automation rules take a name pattern.
- **Upload** waits up to 7 minutes when somebody is saving the same file in the Nubbo editor, instead of failing and discarding the uploaded parts.
- **Upload** with **Replace** sends the file that was there to the trash. **Move**, **Copy** and **Rename** can replace too.
- **File IDs** no longer stops at 1,000 IDs.
- **New Activity** and **Activity › Get Many** have new event types for copies and for what guests do in a shared folder.

## 0.2.7

- In the Nubbo Trigger node, **Folder Path** and **Event Types** are now under **Options**. Saved workflows keep the values they had: the node says so and uses them until you set the option.

## 0.2.6

- The saved search events and «Rule Paused Creator Removed» are back in the event types of **New Activity** and **Activity › Get Many**, marked «(Deprecated)», so workflows saved with them stay valid. Nubbo accepts them and they match nothing.
- **Ignore Changes Made by This Key** is now **Ignore Changes Made with This Credential's API Key**. Saved workflows keep their value.

## 0.2.5

- **Ignore Changes Made by This Key** is applied by Nubbo (`excludeOwnKey`) instead of in the node. Skipped events do not count toward the monthly trigger events. The node no longer calls `/v1/me` while polling.
- The event types of **New Activity** match the events Nubbo can send: the share approval events (requested, approved, rejected, expired, cancelled) are added. The saved search events and «Rule Paused Creator Removed», which never fire, are removed.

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
