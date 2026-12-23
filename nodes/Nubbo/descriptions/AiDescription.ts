import type { INodeProperties } from 'n8n-workflow';

import { idField, locator, showFor } from './shared';

const LANGUAGES = [
	'Basque',
	'Bulgarian',
	'Catalan',
	'Chinese (Simplified)',
	'Chinese (Traditional)',
	'Croatian',
	'Czech',
	'Danish',
	'Dutch',
	'English',
	'Estonian',
	'Finnish',
	'French',
	'Galician',
	'German',
	'Greek',
	'Hindi',
	'Hungarian',
	'Indonesian',
	'Italian',
	'Japanese',
	'Korean',
	'Latvian',
	'Lithuanian',
	'Norwegian',
	'Polish',
	'Portuguese (Brazil)',
	'Portuguese (Portugal)',
	'Romanian',
	'Russian',
	'Slovak',
	'Slovenian',
	'Spanish',
	'Swedish',
	'Thai',
	'Turkish',
	'Ukrainian',
	'Vietnamese',
];

const languageOptions = LANGUAGES.map((language) => ({ name: language, value: language }));

export const aiOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['ai'] } },
		options: [
			{
				name: 'Ask Folder',
				value: 'askFolder',
				description:
					'Answer a question from the files of a folder, naming the files it used. Needs Nubbo AI on and allowed for this API key, and uses AI credits.',
				action: 'Ask a question about a folder',
			},
			{
				name: 'Get Credits',
				value: 'getCredits',
				description:
					'Get the AI credits left in the space. Needs a key that is allowed to use Nubbo AI.',
				action: 'Get the AI credits',
			},
			{
				name: 'Get Document',
				value: 'getDocument',
				description:
					'Get an AI document and the ID of its Markdown file. Needs a key that is allowed to use Nubbo AI.',
				action: 'Get an AI document',
			},
			{
				name: 'Process File',
				value: 'processFile',
				description:
					'Summarize, translate, extract, transcribe or rewrite a file and get the result; the file does not change. Needs Nubbo AI on and allowed for this API key, and uses AI credits.',
				action: 'Process a file with AI',
			},
			{
				name: 'Write Document',
				value: 'writeDocument',
				description:
					'Read files and folders and write a new Markdown document in a folder. It runs in the background and returns an operation ID. Needs Nubbo AI on and allowed for this API key, and uses AI credits.',
				action: 'Write an AI document',
			},
		],
		default: 'processFile',
	},
];

const processShow = showFor('ai', ['processFile']);
const documentShow = showFor('ai', ['writeDocument']);

