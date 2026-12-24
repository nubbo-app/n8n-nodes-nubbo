import type { INodeProperties } from 'n8n-workflow';

import { idField, paginationFields, showFor } from './shared';

export const accountOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get the space, plan, key and quota of the API key',
				action: 'Get the account of the API key',
			},
		],
		default: 'get',
	},
];

export const bucketOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['bucket'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'List the buckets the key reaches',
				action: 'Get many buckets',
			},
		],
		default: 'getAll',
	},
];

export const bucketFields: INodeProperties[] = [...paginationFields(showFor('bucket', ['getAll']))];

export const operationOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['operation'] } },
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				description:
					'Stop an operation that is queued or running. What was already done stays done.',
				action: 'Cancel a background operation',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get the state of an operation that runs in the background',
				action: 'Get a background operation',
			},
			{
				name: 'Wait Until Done',
				value: 'waitUntilDone',
				description:
					'Check an operation until it is done or failed, or until the maximum wait ends. Each check counts as one API request.',
				action: 'Wait until a background operation is done',
			},
		],
		default: 'get',
	},
];

export const operationFields: INodeProperties[] = [
	idField(
		'operationId',
		'Operation ID',
		showFor('operation', ['cancel', 'get', 'waitUntilDone']),
		'The operationId another action answered with',
	),
	{
		displayName: 'Maximum Wait (Minutes)',
		name: 'maxWaitMinutes',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 10,
		description:
			'When it ends, the node returns the operation as it is, with stillRunning set to true',
		displayOptions: { show: showFor('operation', ['waitUntilDone']) },
	},
	{
		displayName: 'Check Every (Seconds)',
		name: 'checkEverySeconds',
		type: 'number',
		typeOptions: { minValue: 2 },
		default: 5,
		description: 'Time between checks. Each check counts as one API request.',
		displayOptions: { show: showFor('operation', ['waitUntilDone']) },
	},
];
