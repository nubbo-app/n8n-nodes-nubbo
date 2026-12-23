import type { INodeProperties } from 'n8n-workflow';

import { idField, locator, paginationFields, showFor } from './shared';

const levelField: INodeProperties = {
	displayName: 'Level',
	name: 'level',
	type: 'options',
	options: [
		{ name: 'Edit', value: 'EDIT', description: 'Read and change files' },
		{ name: 'Manage', value: 'MANAGE', description: 'Change files and manage the access' },
		{ name: 'View', value: 'VIEW', description: 'Read only' },
	],
	default: 'VIEW',
	description: 'What the person can do; a viewer only gets View',
};

const roleField: INodeProperties = {
	displayName: 'Role',
	name: 'role',
	type: 'options',
	options: [
		{ name: 'Admin', value: 'ADMIN', description: 'Reaches everything and manages the team' },
		{ name: 'Member', value: 'MEMBER', description: 'Works in what they are given access to' },
		{ name: 'Viewer', value: 'VIEWER', description: 'Reads what they are given access to' },
	],
	default: 'MEMBER',
};

const searchFilter = (description: string): INodeProperties => ({
	displayName: 'Search',
	name: 'search',
	type: 'string',
	default: '',
	description,
});

const filtersField = (resource: string, options: INodeProperties[]): INodeProperties => ({
	displayName: 'Filters',
	name: 'filters',
	type: 'collection',
	placeholder: 'Add Filter',
	default: {},
	displayOptions: { show: showFor(resource, ['getAll']) },
	options,
});

export const teamAccessOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['teamAccess'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description:
					'List the people who reach a bucket, a folder or a project, and how. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Get many people with access',
			},
			{
				name: 'Remove',
				value: 'remove',
				description:
					'Take away the access a member was given to a bucket, a folder or a project. Access that comes from elsewhere stays. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Remove the access of a member',
			},
			{
				name: 'Set',
				value: 'set',
				description:
					'Give a member access to a bucket, a folder or a project, or change its level. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Give or change the access of a member',
			},
		],
		default: 'getAll',
	},
];

const accessOperations = ['getAll', 'remove', 'set'];

export const teamAccessFields: INodeProperties[] = [
	locator('memberId', 'Member', 'searchMembers', showFor('teamAccess', ['remove', 'set'])),
	{
		displayName: 'Access To',
		name: 'element',
		type: 'options',
		options: [
			{ name: 'Bucket', value: 'bucket' },
			{ name: 'Folder', value: 'folder' },
			{ name: 'Project', value: 'project' },
		],
		default: 'bucket',
		displayOptions: { show: showFor('teamAccess', accessOperations) },
	},
	locator('bucketId', 'Bucket', 'searchBuckets', {
		...showFor('teamAccess', accessOperations),
		element: ['bucket', 'folder'],
	}),
	{
		displayName: 'Folder Path',
		name: 'folder',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'clients/acme/',
		description: 'A folder of the bucket',
		displayOptions: {
			show: { ...showFor('teamAccess', accessOperations), element: ['folder'] },
		},
	},
	locator('projectId', 'Project', 'searchProjects', {
		...showFor('teamAccess', accessOperations),
		element: ['project'],
	}),
	{ ...levelField, displayOptions: { show: showFor('teamAccess', ['set']) } },
	...paginationFields(showFor('teamAccess', ['getAll'])),
	filtersField('teamAccess', [searchFilter('Words of the name or email')]),
];

export const teamInviteOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['teamInvite'] } },
		options: [
			{
				name: 'Check Emails',
				value: 'checkEmails',
				description:
					'Check which emails an invitation would skip, and why. It sends nothing. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Check emails before inviting',
			},
			{
				name: 'Create',
				value: 'create',
				description:
					'Invite people to the team by email. Each invitation takes a seat. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Invite people to the team',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description:
					'List the invitations waiting for an answer and the recently ended ones. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Get many team invitations',
			},
			{
				name: 'Resend',
				value: 'resend',
				description:
					'Send an invitation again with a new link; the previous link stops working. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Resend a team invitation',
			},
			{
				name: 'Revoke',
				value: 'revoke',
				description:
					'Cancel an invitation; its link stops working and the seat is free again. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Revoke a team invitation',
			},
		],
		default: 'getAll',
	},
];

