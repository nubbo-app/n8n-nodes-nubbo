# n8n workflow templates

Three ready-to-import workflows built on the Nubbo nodes. Import a JSON file in n8n with **Workflows › Import from File**, then follow the sticky notes in the workflow. Each template has an image of the workflow next to its JSON, with the same name.

Every template needs:

- Nubbo on the Pro or Teams plan.
- A self-hosted n8n with the community node `n8n-nodes-nubbo` (tested with 0.2.3 on n8n 2.48). Install it from **Settings › Community nodes**; see the [n8n guide to community nodes](https://docs.n8n.io/integrations/community-nodes/installation/).
- A Nubbo API key, created in **Settings › API** (Pro) or **Team › API** (Teams), saved in n8n as a **Nubbo API** credential.

## Back up a folder to another bucket every night

File: `back-up-a-folder-to-another-bucket.json`

Keeping every file with a single provider is a risk you only notice when something goes wrong. This workflow keeps a second copy of an important folder in another bucket, with another provider if you like, and brings it up to date every night with what changed that day.

Setup notes:

- Needs Nubbo on the Pro or Teams plan, and a key that reads the source bucket and writes to the backup bucket.
- In **Settings**, set the source bucket ID, the source folder, the backup folder and how many days back to look. In **Upload to backup bucket**, pick the backup bucket.
- For a first full copy, raise `lookbackDays` (for example to 3650), run the workflow once by hand, then set it back to 1.
- Files keep their folder path under the backup folder, and a newer copy replaces the older one. Files deleted from the source stay in the backup. Encrypted files are not copied.
- Each copied file uses about three API requests of the monthly quota.

## Save email attachments to your bucket

File: `save-email-attachments-to-your-bucket.json`

Invoices, contracts and photos tend to stay buried in the inbox. This workflow saves every attachment you receive to a folder of your bucket, sorted by month, so the files live in your own storage next to everything else. It works with any mailbox that offers IMAP.

Setup notes:

- Needs Nubbo on the Pro or Teams plan, and a key with read and write access to the bucket.
- Needs IMAP access to the mailbox with a password. Gmail and iCloud ask for an app password.
- In **New email**, create the IMAP credential and change the mailbox if you want to watch a label or folder. In **Upload to bucket**, pick the bucket and the folder.
- Emails are not marked as read. The trigger remembers the last email it saw, so each one is saved once; a file whose name is taken is kept as «name (2)» or the next free number.
- Images in email signatures can arrive as attachments too. Add a Filter node before the upload to skip them.

## Get notified when a file reaches a Nubbo file request

File: `notify-on-file-request-uploads.json`

When you ask someone for files, you want to know the moment they arrive. This workflow posts a message in Slack each time a file reaches one of your Nubbo file requests, with the name of the request, the name of the file and a link that opens it in Nubbo. Slack can be swapped for the app your team already uses.

Setup notes:

- Needs Nubbo on the Pro or Teams plan, and a Slack workspace where you can add the n8n app.
- In **New file in a file request**, leave **File Request** empty to watch every file request the key reaches, or pick one. In **Post to Slack**, pick the channel.
- To use Telegram, Discord, Microsoft Teams or email instead, replace **Post to Slack** and copy its message text; only the link format changes.
- The message says whether the file came through the upload link or an integration. Who sent it stays in Nubbo: open the file to see it.
- Files received before the workflow is activated are not announced, and encrypted file requests are never announced. Each announced file counts once against the trigger events of the plan.
