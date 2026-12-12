# Releasing

How to cut a new release of this fork. Maintainers only.

## 1. Review the CHANGELOG

[CHANGELOG.md](../CHANGELOG.md) accumulates entries under `## [Unreleased]`. Before tagging, review that section. The entries become the GitHub Release body.

## 2. Create a release with `npm version`

```sh
npm version 0.25.0-cli.1
```

The version hooks run the full preflight, update the distribution manifests, promote the Unreleased changelog section, and create the release commit and tag. Use the next appropriate version for subsequent releases.

## 3. Push to GitHub

```sh
git push origin master --follow-tags
```

The tag triggers the Release workflow. It runs the full preflight on Ubuntu and creates a [GitHub Release](https://github.com/ljq29/MediaWiki-MCP-Server/releases) containing:

- The `npm pack` tarball (`.tgz`).
- The MCP Bundle (`.mcpb`).

The workflow does not publish to npm or the MCP Registry. To publish the tarball to npm separately, authenticate with an npm account that can publish the `@ljq29` scope, then run:

```sh
npm publish --access public
```

Before publishing an install channel, test the exact packed artifact rather than the working tree:

```sh
npm pack
npx ./ljq29-mediawiki-mcp-server-<version>.tgz --version
```
