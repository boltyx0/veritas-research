# Installation

VERITAS runs in Claude Code. The Markdown skill uses the research tools and permissions available in your session. The optional local verifier and the standalone installation helper require Node.js 22 or newer. Both use built-in modules.

## Install from GitHub

Run these commands in your terminal to add the marketplace, install VERITAS and list your plugins.

```bash
claude plugin marketplace add boltyx0/veritas-research
claude plugin install veritas-research@veritas-local --scope user
claude plugin list
```

The GitHub repository supplies the marketplace. Its [manifest](../.claude-plugin/marketplace.json) names the marketplace `veritas-local` and the plugin `veritas-research`. User scope makes the plugin available across your local projects.

Check that the plugin is listed and enabled. Start a fresh session with `claude`, then try a research question.

```text
/veritas-research:research quick When did the first Landsat satellite launch? Cite the mission record.
```

## Update or remove the plugin

Refresh the catalog, update the plugin, and start a new session to use the updated version.

```bash
claude plugin marketplace update veritas-local
claude plugin update veritas-research@veritas-local
```

### Uninstall

```bash
claude plugin uninstall veritas-research@veritas-local
```

If you also want to remove the catalog, run `claude plugin marketplace remove veritas-local`. See the [Claude Code plugin command reference](https://code.claude.com/docs/en/plugins/cli-reference).

## Alternative installations

### Release ZIP for one session

Download `veritas-research-0.2.0-rc.3.zip` and its matching `.sha256` file from the [experimental release](https://github.com/boltyx0/veritas-research/releases/tag/v0.2.0-rc.3). Compare the archive's SHA-256 digest with the checksum file. Start Claude Code from the download directory.

```bash
claude --plugin-dir ./veritas-research-0.2.0-rc.3.zip
```

Use the same namespaced skill command as the marketplace installation. The ZIP load ends when you exit that session. [Claude Code CLI reference](https://code.claude.com/docs/en/cli-reference)

### Local repository

From the root of a checkout, load the plugin directory for one session.

```bash
claude --plugin-dir ./plugins/veritas-research
```

For a persistent install from that checkout, use the following instead of adding the GitHub marketplace. Both sources declare the same catalog name. Keep the checkout available while using the local catalog.

```bash
claude plugin marketplace add .
claude plugin install veritas-research@veritas-local --scope user
```

### Standalone skill

Copy the complete `plugins/veritas-research/skills/research` directory to `~/.claude/skills/research` for personal use or `.claude/skills/research` in the target project. This installs the research skill and its local utilities. The separate evidence reviewer ships with the plugin installation. See [Claude Code skill locations](https://code.claude.com/docs/en/skills).

You can also use the repository helper from the checkout root. This example installs the skill for your user account in either PowerShell or a POSIX shell.

```bash
node tools/standalone.mjs install "$HOME/.claude/skills"
```

For a project installation, pass the target project's skills directory in place of `"$HOME/.claude/skills"`. Inside Claude Code, invoke the standalone copy with `/research` followed by your question. To update or remove a helper-managed copy, use `update` or `remove` with the same destination. The helper reports where it kept the previous copy.

## Troubleshooting

- If the plugin command is missing, check `claude plugin list`, start a new session and use the full name `/veritas-research:research`. A standalone copy uses `/research`.
- If research cannot reach a source, check the available tools, allowed files and network permissions. A source summary alone cannot support an exact-byte quotation check.
- If a local quotation check fails, compare the stored UTF-8 text, offsets and line endings with the capture. Editing a source or claim can also invalidate an earlier review.

The rc.3 plugin installation lifecycle was tested on Windows with Claude Code 2.1.332. The earlier Linux and macOS CI results apply to portable checks for 0.1.0. See the [qualification notes](PRERELEASE.md) for the test scope.
