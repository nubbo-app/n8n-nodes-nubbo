import type { INodeProperties } from 'n8n-workflow';

import { idField, locator, paginationFields, showFor } from './shared';

export const statsOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['stats'] } },
		options: [
			{
				name: 'Get Activity',
				value: 'getActivity',
				description: 'Get what happened in the space, by kind of event and busiest hours',
				action: 'Get activity statistics',
			},
			{
				name: 'Get AI and Automations',
				value: 'getAi',
				description: 'Get the AI credits used and the runs of the automation rules',
				action: 'Get AI and automation statistics',
			},
			{
				name: 'Get File Request',
				value: 'getInbox',
				description: 'Get the visits and uploads of a file request',
				action: 'Get the statistics of a file request',
			},
			{
				name: 'Get Gallery',
				value: 'getGallery',
				description: 'Get the visits, likes and downloads of a gallery',
				action: 'Get the statistics of a gallery',
			},
			{
				name: 'Get Member Projects',
				value: 'getMemberProjects',
				description:
					'Get the projects where a person of the team did the most. Teams only, with a key for the whole team.',
				action: 'Get the projects of a member',
			},
			{
				name: 'Get Members',
				value: 'getMembers',
				description:
					'Rank the people of the team by what they did. Teams only, with a key for the whole team.',
				action: 'Rank the members of the team',
			},
			{
				name: 'Get Overview',
				value: 'getOverview',
				description: 'Get the main figures of the space, with the previous period',
				action: 'Get the overview statistics',
			},
			{
				name: 'Get Project Members',
				value: 'getProjectMembers',
				description:
					'Rank the people of a project by what they did. Teams only, with a key for the whole team.',
				action: 'Rank the members of a project',
			},
			{
				name: 'Get Share Link',
				value: 'getLink',
				description: 'Get the visits and downloads of a share link',
				action: 'Get the statistics of a share link',
			},
			{
				name: 'Get Sharing',
				value: 'getSharing',
				description: 'Get the visits and downloads of everything shared',
				action: 'Get sharing statistics',
			},
			{
				name: 'Get Storage',
				value: 'getStorage',
				description: 'Get the storage and files over time, with the largest folders and files',
				action: 'Get storage statistics',
			},
		],
		default: 'getOverview',
	},
];

const windowOptions: INodeProperties[] = [
	{
		displayName: 'From',
		name: 'from',
		type: 'dateTime',
		default: '',
		description: 'First day, in UTC; 30 days before the last one when empty',
	},
	{
		displayName: 'Granularity',
		name: 'granularity',
		type: 'options',
		options: [
			{ name: 'Day', value: 'day' },
			{ name: 'Month', value: 'month' },
			{ name: 'Week', value: 'week' },
		],
		default: 'day',
		description: 'Period of each point; chosen from the length of the range when it is left out',
	},
	{
		displayName: 'To',
		name: 'to',
		type: 'dateTime',
		default: '',
		description: 'Last day, in UTC; today when empty',
	},
];

const bucketOption: INodeProperties = {
	displayName: 'Bucket ID',
	name: 'bucketId',
	type: 'string',
	default: '',
	description: 'Only the figures of this bucket',
};

const projectOption: INodeProperties = {
	displayName: 'Project ID',
	name: 'projectId',
	type: 'string',
	default: '',
	description: 'Only the figures of this project; needs a key that reaches the whole space',
};

const memberOption: INodeProperties = {
	displayName: 'Member ID',
	name: 'memberId',
	type: 'string',
	default: '',
	description: 'Only what this person of the team did; it cannot be used with Project ID',
};

const metricOption = (withDownloads: boolean): INodeProperties => ({
	displayName: 'Metric',
	name: 'metric',
	type: 'options',
	options: [
		{ name: 'AI Credits', value: 'ai_credits' },
		{ name: 'Automation Rules', value: 'rules' },
		...(withDownloads ? [{ name: 'Downloads', value: 'downloads' }] : []),
		{ name: 'Files Received', value: 'received' },
		{ name: 'Shared', value: 'shared' },
		{ name: 'Uploaded Bytes', value: 'upload_bytes' },
		{ name: 'Uploads', value: 'uploads' },
	],
	default: 'uploads',
	description: 'The figure used for the ranking',
});

const statsOptions = (operations: string[], extra: INodeProperties[] = []): INodeProperties => ({
	displayName: 'Options',
	name: 'statsOptions',
	type: 'collection',
	placeholder: 'Add Option',
	default: {},
	displayOptions: { show: showFor('stats', operations) },
	options: [...extra, ...windowOptions].sort((a, b) => a.displayName.localeCompare(b.displayName)),
});

export const statsFields: INodeProperties[] = [
	idField('inboxId', 'File Request ID', showFor('stats', ['getInbox'])),
	idField('galleryId', 'Gallery ID', showFor('stats', ['getGallery'])),
	idField('linkId', 'Link ID', showFor('stats', ['getLink'])),
	locator('memberId', 'Member', 'searchMembers', showFor('stats', ['getMemberProjects'])),
	locator('projectId', 'Project', 'searchProjects', showFor('stats', ['getProjectMembers'])),
	...paginationFields(showFor('stats', ['getMembers', 'getProjectMembers'])),
	statsOptions(['getActivity', 'getOverview'], [bucketOption, projectOption, memberOption]),
	statsOptions(['getAi', 'getSharing', 'getStorage'], [bucketOption, projectOption]),
	statsOptions(['getMembers'], [bucketOption, metricOption(true)]),
	statsOptions(['getProjectMembers'], [bucketOption, metricOption(false)]),
	statsOptions(['getMemberProjects'], [metricOption(false)]),
	statsOptions(['getGallery', 'getInbox', 'getLink']),
];
