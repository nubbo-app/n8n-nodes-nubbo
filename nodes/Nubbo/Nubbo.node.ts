import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodeListSearchResult,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError, sleep } from 'n8n-workflow';

import { aiFields, aiOperations } from './descriptions/AiDescription';
import { automationFields, automationOperations } from './descriptions/AutomationDescription';
import {
	fileFields,
	fileOperations,
	folderFields,
	folderOperations,
	trashFields,
	trashOperations,
} from './descriptions/FileDescription';
import {
	accountOperations,
	bucketFields,
	bucketOperations,
	operationFields,
	operationOperations,
} from './descriptions/GeneralDescription';
import {
	activityFields,
	activityOperations,
	labelFields,
	labelOperations,
	projectFields,
	projectOperations,
} from './descriptions/OrganizeDescription';
import {
	embedFields,
	embedOperations,
	galleryFields,
	galleryOperations,
	inboxFields,
	inboxOperations,
	linkFields,
	linkOperations,
} from './descriptions/ShareDescription';
import { statsFields, statsOperations } from './descriptions/StatsDescription';
import {
	teamAccessFields,
	teamAccessOperations,
	teamInviteFields,
	teamInviteOperations,
	teamMemberFields,
	teamMemberOperations,
} from './descriptions/TeamDescription';
import {
	encodePath,
	idempotencyKeyOf,
	nubboApiRequest,
	nubboApiRequestAllItems,
	searchListOf,
	type NubboRequestOptions,
} from './GenericFunctions';
import { downloadFile, folderOf, isBucketRoot, uploadFile } from './Transfer';

type Result = IDataObject | IDataObject[];
type Handler = (this: IExecuteFunctions, i: number) => Promise<Result>;

const AI_TIMEOUT_MS = 5 * 60 * 1000;

const MIN_CHECK_EVERY_MS = 2 * 1000;

const STATS_WINDOW_FILTERS = ['from', 'to', 'granularity'];

const listOf = (value: unknown): string[] => {
	const values = Array.isArray(value) ? value : String(value ?? '').split(',');
	return values.map((entry) => String(entry).trim()).filter(Boolean);
};

const csvOf = (value: unknown): string | undefined => {
	const values = listOf(value);
	return values.length > 0 ? values.join(',') : undefined;
};

const bodyOf = (fields: IDataObject, lists: string[] = []): IDataObject => {
	const body: IDataObject = {};
	for (const [key, value] of Object.entries(fields)) {
		if (key === 'clearFields' || value === '' || value === undefined) continue;
		body[key] = lists.includes(key) ? listOf(value) : value;
	}
	for (const key of (fields.clearFields as string[] | undefined) ?? []) body[key] = null;
	if (Array.isArray(body.allowedFileTypes)) {
		body.allowedFileTypes = (body.allowedFileTypes as string[]).map((type) => {
			const extension = type.toLowerCase();
			return extension.startsWith('.') ? extension : `.${extension}`;
		});
	}
	return body;
};

const qsOf = (fields: IDataObject): IDataObject => {
	const qs: IDataObject = {};
	for (const [key, value] of Object.entries(fields)) {
		if (value === '' || value === undefined || value === null) continue;
		qs[key] = Array.isArray(value) ? value.join(',') : value;
	}
	return qs;
};

function locatorOf(this: IExecuteFunctions, name: string, i: number): string {
	return this.getNodeParameter(name, i, '', { extractValue: true }) as string;
}

function fileIdsOf(this: IExecuteFunctions, i: number): string[] {
	const fileIds = listOf(this.getNodeParameter('fileIds', i));
	if (fileIds.length === 0) {
		throw new NodeOperationError(this.getNode(), 'Send at least one file ID', { itemIndex: i });
	}
	return fileIds;
}

function destinationOf(this: IExecuteFunctions, i: number): IDataObject {
	return {
		bucketId: locatorOf.call(this, 'destinationBucketId', i),
		path: folderOf(this.getNodeParameter('destinationPath', i, '') as string),
	};
}

async function pageOf(
	this: IExecuteFunctions,
	path: string,
	qs: IDataObject,
	i: number,
	sendsLimit = true,
): Promise<IDataObject[]> {
	const returnAll = this.getNodeParameter('returnAll', i) as boolean;
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i) as number);
	return await nubboApiRequestAllItems.call(this, path, qs, limit, sendsLimit);
}

