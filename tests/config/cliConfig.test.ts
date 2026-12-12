import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfigFromFile } from '../../src/config/loadConfig.ts';
import { cliHelp, packageVersion, parseCliConfig } from '../../src/config/cliConfig.ts';

const originalArgv = process.argv;

function normalizedCliConfig(argv: readonly string[], env: NodeJS.ProcessEnv = {}): unknown {
	return JSON.parse(JSON.stringify(parseCliConfig(argv, env)));
}

afterEach(() => {
	process.argv = originalArgv;
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe('parseCliConfig', () => {
	it('leaves file-based configuration in charge without wiki options', () => {
		expect(parseCliConfig([], {})).toBeUndefined();
		expect(parseCliConfig(['--help'], {})).toBeUndefined();
		expect(parseCliConfig(['--version'], {})).toBeUndefined();
	});

	it('builds one wiki with defaults and preserves an empty script path', () => {
		expect(
			normalizedCliConfig([
				'--wiki-server',
				'https://mediawiki.example.org',
				'--wiki-script-path',
				'',
				'--wiki-read-only',
			]),
		).toEqual({
			defaultWiki: 'mediawiki.example.org',
			allowWikiManagement: false,
			wikis: {
				'mediawiki.example.org': {
					sitename: 'mediawiki.example.org',
					server: 'https://mediawiki.example.org',
					articlepath: '/wiki',
					scriptpath: '',
					readOnly: true,
				},
			},
		});
	});

	it('accepts connection, authentication and edit settings', () => {
		expect(
			normalizedCliConfig([
				'--wiki-server',
				'http://mediawiki:8080',
				'--wiki-key',
				'internal',
				'--wiki-name',
				'Internal Wiki',
				'--wiki-public-server',
				'https://wiki.example.org',
				'--wiki-article-path',
				'/articles',
				'--wiki-script-path',
				'/mw',
				'--wiki-private',
				'--wiki-token',
				'token-value',
				'--wiki-username',
				'Bot@cli',
				'--wiki-password',
				'password-value',
				'--wiki-oauth-client-id',
				'client-id',
				'--wiki-oauth-client-secret',
				'client-secret',
				'--wiki-oauth-callback-port',
				'53117',
				'--wiki-bot',
			]),
		).toMatchObject({
			defaultWiki: 'internal',
			wikis: {
				internal: {
					sitename: 'Internal Wiki',
					server: 'http://mediawiki:8080',
					publicServer: 'https://wiki.example.org',
					articlepath: '/articles',
					scriptpath: '/mw',
					private: true,
					token: 'token-value',
					username: 'Bot@cli',
					password: 'password-value',
					oauth2ClientId: 'client-id',
					oauth2ClientSecret: 'client-secret',
					oauth2CallbackPort: 53117,
					bot: true,
				},
			},
		});
	});

	it('uses environment-backed secrets when credential options are absent', () => {
		const env = {
			WIKI_OAUTH_TOKEN: 'token-value',
			WIKI_USERNAME: 'Bot@env',
			WIKI_PASSWORD: 'password-value',
		};
		expect(normalizedCliConfig(['--wiki-server', 'https://wiki.example.org'], env)).toMatchObject({
			wikis: {
				'wiki.example.org': {
					token: '${WIKI_OAUTH_TOKEN}',
					username: '${WIKI_USERNAME}',
					password: '${WIKI_PASSWORD}',
				},
			},
		});
	});

	it('requires --wiki-server when another wiki option is present', () => {
		expect(() => parseCliConfig(['--wiki-read-only'], {})).toThrow('--wiki-server is required');
	});

	it('refuses to combine CONFIG with command-line mode', () => {
		expect(() =>
			parseCliConfig(['--wiki-server', 'https://wiki.example.org'], {
				CONFIG: 'config.json',
			}),
		).toThrow('CONFIG cannot be combined');
	});

	it.each(['relative', 'file:///tmp/wiki'])('rejects invalid server URL %j', (server) => {
		expect(() => parseCliConfig(['--wiki-server', server], {})).toThrow(
			'--wiki-server must be an absolute HTTP(S) URL',
		);
	});

	it('rejects an invalid public server URL', () => {
		expect(() =>
			parseCliConfig(
				['--wiki-server', 'https://wiki.example.org', '--wiki-public-server', 'not-a-url'],
				{},
			),
		).toThrow('--wiki-public-server must be an absolute HTTP(S) URL');
	});

	it.each(['0', '65536', '1.5', 'abc'])('rejects callback port %j', (port) => {
		expect(() =>
			parseCliConfig(
				['--wiki-server', 'https://wiki.example.org', '--wiki-oauth-callback-port', port],
				{},
			),
		).toThrow('--wiki-oauth-callback-port');
	});
});

describe('command-line configuration loading', () => {
	it('starts without a config file and resolves environment credentials', () => {
		process.argv = [
			'node',
			'mediawiki-mcp-server',
			'--wiki-server',
			'https://mediawiki.example.org',
			'--wiki-script-path',
			'',
			'--wiki-read-only',
		];
		vi.stubEnv('CONFIG', '');
		vi.stubEnv('WIKI_USERNAME', 'Bot@env');
		vi.stubEnv('WIKI_PASSWORD', 'resolved-password');
		vi.stubEnv('MCP_UPLOAD_DIRS', '');

		expect(loadConfigFromFile()).toMatchObject({
			defaultWiki: 'mediawiki.example.org',
			allowWikiManagement: false,
			uploadDirs: [],
			wikis: {
				'mediawiki.example.org': {
					server: 'https://mediawiki.example.org',
					scriptpath: '',
					readOnly: true,
					username: 'Bot@env',
					password: 'resolved-password',
				},
			},
		});
	});
});

describe('command-line information', () => {
	it('documents command-line mode', () => {
		expect(cliHelp).toContain('--wiki-server');
		expect(cliHelp).toContain('WIKI_PASSWORD');
	});

	it('reads the package version', () => {
		expect(packageVersion()).toMatch(/^\d+\.\d+\.\d+/);
	});
});
