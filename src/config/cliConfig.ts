import { readFileSync } from 'fs';
import { parseArgs } from 'util';

const options = {
	help: { type: 'boolean' },
	version: { type: 'boolean' },
	'wiki-key': { type: 'string' },
	'wiki-name': { type: 'string' },
	'wiki-server': { type: 'string' },
	'wiki-public-server': { type: 'string' },
	'wiki-article-path': { type: 'string' },
	'wiki-script-path': { type: 'string' },
	'wiki-read-only': { type: 'boolean' },
	'wiki-private': { type: 'boolean' },
	'wiki-token': { type: 'string' },
	'wiki-username': { type: 'string' },
	'wiki-password': { type: 'string' },
	'wiki-oauth-client-id': { type: 'string' },
	'wiki-oauth-client-secret': { type: 'string' },
	'wiki-oauth-callback-port': { type: 'string' },
	'wiki-bot': { type: 'boolean' },
} as const;

export const cliHelp = `MediaWiki MCP Server

Configure one wiki without config.json:
  --wiki-server <url>                 Wiki base URL; enables command-line mode
  --wiki-key <key>                    Wiki key (default: server host)
  --wiki-name <name>                  Site name (default: wiki key)
  --wiki-public-server <url>          Public base URL when different from server
  --wiki-article-path <path>          Article path (default: /wiki)
  --wiki-script-path <path>           Script path (default: /w; use "" for root)
  --wiki-read-only                    Refuse and hide write tools
  --wiki-private                      Require authentication for reads
  --wiki-token <token>                OAuth2 access token
  --wiki-username <name>              Bot Password username
  --wiki-password <password>          Bot Password
  --wiki-oauth-client-id <id>         OAuth2 client ID
  --wiki-oauth-client-secret <secret> Confidential OAuth2 client secret
  --wiki-oauth-callback-port <port>   OAuth2 loopback callback port
  --wiki-bot                          Mark page and entity edits as bot edits
  --help                              Show this help
  --version                           Show the package version

WIKI_OAUTH_TOKEN, WIKI_USERNAME and WIKI_PASSWORD supply credentials through
the environment when the corresponding command-line option is absent.
MCP_OAUTH2_CLIENT_ID and MCP_OAUTH2_CLIENT_SECRET remain supported.
Command-line mode configures one wiki and disables wiki-management tools.
CONFIG cannot be combined with --wiki-server. Other options retain their
existing environment-variable configuration.`;

function parseHttpUrl(value: string, option: string): URL {
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		throw new Error(`Config error: ${option} must be an absolute HTTP(S) URL`);
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new Error(`Config error: ${option} must be an absolute HTTP(S) URL`);
	}
	return url;
}

function secretFromOption(
	value: string | undefined,
	env: NodeJS.ProcessEnv,
	envName: string,
): string | undefined {
	if (value !== undefined) {
		return value;
	}
	return env[envName] === undefined ? undefined : `\${${envName}}`;
}

function callbackPort(value: string | undefined): number | undefined {
	if (value === undefined) {
		return undefined;
	}
	const port = Number(value);
	if (!Number.isInteger(port) || port < 1 || port > 65535) {
		throw new Error('Config error: --wiki-oauth-callback-port must be an integer from 1 to 65535');
	}
	return port;
}

export function parseCliConfig(
	argv: readonly string[],
	env: NodeJS.ProcessEnv,
): Record<string, unknown> | undefined {
	const { values } = parseArgs({ args: [...argv], options, allowPositionals: false });
	const hasWikiOptions = Object.entries(values).some(
		([name, value]) => name !== 'help' && name !== 'version' && value !== undefined,
	);
	const server = values['wiki-server'];
	if (server === undefined) {
		if (hasWikiOptions) {
			throw new Error(
				'Config error: --wiki-server is required when using wiki command-line options',
			);
		}
		return undefined;
	}
	if (env.CONFIG) {
		throw new Error('Config error: CONFIG cannot be combined with --wiki-server');
	}

	const serverUrl = parseHttpUrl(server, '--wiki-server');
	if (values['wiki-public-server'] !== undefined) {
		parseHttpUrl(values['wiki-public-server'], '--wiki-public-server');
	}
	const key = values['wiki-key'] ?? serverUrl.host;
	const wiki = {
		sitename: values['wiki-name'] ?? key,
		server,
		publicServer: values['wiki-public-server'],
		articlepath: values['wiki-article-path'] ?? '/wiki',
		scriptpath: values['wiki-script-path'] ?? '/w',
		readOnly: values['wiki-read-only'],
		private: values['wiki-private'],
		token: secretFromOption(values['wiki-token'], env, 'WIKI_OAUTH_TOKEN'),
		username: secretFromOption(values['wiki-username'], env, 'WIKI_USERNAME'),
		password: secretFromOption(values['wiki-password'], env, 'WIKI_PASSWORD'),
		oauth2ClientId: values['wiki-oauth-client-id'],
		oauth2ClientSecret: values['wiki-oauth-client-secret'],
		oauth2CallbackPort: callbackPort(values['wiki-oauth-callback-port']),
		bot: values['wiki-bot'],
	};

	return {
		defaultWiki: key,
		allowWikiManagement: false,
		wikis: { [key]: wiki },
	};
}

export function packageVersion(): string {
	const metadata: unknown = JSON.parse(
		readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
	);
	if (
		typeof metadata === 'object' &&
		metadata !== null &&
		'version' in metadata &&
		typeof metadata.version === 'string'
	) {
		return metadata.version;
	}
	throw new Error('Package version is missing from package.json');
}