async function write(
	this: IExecuteFunctions,
	method: IHttpRequestMethods,
	path: string,
	i: number,
	body?: IDataObject,
	options: Pick<NubboRequestOptions, 'stopsOnNubboError' | 'timeout'> = {},
): Promise<IDataObject> {
	return await nubboApiRequest.call(this, method, path, {
		...options,
		body,
		idempotencyKey: idempotencyKeyOf.call(this, i),
	});
}

async function remove(this: IExecuteFunctions, path: string, id: string): Promise<IDataObject> {
	await nubboApiRequest.call(this, 'DELETE', path);
	return { id, deleted: true };
}

function crud(
	collection: string,
	idParameter: string,
	createBodyOf: (this: IExecuteFunctions, i: number) => IDataObject,
	lists: string[] = [],
): Record<string, Handler> {
	const idOf = function (this: IExecuteFunctions, i: number) {
		return this.getNodeParameter(idParameter, i) as string;
	};
	return {
		async create(i) {
			return await write.call(this, 'POST', `/v1/${collection}`, i, createBodyOf.call(this, i));
		},
		async delete(i) {
			const id = idOf.call(this, i);
			return await remove.call(this, `/v1/${collection}/${encodePath(id)}`, id);
		},
		async get(i) {
			return await nubboApiRequest.call(
				this,
				'GET',
				`/v1/${collection}/${encodePath(idOf.call(this, i))}`,
			);
		},
		async getAll(i) {
			const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
			return await pageOf.call(this, `/v1/${collection}`, qsOf(filters), i);
		},
		async update(i) {
			const fields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
			return await write.call(
				this,
				'PATCH',
				`/v1/${collection}/${encodePath(idOf.call(this, i))}`,
				i,
				bodyOf(fields, lists),
			);
		},
	};
}

function configOf(this: IExecuteFunctions, fields: IDataObject, i: number): IDataObject {
	if (fields.config === undefined || fields.config === '') return fields;
	if (typeof fields.config !== 'string') return fields;
	try {
		return { ...fields, config: JSON.parse(fields.config) as IDataObject };
	} catch {
		throw new NodeOperationError(this.getNode(), 'Configuration (JSON) is not valid JSON', {
			itemIndex: i,
		});
	}
}

