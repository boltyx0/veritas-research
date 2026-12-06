# Install, update and remove

Use a reviewed local checkout. Commands here use repository-root paths unless stated otherwise. Claude Code 2.1.332 was tested on Windows. Check `claude --version`, `claude plugin --help` and `claude plugin validate --help` on another host. The skill itself is Markdown. Its optional mechanical checks require Node.js 22 or newer. There is no npm install step. [Official skills locations](https://code.claude.com/docs/en/skills) · [Plugin reference](https://code.claude.com/docs/en/plugins-reference)

### Session-local plugin

```sh
claude plugin validate --strict ./plugins/veritas-research
claude --plugin-dir ./plugins/veritas-research
```

Enter `/veritas-research:research quick QUESTION` inside the session. Restart without the flag to stop loading that copy. The optional reviewer is `veritas-research:evidence-reviewer`.

### Local marketplace

```sh
claude plugin validate --strict .claude-plugin/marketplace.json
claude plugin marketplace add .
claude plugin install veritas-research@veritas-local
claude plugin details veritas-research@veritas-local
```

Start a new session. Local source paths must stay available. To refresh or remove this distribution:

```sh
claude plugin marketplace update veritas-local
claude plugin update veritas-research@veritas-local
claude plugin uninstall veritas-research@veritas-local
claude plugin marketplace remove veritas-local
```

This repository has no published marketplace address. A local folder-backed installation may report it is already current and that edits appear after restart or `/reload-plugins`. [Official marketplace guide](https://code.claude.com/docs/en/plugin-marketplaces)

### Standalone user or project skill

Copy the entire `plugins/veritas-research/skills/research` directory into the chosen Claude skills directory. The bundled helper performs that copy, rejects an existing name and retains backups on explicit update or removal. These are repository utility commands. The destination layout is native to Claude Code.

PowerShell user installation:

```powershell
node tools/standalone.mjs install "$HOME/.claude/skills"
```

POSIX user installation:

```sh
node tools/standalone.mjs install "$HOME/.claude/skills"
```

Project installation from this checkout, using a path to the intended project:

```sh
node tools/standalone.mjs install "../my-project/.claude/skills"
```

For an install into this repository itself, use `.claude/skills` as the destination. Open the target project and invoke `/research audit QUESTION`. To update or remove a helper-managed installation, use `update` or `remove` with the same directory argument. The helper prints where it moved the previous copy. Keep that directory until any local edits have been recovered. A manual copy can be moved out of the skills directory manually. Installing only the standalone directory omits the plugin reviewer. Use a separately authorized review invocation when available.

### Diagnose discovery and execution

- **Command missing.** Check the command palette or `/skills`, restart, and use the namespaced form for plugin installations. Confirm the installed inventory with `claude plugin details veritas-research@veritas-local`. Minimal or restricted settings can suppress discovery. In this environment bare-mode probes omitted ordinary standalone skills from the advertised inventory. Normal clean sessions advertised them.
- **Different skill named research.** Select the namespaced plugin. The standalone helper leaves an existing directory in place. Choose one installation method per scope to simplify selection.
- **Missing Node or shell permission.** Use the research instructions, describe the mechanical checks as unavailable, and retain any requirement for strict export. Run the verifier separately in an authorized environment. Native web summaries alone cannot pass an exact-byte check.
- **Permission or cost limit.** Record the failed action and the resulting evidence gap. A blocked separate review may become a labeled self-review. A strict DEEP export then remains degraded.
- **Unexpected digest or quote failure.** Compare exact capture bytes, BOM, UTF-8 decoding, newline conventions, offsets, extraction method and review digest. Regenerate the review after source or claim edits. Redirections from Windows PowerShell 5 may add a BOM or use UTF-16. Write JSON and captures as UTF-8 without a BOM.
- **Unfinished install.** After a crash, inspect the temporary stage, previous backup and `.veritas-research-install.lock` under the selected parent. Restore the prior directory if needed. Only remove a stale lock after confirming no installer is running.

The reproducible probes `node tools/install-smoke.mjs` and `node tools/discovery.mjs` use temporary configurations. The latter records actual session inventory and deliberately blocks model service access. Inventory does not measure natural-language selection accuracy.

On Windows the 0.2.0-rc.1 candidate passed strict native manifest validation, local marketplace installation, inventory, a same-version update check and uninstall using Claude Code 2.1.332. Session discovery exposed the command for the plugin directory, ZIP, standalone user and standalone project forms. The 0.1.0 hosted Ubuntu/macOS/Windows matrix tested portable checks with Node 22 and 24. The rc.3 Windows installation lifecycle passed. Native rc.3 model execution and qualification on additional platforms remain pending. [Candidate results](PRERELEASE.md) · [Baseline CI](https://github.com/boltyx0/veritas-research/actions/runs/47620404062)