const inviteAccessShow = { ...showFor('teamInvite', ['create']), role: ['MEMBER', 'VIEWER'] };

export const teamInviteFields: INodeProperties[] = [
	idField('inviteId', 'Invitation ID', showFor('teamInvite', ['resend', 'revoke'])),
	{
		displayName: 'Emails',
		name: 'emails',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'ana@example.com, leo@example.com',
		description: 'Emails separated by commas, or an array from an expression',
		displayOptions: { show: showFor('teamInvite', ['checkEmails', 'create']) },
	},
	{ ...roleField, displayOptions: { show: showFor('teamInvite', ['create']) } },
	{
		displayName: 'Buckets',
		name: 'buckets',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Bucket',
		default: {},
		description: 'Whole buckets the person gets on joining',
		displayOptions: { show: inviteAccessShow },
		options: [
			{
				displayName: 'Bucket',
				name: 'bucket',
				values: [
					{ displayName: 'Bucket ID', name: 'bucketId', type: 'string', default: '' },
					levelField,
				],
			},
		],
	},
	{
		displayName: 'Folders',
		name: 'folders',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Folder',
		default: {},
		description: 'Folders the person gets on joining',
		displayOptions: { show: inviteAccessShow },
		options: [
			{
				displayName: 'Folder',
				name: 'folder',
				values: [
					{ displayName: 'Bucket ID', name: 'bucketId', type: 'string', default: '' },
					{ displayName: 'Folder Path', name: 'folder', type: 'string', default: '' },
					levelField,
				],
			},
		],
	},
	{
		displayName: 'Projects',
		name: 'projects',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Project',
		default: {},
		description: 'Projects the person gets on joining',
		displayOptions: { show: inviteAccessShow },
		options: [
			{
				displayName: 'Project',
				name: 'project',
				values: [
					levelField,
					{ displayName: 'Project ID', name: 'projectId', type: 'string', default: '' },
				],
			},
		],
	},
	...paginationFields(showFor('teamInvite', ['getAll'])),
	filtersField('teamInvite', [searchFilter('Words of the email')]),
];

export const teamMemberOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['teamMember'] } },
		options: [
			{
				name: 'Get Access',
				value: 'getAccess',
				description:
					'Get the buckets, folders and projects a member reaches. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Get the access of a member',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description:
					'List the people of the team with their role. Teams only, with a key for the whole team.',
				action: 'Get many team members',
			},
			{
				name: 'Get Removal Impact',
				value: 'getRemovalImpact',
				description:
					'See what stays in the team and what pauses when a member leaves. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Get what removing a member changes',
			},
			{
				name: 'Remove',
				value: 'remove',
				description:
					'Take a person out of the team; they are told by email. What they made stays in the team. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Remove a member from the team',
			},
			{
				name: 'Update Role',
				value: 'updateRole',
				description:
					'Change the role of a member; they are told by email. Teams only, with a key for the whole team whose creator is an owner or admin.',
				action: 'Update the role of a member',
			},
		],
		default: 'getAll',
	},
];

export const teamMemberFields: INodeProperties[] = [
	locator(
		'memberId',
		'Member',
		'searchMembers',
		showFor('teamMember', ['getAccess', 'getRemovalImpact', 'remove', 'updateRole']),
	),
	{ ...roleField, displayOptions: { show: showFor('teamMember', ['updateRole']) } },
	...paginationFields(showFor('teamMember', ['getAll'])),
	filtersField('teamMember', [
		{
			displayName: 'Order',
			name: 'order',
			type: 'options',
			options: [
				{ name: 'Ascending', value: 'asc' },
				{ name: 'Descending', value: 'desc' },
			],
			default: 'asc',
		},
		{
			displayName: 'Role',
			name: 'role',
			type: 'options',
			options: [
				{ name: 'Admin', value: 'ADMIN' },
				{ name: 'Member', value: 'MEMBER' },
				{ name: 'Owner', value: 'OWNER' },
				{ name: 'Viewer', value: 'VIEWER' },
			],
			default: 'MEMBER',
		},
		searchFilter('Words of the name or email'),
		{
			displayName: 'Sort By',
			name: 'sort',
			type: 'options',
			options: [
				{ name: 'Last Active', value: 'lastActive' },
				{ name: 'Name', value: 'name' },
				{ name: 'Role', value: 'role' },
			],
			default: 'role',
		},
	]),
];