const handlers: Record<string, Record<string, Handler>> = {
	account: {
		async get() {
			return await nubboApiRequest.call(this, 'GET', '/v1/me');
		},
	},
	bucket: {
		async getAll(i) {
			return await pageOf.call(this, '/v1/buckets', {}, i);
		},
	},
	file: {
		async addFavorite(i) {
			return await setFavorite.call(this, i, true);
		},
		async addLabel(i) {
			const fileId = this.getNodeParameter('fileId', i) as string;
			const labelId = locatorOf.call(this, 'labelId', i);
			return await write.call(
				this,
				'POST',
				`/v1/files/${encodePath(fileId)}/labels/${encodePath(labelId)}`,
				i,
			);
		},
		async compress(i) {
			const options = this.getNodeParameter('compressOptions', i, {}) as IDataObject;
			return await write.call(
				this,
				'POST',
				'/v1/files/compress',
				i,
				{
					fileIds: fileIdsOf.call(this, i),
					destination: destinationOf.call(this, i),
					name: (this.getNodeParameter('name', i) as string).trim(),
					...bodyOf(options),
				},
				{ stopsOnNubboError: options.conflict === 'rename' },
			);
		},
		async copy(i) {
			const options = this.getNodeParameter('copyOptions', i, {}) as IDataObject;
			return await write.call(
				this,
				'POST',
				'/v1/files/copy',
				i,
				{
					fileIds: fileIdsOf.call(this, i),
					destination: destinationOf.call(this, i),
					...bodyOf(options),
				},
				{ stopsOnNubboError: options.conflict === 'rename' },
			);
		},
		async get(i) {
			const fileId = this.getNodeParameter('fileId', i) as string;
			return await nubboApiRequest.call(this, 'GET', `/v1/files/${encodePath(fileId)}`);
		},
		async getAll(i) {
			const bucketId = locatorOf.call(this, 'bucketId', i);
			const prefix = folderOf(this.getNodeParameter('folderPath', i, '') as string);
			const options = this.getNodeParameter('listOptions', i, {}) as IDataObject;
			return await pageOf.call(
				this,
				`/v1/buckets/${encodePath(bucketId)}/files`,
				qsOf({ ...options, prefix }),
				i,
			);
		},
		async getDownloadLink(i) {
			const fileId = this.getNodeParameter('fileId', i) as string;
			const expiresIn = this.getNodeParameter('expiresIn', i) as number;
			return await nubboApiRequest.call(
				this,
				'POST',
				`/v1/files/${encodePath(fileId)}/download-link`,
				{ body: { expiresIn }, repeatable: true },
			);
		},
		async hide(i) {
			return await setHidden.call(this, i, true);
		},
		async move(i) {
			const options = this.getNodeParameter('moveOptions', i, {}) as IDataObject;
			return await write.call(this, 'POST', '/v1/files/move', i, {
				fileIds: fileIdsOf.call(this, i),
				destination: destinationOf.call(this, i),
				...bodyOf(options),
			});
		},
		async removeFavorite(i) {
			return await setFavorite.call(this, i, false);
		},
		async removeLabel(i) {
			const fileId = this.getNodeParameter('fileId', i) as string;
			const labelId = locatorOf.call(this, 'labelId', i);
			return await nubboApiRequest.call(
				this,
				'DELETE',
				`/v1/files/${encodePath(fileId)}/labels/${encodePath(labelId)}`,
				{ repeatable: true },
			);
		},
		async rename(i) {
			const fileId = this.getNodeParameter('fileId', i) as string;
			const options = this.getNodeParameter('renameOptions', i, {}) as IDataObject;
			return await write.call(
				this,
				'PATCH',
				`/v1/files/${encodePath(fileId)}`,
				i,
				{
					name: (this.getNodeParameter('name', i) as string).trim(),
					...bodyOf(options),
				},
				{ stopsOnNubboError: options.conflict === 'rename' },
			);
		},
		async search(i) {
			const filters = this.getNodeParameter('searchFilters', i, {}) as IDataObject;
			const q = this.getNodeParameter('q', i, '') as string;
			const qs = qsOf({
				...filters,
				q,
				extension: csvOf(filters.extension),
				labelIds: csvOf(filters.labelIds),
				prefix: filters.prefix ? folderOf(filters.prefix as string) : undefined,
				sizeMin: filters.sizeMin || undefined,
				sizeMax: filters.sizeMax || undefined,
			});
			return await pageOf.call(this, '/v1/files/search', qs, i);
		},
		async show(i) {
			return await setHidden.call(this, i, false);
		},
		async trash(i) {
			return await write.call(this, 'POST', '/v1/files/trash', i, {
				fileIds: fileIdsOf.call(this, i),
			});
		},
		async upload(i) {
			return await uploadFile.call(this, i);
		},
	},
	folder: {
		async create(i) {
			const bucketId = locatorOf.call(this, 'bucketId', i);
			const options = this.getNodeParameter('folderOptions', i, {}) as IDataObject;
			return await write.call(
				this,
				'POST',
				`/v1/buckets/${encodePath(bucketId)}/folders`,
				i,
				{
					path: folderOf(this.getNodeParameter('path', i) as string),
					...bodyOf(options),
				},
				{ stopsOnNubboError: options.conflict === 'rename' },
			);
		},
	},
	trash: {
		async delete(i) {
			return await write.call(this, 'POST', '/v1/trash/delete', i, {
				fileIds: fileIdsOf.call(this, i),
			});
		},
		async empty(i) {
			return await write.call(this, 'POST', '/v1/trash/empty', i, {
				bucketId: locatorOf.call(this, 'bucketId', i),
			});
		},
		async getAll(i) {
			const filters = this.getNodeParameter('trashFilters', i, {}) as IDataObject;
			return await pageOf.call(this, '/v1/trash', qsOf(filters), i);
		},
		async restore(i) {
			return await write.call(this, 'POST', '/v1/trash/restore', i, {
				fileIds: fileIdsOf.call(this, i),
			});
		},
	},
	label: {
		async create(i) {
			const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
			return await write.call(this, 'POST', '/v1/labels', i, {
				name: this.getNodeParameter('name', i) as string,
				...bodyOf(fields),
			});
		},
		async delete(i) {
			const labelId = locatorOf.call(this, 'labelId', i);
			return await remove.call(this, `/v1/labels/${encodePath(labelId)}`, labelId);
		},
		async getAll(i) {
			return await pageOf.call(this, '/v1/labels', {}, i);
		},
		async getGroups(i) {
			return await pageOf.call(this, '/v1/label-groups', {}, i);
		},
		async merge(i) {
			const labelId = locatorOf.call(this, 'labelId', i);
			return await write.call(this, 'POST', `/v1/labels/${encodePath(labelId)}/merge`, i, {
				intoId: locatorOf.call(this, 'intoId', i),
			});
		},
		async update(i) {
			const labelId = locatorOf.call(this, 'labelId', i);
			const fields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
			return await write.call(
				this,
				'PATCH',
				`/v1/labels/${encodePath(labelId)}`,
				i,
				bodyOf(fields),
			);
		},
	},
	project: {
		async addItems(i) {
			return await projectItems.call(this, 'POST', i);
		},
		async create(i) {
			const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
			return await write.call(this, 'POST', '/v1/projects', i, {
				name: this.getNodeParameter('name', i) as string,
				...bodyOf(fields),
				...projectItemsOf.call(this, i, (folder) => {
					if (!folder.wholeBucket) return chosenFolderOf.call(this, folder.path, i);
					if (isBucketRoot((folder.path as string) ?? '')) return '';
					throw new NodeOperationError(this.getNode(), 'Choose a folder or the whole bucket', {
						description: 'Clear Folder Path, or turn off Whole Bucket',
						itemIndex: i,
					});
				}),
			});
		},
		async delete(i) {
			const projectId = locatorOf.call(this, 'projectId', i);
			return await remove.call(this, `/v1/projects/${encodePath(projectId)}`, projectId);
		},
		async get(i) {
			const projectId = locatorOf.call(this, 'projectId', i);
			return await nubboApiRequest.call(this, 'GET', `/v1/projects/${encodePath(projectId)}`);
		},
		async getAll(i) {
			const filters = this.getNodeParameter('projectFilters', i, {}) as IDataObject;
			return await pageOf.call(this, '/v1/projects', qsOf(filters), i);
		},
		async removeItems(i) {
			return await projectItems.call(this, 'DELETE', i);
		},
		async update(i) {
			const projectId = locatorOf.call(this, 'projectId', i);
			const fields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
			return await write.call(
				this,
				'PATCH',
				`/v1/projects/${encodePath(projectId)}`,
				i,
				bodyOf(fields),
			);
		},
	},
	operation: {
		async cancel(i) {
			const operationId = this.getNodeParameter('operationId', i) as string;
			return await write.call(this, 'POST', `/v1/operations/${encodePath(operationId)}/cancel`, i);
		},
		async get(i) {
			const operationId = this.getNodeParameter('operationId', i) as string;
			return await nubboApiRequest.call(this, 'GET', `/v1/operations/${encodePath(operationId)}`);
		},
		async waitUntilDone(i) {
			const operationId = this.getNodeParameter('operationId', i) as string;
			const maxWaitMs = (Number(this.getNodeParameter('maxWaitMinutes', i)) || 0) * 60 * 1000;
			const checkEveryMs = Math.max(
				MIN_CHECK_EVERY_MS,
				(Number(this.getNodeParameter('checkEverySeconds', i)) || 0) * 1000,
			);
			const cancelSignal = this.getExecutionCancelSignal();
			const startedAt = Date.now();
			for (;;) {
				const operation = await nubboApiRequest.call(
					this,
					'GET',
					`/v1/operations/${encodePath(operationId)}`,
				);
				if (operation.status === 'done' || operation.status === 'failed') {
					return { ...operation, stillRunning: false };
				}
				const checkAt = Math.min(Date.now() + checkEveryMs, startedAt + maxWaitMs);
				if (checkAt <= Date.now()) return { ...operation, stillRunning: true };
				while (Date.now() < checkAt) {
					if (cancelSignal?.aborted) return { ...operation, stillRunning: true };
					await sleep(Math.min(1000, checkAt - Date.now()));
				}
			}
		},
	},
	link: crud('links', 'linkId', function (i) {
		const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
		return { fileId: this.getNodeParameter('fileId', i) as string, ...bodyOf(fields) };
	}),
	inbox: {
		...crud(
			'inboxes',
			'inboxId',
			function (i) {
				const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
				return {
					bucketId: locatorOf.call(this, 'bucketId', i),
					path: folderOf(this.getNodeParameter('path', i, '') as string),
					name: this.getNodeParameter('name', i) as string,
					...bodyOf(fields, ['allowedFileTypes']),
				};
			},
			['allowedFileTypes'],
		),
		async getUploads(i) {
			const inboxId = this.getNodeParameter('inboxId', i) as string;
			return await pageOf.call(this, `/v1/inboxes/${encodePath(inboxId)}/uploads`, {}, i);
		},
	},
	gallery: crud('galleries', 'galleryId', function (i) {
		const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
		return {
			fileId: this.getNodeParameter('fileId', i) as string,
			title: this.getNodeParameter('title', i) as string,
			...bodyOf(fields),
		};
	}),
	embed: {
		...crud(
			'embeds',
			'embedId',
			function (i) {
				const kind = this.getNodeParameter('kind', i) as string;
				const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
				const target: IDataObject =
					kind === 'inbox'
						? { inboxId: this.getNodeParameter('inboxId', i) as string }
						: kind === 'shared'
							? { linkId: this.getNodeParameter('linkId', i) as string }
							: {
									bucketId: locatorOf.call(this, 'bucketId', i),
									path: folderOf(this.getNodeParameter('path', i, '') as string),
								};
				return { kind, ...target, ...bodyOf(configOf.call(this, fields, i), ['allowedDomains']) };
			},
			['allowedDomains'],
		),
		async update(i) {
			const embedId = this.getNodeParameter('embedId', i) as string;
			const fields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
			return await write.call(
				this,
				'PATCH',
				`/v1/embeds/${encodePath(embedId)}`,
				i,
				bodyOf(configOf.call(this, fields, i), ['allowedDomains']),
			);
		},
	},
	automation: {
		...crud('automations', 'ruleId', function (i) {
			const fields = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
			const bucketId = locatorOf.call(this, 'bucketId', i);
			return {
				name: this.getNodeParameter('name', i) as string,
				trigger: this.getNodeParameter('trigger', i) as string,
				action: this.getNodeParameter('action', i) as string,
				...(bucketId ? { bucketId } : {}),
				...bodyOf(fields),
			};
		}),
		async getAll(i) {
			return await pageOf.call(this, '/v1/automations', {}, i);
		},
		async pause(i) {
			const ruleId = this.getNodeParameter('ruleId', i) as string;
			return await write.call(this, 'POST', `/v1/automations/${encodePath(ruleId)}/pause`, i);
		},
		async resume(i) {
			const ruleId = this.getNodeParameter('ruleId', i) as string;
			return await write.call(this, 'POST', `/v1/automations/${encodePath(ruleId)}/resume`, i);
		},
	},
	activity: {
		async getAll(i) {
			const { keyId, ...filters } = this.getNodeParameter('activityFilters', i, {}) as IDataObject;
			const prefix = filters.prefix ? folderOf(filters.prefix as string) : undefined;
			return await pageOf.call(
				this,
				'/v1/activity',
				qsOf({ ...filters, prefix, apiKeyId: keyId }),
				i,
			);
		},
	},
	stats: {
		async getActivity(i) {
			return await stats.call(this, i, 'activity', ['bucketId', 'projectId', 'memberId']);
		},
		async getAi(i) {
			return await stats.call(this, i, 'ai', ['bucketId', 'projectId']);
		},
		async getGallery(i) {
			return await stats.call(this, i, `galleries/${idPathOf.call(this, 'galleryId', i)}`);
		},
		async getInbox(i) {
			return await stats.call(this, i, `inboxes/${idPathOf.call(this, 'inboxId', i)}`);
		},
		async getLink(i) {
			return await stats.call(this, i, `links/${idPathOf.call(this, 'linkId', i)}`);
		},
		async getMemberProjects(i) {
			const memberId = encodePath(locatorOf.call(this, 'memberId', i));
			return await stats.call(this, i, `members/${memberId}/projects`, ['metric']);
		},
		async getMembers(i) {
			const qs = statsQsOf.call(this, i, ['bucketId', 'metric']);
			return await pageOf.call(this, '/v1/stats/members', qs, i);
		},
		async getOverview(i) {
			return await stats.call(this, i, 'overview', ['bucketId', 'projectId', 'memberId']);
		},
		async getProjectMembers(i) {
			const projectId = encodePath(locatorOf.call(this, 'projectId', i));
			const qs = statsQsOf.call(this, i, ['bucketId', 'metric']);
			return await pageOf.call(this, `/v1/stats/projects/${projectId}/members`, qs, i);
		},
		async getSharing(i) {
			return await stats.call(this, i, 'deliveries', ['bucketId', 'projectId']);
		},
		async getStorage(i) {
			return await stats.call(this, i, 'storage', ['bucketId', 'projectId']);
		},
	},
	teamAccess: {
		async getAll(i) {
			const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
			const qs = qsOf({ ...filters, ...teamElementOf.call(this, i) });
			return await pageOf.call(this, '/v1/team/access', qs, i, false);
		},
		async remove(i) {
			const qs = {
				memberId: locatorOf.call(this, 'memberId', i),
				...teamElementOf.call(this, i),
			};
			await nubboApiRequest.call(this, 'DELETE', '/v1/team/access', { qs });
			return { ...qs, deleted: true };
		},
		async set(i) {
			return await nubboApiRequest.call(this, 'PUT', '/v1/team/access', {
				body: {
					memberId: locatorOf.call(this, 'memberId', i),
					...teamElementOf.call(this, i),
					level: this.getNodeParameter('level', i) as string,
				},
				repeatable: true,
			});
		},
	},
	teamInvite: {
		async checkEmails(i) {
			return await nubboApiRequest.call(this, 'POST', '/v1/team/invites/check', {
				body: { emails: emailsOf.call(this, i) },
				repeatable: true,
			});
		},
		async create(i) {
			const body: IDataObject = {
				emails: emailsOf.call(this, i),
				role: this.getNodeParameter('role', i) as string,
			};
			const buckets = this.getNodeParameter('buckets.bucket', i, []) as IDataObject[];
			const folders = this.getNodeParameter('folders.folder', i, []) as IDataObject[];
			const projects = this.getNodeParameter('projects.project', i, []) as IDataObject[];
			if (buckets.length > 0) body.buckets = buckets;
			if (folders.length > 0) {
				body.folders = folders.map((folder) => ({
					...folder,
					folder: folderOf((folder.folder as string) ?? ''),
				}));
			}
			if (projects.length > 0) body.projects = projects;
			return await write.call(this, 'POST', '/v1/team/invites', i, body);
		},
		async getAll(i) {
			const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
			return await pageOf.call(this, '/v1/team/invites', qsOf(filters), i);
		},
		async resend(i) {
			return await write.call(
				this,
				'POST',
				`/v1/team/invites/${idPathOf.call(this, 'inviteId', i)}/resend`,
				i,
				undefined,
				{ stopsOnNubboError: true },
			);
		},
		async revoke(i) {
			const inviteId = this.getNodeParameter('inviteId', i) as string;
			return await remove.call(this, `/v1/team/invites/${encodePath(inviteId)}`, inviteId);
		},
	},
	teamMember: {
		async getAccess(i) {
			const memberId = encodePath(locatorOf.call(this, 'memberId', i));
			return await nubboApiRequest.call(this, 'GET', `/v1/team/members/${memberId}/access`);
		},
		async getAll(i) {
			const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
			return await pageOf.call(this, '/v1/team/members', qsOf(filters), i);
		},
		async getRemovalImpact(i) {
			const memberId = encodePath(locatorOf.call(this, 'memberId', i));
			return await nubboApiRequest.call(this, 'GET', `/v1/team/members/${memberId}/removal-impact`);
		},
		async remove(i) {
			const memberId = locatorOf.call(this, 'memberId', i);
			return await remove.call(this, `/v1/team/members/${encodePath(memberId)}`, memberId);
		},
		async updateRole(i) {
			const memberId = encodePath(locatorOf.call(this, 'memberId', i));
			return await write.call(this, 'PATCH', `/v1/team/members/${memberId}`, i, {
				role: this.getNodeParameter('role', i) as string,
			});
		},
	},
	ai: {
		async askFolder(i) {
			return await write.call(
				this,
				'POST',
				'/v1/ai/ask',
				i,
				{
					bucketId: locatorOf.call(this, 'bucketId', i),
					path: this.getNodeParameter('wholeBucket', i, false)
						? ''
						: chosenFolderOf.call(this, this.getNodeParameter('folderPath', i, ''), i),
					question: this.getNodeParameter('question', i) as string,
				},
				{ stopsOnNubboError: true, timeout: AI_TIMEOUT_MS },
			);
		},
		async getCredits() {
			return await nubboApiRequest.call(this, 'GET', '/v1/ai/credits');
		},
		async getDocument(i) {
			const documentId = idPathOf.call(this, 'documentId', i);
			return await nubboApiRequest.call(this, 'GET', `/v1/ai/documents/${documentId}`);
		},
		async processFile(i) {
			const action = this.getNodeParameter('aiAction', i) as string;
			const fields: IDataObject = { action };
			if (action === 'translate') fields.language = this.getNodeParameter('language', i);
			if (action === 'extract') {
				fields.preset = this.getNodeParameter('preset', i, '');
				if (!fields.preset) fields.instruction = this.getNodeParameter('instruction', i, '');
			}
			return await write.call(
				this,
				'POST',
				`/v1/ai/files/${idPathOf.call(this, 'fileId', i)}/process`,
				i,
				bodyOf(fields),
				{ stopsOnNubboError: true, timeout: AI_TIMEOUT_MS },
			);
		},
		async writeDocument(i) {
			const kind = this.getNodeParameter('documentKind', i) as string;
			const options = this.getNodeParameter('documentOptions', i, {}) as IDataObject;
			const task: IDataObject =
				kind === 'generate'
					? {
							template: this.getNodeParameter('template', i, ''),
							templateId: this.getNodeParameter('templateId', i, ''),
							instruction: this.getNodeParameter('instruction', i, ''),
						}
					: { question: this.getNodeParameter('question', i, '') };
			return await write.call(
				this,
				'POST',
				'/v1/ai/documents',
				i,
				{
					kind,
					fileIds: fileIdsOf.call(this, i),
					output: destinationOf.call(this, i),
					...bodyOf({ ...task, ...options }),
				},
				{ stopsOnNubboError: true },
			);
		},
	},
};