export const aiFields: INodeProperties[] = [
	idField('fileId', 'File ID', processShow, 'The ID of the file'),
	{
		displayName: 'AI Action',
		name: 'aiAction',
		type: 'options',
		options: [
			{ name: 'Alt Text', value: 'alt_text', description: 'Describe an image' },
			{
				name: 'Expand',
				value: 'expand',
				description: 'Make a text file longer; Pro and Teams plans',
			},
			{
				name: 'Extract',
				value: 'extract',
				description: 'Pull data out of a text, PDF or Word file',
			},
			{
				name: 'Proofread',
				value: 'proofread',
				description: 'Correct a text file; Pro and Teams plans',
			},
			{
				name: 'Rewrite',
				value: 'rewrite',
				description: 'Rewrite a text file; Pro and Teams plans',
			},
			{
				name: 'Shorten',
				value: 'shorten',
				description: 'Make a text file shorter; Pro and Teams plans',
			},
			{
				name: 'Summarize',
				value: 'summary',
				description: 'Summarize a text, PDF or Word file',
			},
			{
				name: 'Tags',
				value: 'tags',
				description: 'Suggest tags for an image or a text, PDF or Word file',
			},
			{
				name: 'Transcribe',
				value: 'ocr',
				description: 'Read the text of an image or of the first 10 pages of a PDF',
			},
			{
				name: 'Translate',
				value: 'translate',
				description: 'Translate a text, PDF or Word file',
			},
		],
		default: 'summary',
		displayOptions: { show: processShow },
	},
	{
		displayName: 'What to Extract',
		name: 'preset',
		type: 'options',
		options: [
			{ name: 'Amounts', value: 'amounts' },
			{ name: 'Contacts', value: 'contacts' },
			{ name: 'Custom', value: '', description: 'Say what in Instruction' },
			{ name: 'Dates', value: 'dates' },
			{ name: 'Identifiers', value: 'identifiers' },
			{ name: 'Invoice', value: 'invoice' },
			{ name: 'Key Data', value: 'key_data', description: 'The result is JSON' },
			{ name: 'Tables', value: 'table' },
		],
		default: '',
		description: 'Every choice but Custom and Key Data gives CSV',
		displayOptions: { show: { ...processShow, aiAction: ['extract'] } },
	},
	{
		displayName: 'Instruction',
		name: 'instruction',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		placeholder: 'List every product with its price',
		description: 'What to extract, in your own words; empty lets Nubbo AI choose',
		displayOptions: { show: { ...processShow, aiAction: ['extract'], preset: [''] } },
	},
	{
		displayName: 'Language',
		name: 'language',
		type: 'options',
		options: languageOptions,
		default: 'English',
		description: 'The language to translate into',
		displayOptions: { show: { ...processShow, aiAction: ['translate'] } },
	},

	locator('bucketId', 'Bucket', 'searchBuckets', showFor('ai', ['askFolder'])),
	{
		displayName: 'Folder Path',
		name: 'folderPath',
		type: 'string',
		default: '',
		placeholder: 'contracts/2026/',
		description: 'The folder to ask about; empty for the root of the bucket',
		displayOptions: { show: showFor('ai', ['askFolder']) },
	},
	{
		displayName: 'Question',
		name: 'question',
		type: 'string',
		typeOptions: { rows: 2 },
		required: true,
		default: '',
		placeholder: 'Which contracts end before March?',
		displayOptions: { show: showFor('ai', ['askFolder']) },
	},

	{
		displayName: 'Kind',
		name: 'documentKind',
		type: 'options',
		options: [
			{
				name: 'Analyze',
				value: 'analyze',
				description: 'Answer a question about the files, or summarize them',
			},
			{
				name: 'Generate',
				value: 'generate',
				description: 'Write a new document from the files; Pro and Teams plans',
			},
		],
		default: 'analyze',
		displayOptions: { show: documentShow },
	},
	{
		displayName: 'File IDs',
		name: 'fileIds',
		type: 'string',
		required: true,
		default: '',
		placeholder: '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a61, 0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a62',
		description:
			'IDs of the files or folders to read, separated by commas, or an array from an expression. A folder counts with every file inside it.',
		displayOptions: { show: documentShow },
	},
	{
		displayName: 'Question',
		name: 'question',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		placeholder: 'What changed between these two contracts?',
		description: 'What to answer; empty writes a summary',
		displayOptions: { show: { ...documentShow, documentKind: ['analyze'] } },
	},
	{
		displayName: 'Template',
		name: 'template',
		type: 'options',
		options: [
			{ name: 'Brief', value: 'brief' },
			{ name: 'Delivery Email', value: 'delivery_email' },
			{ name: 'Gallery Welcome', value: 'gallery_welcome' },
			{ name: 'Minutes', value: 'minutes' },
			{ name: 'None', value: '' },
			{ name: 'Proposal', value: 'proposal' },
			{ name: 'Report', value: 'report' },
		],
		default: '',
		description: 'A template of Nubbo. Set a template, a template ID or an instruction.',
		displayOptions: { show: { ...documentShow, documentKind: ['generate'] } },
	},
	{
		displayName: 'Template ID',
		name: 'templateId',
		type: 'string',
		default: '',
		placeholder: '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a60',
		description: 'A template saved in the space',
		displayOptions: { show: { ...documentShow, documentKind: ['generate'] } },
	},
	{
		displayName: 'Instruction',
		name: 'instruction',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		placeholder: 'Write a one-page brief for the board',
		description: 'What to write',
		displayOptions: { show: { ...documentShow, documentKind: ['generate'] } },
	},
	locator('destinationBucketId', 'Destination Bucket', 'searchBuckets', documentShow),
	{
		displayName: 'Destination Folder',
		name: 'destinationPath',
		type: 'string',
		default: '',
		placeholder: 'reports/',
		description: 'The folder the document is written to; empty for the root of the bucket',
		displayOptions: { show: documentShow },
	},
	{
		displayName: 'Options',
		name: 'documentOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: documentShow },
		options: [
			{
				displayName: 'Document Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'Without the extension; Nubbo picks one when it is left out',
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'options',
				options: languageOptions,
				default: 'English',
				description:
					'The language to write in; the one of the person who created the key when it is left out',
			},
			{
				displayName: 'Time Zone',
				name: 'timezone',
				type: 'string',
				default: '',
				placeholder: 'Europe/Madrid',
				description: 'The time zone of the dates in the document',
			},
		],
	},

	idField(
		'documentId',
		'Document ID',
		showFor('ai', ['getDocument']),
		'The documentId of the finished operation',
	),
];
