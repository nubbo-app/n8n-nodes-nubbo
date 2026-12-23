# n8n-nodes-nubbo

One workspace for all your S3 storage. Automate it from n8n.

n8n community nodes for [Nubbo](https://nubbo.app). Work with the files, folders, share links, file requests, galleries, embeds, labels, projects, automation rules, team, statistics and Nubbo AI of your Nubbo workspace, and start workflows when something changes.

The package has two nodes:

- **Nubbo**: actions on everything the Nubbo API covers. It can also be used as a tool by AI agents.
- **Nubbo Trigger**: starts a workflow on a new file, a new file request upload or a new activity event.

Files travel straight between n8n and your storage provider through presigned URLs. Nubbo never receives their content.

## Installation

In a self-hosted n8n, open **Settings › Community nodes**, choose **Install** and enter `n8n-nodes-nubbo`. See the [n8n guide to community nodes](https://docs.n8n.io/integrations/community-nodes/installation/) for other ways to install.

## Credentials

The nodes use a **Nubbo API** credential:

1. In Nubbo, create an API key in **Settings › API** (Pro) or **Team › API** (owners and admins of a team). The key is shown once, when you create it.
2. In n8n, create a **Nubbo API** credential and paste the key.
3. Save. n8n tests the key with `GET /v1/me`.

A key belongs to one space, reaches the whole space or chosen buckets and projects, and reads only or reads and writes. Create the key with the reach and access your workflow needs. The API comes with the Pro and Teams plans.

## Nubbo node

| Resource | Operations |
| --- | --- |
| Account | Get (space, plan, key and quota of the key) |
| Activity | Get many |
| Automation rule | Create, delete, get, get many, pause, resume, update |
| Bucket | Get many |
| Embed | Create, delete, get, get many, update |
| File | Add label, add to favorites, compress (ZIP), copy, download, get, get download link, get many (list a folder), hide, move, remove from favorites, remove label, rename, search, show, trash, upload |
| File request | Create, delete, get, get many, get uploads, update |
| Folder | Create |
| Gallery | Create, delete, get, get many, update |
| Label | Create, delete, get groups, get many, merge, update |
| Nubbo AI | Ask folder, get credits, get document, process file, write document |
| Operation | Cancel, get, wait until done (any action that runs in the background) |
| Project | Add items, create, delete, get, get many, remove items, update (also archives and brings back) |
| Share link | Create, delete, get, get many, update |
| Statistic | Get activity, get AI and automations, get file request, get gallery, get member projects, get members, get overview, get project members, get share link, get sharing, get storage |
| Team access | Get many, remove, set |
| Team invitation | Check emails, create, get many, resend, revoke |
| Team member | Get access, get many, get removal impact, remove, update role |
| Trash | Delete, empty, get many, restore |

Notes:

- **Upload** sends the binary data of the input item to the storage provider. Files above 5 GB are uploaded in parts; turn on **Multipart** to upload in parts from 5 MiB. Missing parent folders are created.
- **Download** returns the file as binary data, read straight from the storage provider.
- **Move** finishes small moves of files in the call. Folder moves, moves to another bucket and moves of large selections or very large files run in the background. **Rename** of a folder that Nubbo runs in the background returns the folder when it finishes within 15 seconds and otherwise continues in the background too. **Rename** of a file over 5 GB also continues in the background. Both then return the operation instead of the result, for example `{ "operationId": "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a70", "status": "queued" }` (the answer says `queued`; **Operation › Get** reports `queued`, `running`, `done` or `failed`). The operation finishes on its own; to wait for it, pass `operationId` to **Operation › Wait Until Done**, or to **Operation › Get** after a **Wait** node, until `status` is `done` or `failed`. Then check `failedCount` and `failedCodes` (and `error.code` when it is `failed`): a folder can still fail, for example with `FILES_MOVE_INTERRUPTED`; sending the same move or rename again finishes it. `failedCount` and `failedCodes` also include files that stayed in the old place because the new one already had a file with that name. When everything reached its new place but some originals are still in the old one, the call succeeds with the usual output plus `sourcesLeft: true`. Nubbo deletes those originals later if it can confirm the copy; otherwise they stay there as their own files.
- **Copy**, **Compress** and **Nubbo AI › Write Document** also run in the background and return `operationId` and `status`. When a **Compress** is done, `result.fileId` of **Operation › Get** is the ZIP. When a document is done, pass its `documentId` to **Nubbo AI › Get Document**. **Copy** with **If the Name Is Taken** set to skip returns the result at once when every item is skipped.
- **Trash › Delete** and **Trash › Empty** delete for good, from Nubbo and from the bucket. This cannot be undone. Big folders deleted from the trash come back in `queued`, each with its `operationId`; a big trash is emptied in the background and returns `operationId`. In a team, the key must be created by an owner or admin.
- **Operation › Wait Until Done** checks the operation every 5 seconds for up to 10 minutes; you can change both. Each check counts as one API request. It returns the operation with `stillRunning`: `false` when it ended, `true` when the wait ran out first. An operation that failed is a result, not a node error, so check `status`.
- **Operation › Cancel** stops an operation that is queued or running. What was already done stays done. A cancelled operation ends as `failed`, with `cancelled` set to `true`.
- **Add to Favorites** and **Remove From Favorites** change the favorites of the person who created the key.
- Team resources are for Teams only and need a key for the whole team whose creator is an owner or admin. **Team Member › Get Many** needs only a key for the whole team.
- **Nubbo AI** needs Nubbo AI on and allowed for the API key. **Ask Folder**, **Process File** and **Write Document** use AI credits. The first two can take up to two minutes; the node waits up to five. A long file is processed in parts: **Process File** returns how many in `parts`, and `missingParts` lists the numbers of the ones that could not run (empty when the result is complete).
- Statistics are kept for the time your plan includes. Rankings of people are for teams, with a key for the whole team.
- **Update** operations change only the fields you add. Use **Clear Fields** to remove a password, an expiry or a limit.
- Labels and projects belong to the whole space: creating, changing, merging or deleting them needs a read and write key for the whole space.
- Encrypted items appear without name or size, and every action on them is refused. Open them in Nubbo.
- Automation rules that use Nubbo AI can be read, paused and deleted, but are created and changed in Nubbo.

## Nubbo Trigger

| Event | Fires for | Filters |
| --- | --- | --- |
| New file | Files uploaded through Nubbo: the app, the API, file requests and embeds | Bucket, folder |
| New file request upload | Files received through a file request | File request |
| New activity | Events of the activity log | Event types |

The trigger polls Nubbo once a minute or less often, as you set it in the node. It keeps its position in the workflow, so each event is delivered once and in order, also after n8n restarts or the workflow is paused. Activating a workflow does not deliver past events. Changing a filter starts again from that moment.

**Ignore Changes Made with This Credential's API Key** is on by default: Nubbo leaves out the events caused by the key of the credential, so a workflow that uploads into the folder it watches does not start itself again. Those events do not count toward the monthly trigger events.

**Fetch Test Event** in the editor shows the latest matching event and does not move the position of the active workflow.

Polling does not use API requests. Each delivered event counts once against the trigger events of the plan. When the space has used its monthly trigger events, polls fail with `API_QUOTA_EXCEEDED` until the quota resets at the start of the next period; nothing is lost, and the events are delivered once polling works again.

## Limits and retries

- Each key has a limit of calls a minute. When Nubbo answers `429` with `Retry-After` of a minute or less, the node waits and retries, up to three times.
- When Nubbo answers `502`, `503` or `504`, the node retries up to five times, after 2, 4, 8, 16 and 32 seconds or after the `Retry-After` of the answer (a minute or less). Creates and changes are repeated with the same `Idempotency-Key`, so they are made once even when only the answer was lost. Creating a folder, or renaming, copying or compressing items with the conflict option set to rename, is repeated only when the answer did not come from Nubbo itself: after an error from Nubbo, a second run could add another number to the name. The same goes for **Process File**, **Ask Folder** and **Write Document**, which could use AI credits again, and for resending an invitation, which could send the email again. Deleting a share link, file request, gallery, embed, automation rule, label or project, removing a member or an access and revoking an invitation are not repeated, because Nubbo has no key for those calls: check whether it is gone before you run it again.
- When somebody is saving the same file in the Nubbo editor, **Upload** tries to finish every 5 seconds for up to 7 minutes. Each try counts as an API request.
- **File IDs** takes any number of IDs, with a request of up to 12 MB. Nubbo AI documents read up to 1,000 of them.
- When the monthly quota of the space is used, calls fail with `API_QUOTA_EXCEEDED` until the period renews.
- Creates and changes send an `Idempotency-Key` made from the execution, the node and the item, so a retry of the same execution does not create the same thing twice.

## Examples

**File the PDFs a file request receives**

1. **Nubbo Trigger**, event **New file request upload**, with the file request.
2. **Nubbo**, **File › Move**, with **File IDs** `{{ $json.file.id }}`, into a folder by month such as `invoices/{{ $now.toFormat('yyyy-MM') }}/`.

**Back up attachments to a bucket**

1. A trigger that brings files as binary data, for example an email trigger.
2. **Nubbo**, **File › Upload**, with the bucket, the folder and **Input Binary Field** `attachment_0`.

**Send a share link for every new report**

1. **Nubbo Trigger**, event **New file**, with the bucket and the folder `reports/`.
2. **Nubbo**, **Share Link › Create**, with **File or Folder ID** `{{ $json.file.id }}` and an expiry.
3. A message node that sends `{{ $json.url }}`.

## Reference

- [Nubbo API reference](https://api.nubbo.app/v1/docs)
- [OpenAPI document](https://api.nubbo.app/v1/openapi.json)
- [Nubbo](https://nubbo.app)
- [n8n community nodes](https://docs.n8n.io/integrations/community-nodes/)

## License

[MIT](LICENSE)