function idPathOf(this: IExecuteFunctions, name: string, i: number): string {
	return encodePath(this.getNodeParameter(name, i) as string);
}

async function setFavorite(
	this: IExecuteFunctions,
	i: number,
	favorite: boolean,
): Promise<IDataObject> {
	return await nubboApiRequest.call(this, 'POST', '/v1/files/favorite', {
		body: { fileIds: fileIdsOf.call(this, i), favorite },
		repeatable: true,
	});
}

async function setHidden(
	this: IExecuteFunctions,
	i: number,
	hidden: boolean,
): Promise<IDataObject> {
	return await write.call(this, 'POST', '/v1/files/hide', i, {
		fileIds: fileIdsOf.call(this, i),
		hidden,
	});
}

function statsQsOf(this: IExecuteFunctions, i: number, filters: string[]): IDataObject {
	const options = this.getNodeParameter('statsOptions', i, {}) as IDataObject;
	const qs: IDataObject = {};
	for (const name of [...STATS_WINDOW_FILTERS, ...filters]) qs[name] = options[name];
	for (const name of ['from', 'to']) {
		const day = qs[name] as unknown;
		if (day) qs[name] = (day instanceof Date ? day.toISOString() : String(day)).slice(0, 10);
	}
	return qsOf(qs);
}

