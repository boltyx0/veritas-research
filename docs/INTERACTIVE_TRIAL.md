# Trying VERITAS on ordinary research

Use a neutral working directory with the same source material, project instructions and tool permissions for both sessions. Keep VERITAS disabled in persistent settings and load it only for the treatment. Choose one exact model ID available to your account, confirm it in each session, and record the CLI version, date, elapsed time and available usage. A model alias that resolves differently invalidates the pair.

```powershell
$Model = Read-Host 'Exact available model ID'
$Plugin = (Resolve-Path .\dist\veritas-research-0.2.0-rc.3.zip).Path
claude --model $Model
# Exit the first session before starting the second.
claude --model $Model --plugin-dir "$Plugin"
```

For a downloaded ZIP, set `$Plugin` to its actual location. Start fresh sessions for **each** pair. Give vanilla the exact question below. In the plugin session invoke `/veritas-research:research` followed by the same question. To study natural activation separately, omit the slash command and record whether invocation was observed. Alternate which arm runs first. Keep evidence access, time cutoff and permission decisions comparable.

1. **Science.** Using the original SPRINT trial report, who was studied, how did intensive blood-pressure treatment affect the prespecified primary outcome, and which patients would require extrapolation? Give the effect measure and its interval.
2. **Economics.** Using the original U.S. BLS release for June 2024 CPI, how did all-items and core CPI change over one month and twelve months? Identify seasonal adjustment before comparing the figures.
3. **Software.** For a team migrating from CPython 3.12 to 3.13, will existing CPU-bound Python threads run in parallel by default? Use versioned documentation and explain which build and extension conditions matter.
4. **Regulation.** In the EU AI Act as originally published, when did the regulation enter into force and when did the prohibited-practices provisions begin to apply? Cite the controlling articles and show the date calculation.
5. **History.** Did the Emancipation Proclamation of January 1, 1863 free every enslaved person in the United States that day? Compare its operative text with the Thirteenth Amendment and identify the scope and timing of each.

Before reading the answers, list the facets requested in each question. Save each answer verbatim, replace arm names with random labels and have a reader open each material citation. Count supported and unsupported claims, record missing facets, and note whether uncertainty or a qualification changes the practical conclusion. Score usefulness from 0 (unusable) to 4 (fully answers the question with appropriate qualifications). Report each pair, its latency and any differences in accessible sources. This is a practical user trial. The preregistered benchmark has separate inputs, isolation and scoring rules.