async function stats(
	this: IExecuteFunctions,
	i: number,
	path: string,
	filters: string[] = [],
): Promise<IDataObject> {
	return await nubboApiRequest.call(this, 'GET', `/v1/stats/${path}`, {
		qs: statsQsOf.call(this, i, filters),
	});
}

function teamElementOf(this: IExecuteFunctions, i: number): IDataObject {
	const element = this.getNodeParameter('element', i) as string;
	if (element === 'project') return { projectId: locatorOf.call(this, 'projectId', i) };
	const bucketId = locatorOf.call(this, 'bucketId', i);
	if (element === 'bucket') return { bucketId };
	const folder = chosenFolderOf.call(
		this,
		this.getNodeParameter('folder', i, ''),
		i,
		'Set the folder, or choose Bucket to act on the whole bucket',
	);
	return { bucketId, folder };
}

function chosenFolderOf(
	this: IExecuteFunctions,
	value: unknown,
	i: number,
	description = 'Set the folder, or turn on Whole Bucket',
): string {
	const path = String(value ?? '');
	if (isBucketRoot(path)) {
		throw new NodeOperationError(this.getNode(), 'Folder Path is empty', {
			description,
			itemIndex: i,
		});
	}
	return folderOf(path);
}

function emailsOf(this: IExecuteFunctions, i: number): string[] {
	const emails = listOf(this.getNodeParameter('emails', i));
	if (emails.length === 0) {
		throw new NodeOperationError(this.getNode(), 'Send at least one email', { itemIndex: i });
	}
	return emails;
}

function projectItemsOf(
	this: IExecuteFunctions,
	i: number,
	pathOf = (folder: IDataObject): string => folderOf((folder.path as string) ?? ''),
): IDataObject {
	const folders = (this.getNodeParameter('folders.folder', i, []) as IDataObject[]).map(
		(folder) => ({ bucketId: folder.bucketId, path: pathOf(folder) }),
	);
	const resources = this.getNodeParameter('resources.resource', i, []) as IDataObject[];
	const body: IDataObject = {};
	if (folders.length > 0) body.folders = folders;
	if (resources.length > 0) body.resources = resources;
	return body;
}

async function projectItems(
	this: IExecuteFunctions,
	method: IHttpRequestMethods,
	i: number,
): Promise<IDataObject> {
	const projectId = locatorOf.call(this, 'projectId', i);
	const body = projectItemsOf.call(this, i);
	if (Object.keys(body).length === 0) {
		throw new NodeOperationError(this.getNode(), 'Add at least one folder or resource', {
			itemIndex: i,
		});
	}
	return method === 'POST'
		? await write.call(this, method, `/v1/projects/${encodePath(projectId)}/items`, i, body)
		: await nubboApiRequest.call(this, method, `/v1/projects/${encodePath(projectId)}/items`, {
				body,
				repeatable: true,
			});
}

export class Nubbo implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Nubbo',
		name: 'nubbo',
		icon: { light: 'file:../../icons/nubbo.svg', dark: 'file:../../icons/nubbo.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'One workspace for all your S3 storage. Automate it from n8n.',
		defaults: { name: 'Nubbo' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'nubboApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'Activity', value: 'activity' },
					{ name: 'Automation Rule', value: 'automation' },
					{ name: 'Bucket', value: 'bucket' },
					{ name: 'Embed', value: 'embed' },
					{ name: 'File', value: 'file' },
					{ name: 'File Request', value: 'inbox' },
					{ name: 'Folder', value: 'folder' },
					{ name: 'Gallery', value: 'gallery' },
					{ name: 'Label', value: 'label' },
					{ name: 'Nubbo AI', value: 'ai' },
					{ name: 'Operation', value: 'operation' },
					{ name: 'Project', value: 'project' },
					{ name: 'Share Link', value: 'link' },
					{ name: 'Statistic', value: 'stats' },
					{ name: 'Team Access', value: 'teamAccess' },
					{ name: 'Team Invitation', value: 'teamInvite' },
					{ name: 'Team Member', value: 'teamMember' },
					{ name: 'Trash', value: 'trash' },
				],
				default: 'file',
			},
			...accountOperations,
			...activityOperations,
			...activityFields,
			...automationOperations,
			...automationFields,
			...bucketOperations,
			...bucketFields,
			...embedOperations,
			...embedFields,
			...fileOperations,
			...fileFields,
			...inboxOperations,
			...inboxFields,
			...folderOperations,
			...folderFields,
			...galleryOperations,
			...galleryFields,
			...labelOperations,
			...labelFields,
			...aiOperations,
			...aiFields,
			...operationOperations,
			...operationFields,
			...projectOperations,
			...projectFields,
			...linkOperations,
			...linkFields,
			...statsOperations,
			...statsFields,
			...teamAccessOperations,
			...teamAccessFields,
			...teamInviteOperations,
			...teamInviteFields,
			...teamMemberOperations,
			...teamMemberFields,
			...trashOperations,
			...trashFields,
		],
	};

	methods = {
		listSearch: {
			async searchBuckets(
				this: ILoadOptionsFunctions,
				filter?: string,
				paginationToken?: string,
			): Promise<INodeListSearchResult> {
				return await searchListOf.call(
					this,
					'/v1/buckets',
					(bucket) => bucket.name as string,
					filter,
					paginationToken,
				);
			},
			async searchLabels(
				this: ILoadOptionsFunctions,
				filter?: string,
				paginationToken?: string,
			): Promise<INodeListSearchResult> {
				return await searchListOf.call(
					this,
					'/v1/labels',
					(label) => label.name as string,
					filter,
					paginationToken,
				);
			},
			async searchMembers(
				this: ILoadOptionsFunctions,
				filter?: string,
				paginationToken?: string,
			): Promise<INodeListSearchResult> {
				return await searchListOf.call(
					this,
					'/v1/team/members',
					(member) => `${member.name as string} (${member.email as string})`,
					filter,
					paginationToken,
				);
			},
			async searchProjects(
				this: ILoadOptionsFunctions,
				filter?: string,
				paginationToken?: string,
			): Promise<INodeListSearchResult> {
				return await searchListOf.call(
					this,
					'/v1/projects',
					(project) => project.name as string,
					filter,
					paginationToken,
				);
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				if (resource === 'file' && operation === 'download') {
					returnData.push(await downloadFile.call(this, i, items[i]));
					continue;
				}
				const handler = handlers[resource]?.[operation];
				if (!handler) {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" is not supported for "${resource}"`,
						{ itemIndex: i },
					);
				}
				const result = await handler.call(this, i);
				returnData.push(
					...this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
						itemData: { item: i },
					}),
				);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw error instanceof NodeApiError || error instanceof NodeOperationError
					? error
					: new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
