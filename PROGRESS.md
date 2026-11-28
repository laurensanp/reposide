# Progress: feature round 2026-11-28 (branch `feat/niche-ideas`)

Work file so the round can be resumed in a new session. Delete it before merging into main.
Status per item: todo / doing / done (verified how) / blocked (why).

User's decision (2026-11-28): build all five ideas. Rename and new GitHub presentation come later, after the user picks a design (no rename yet).

| # | Feature | Status |
|---|---|---|
| 1 | Issue to Claude: button "In Session lösen"/"Fix in a session" on an issue starts a Claude session with issue text, pictures and logs as context; the issue row shows live whether that session runs, waits or is done; the commit links back to the issue | done: the plugin API has no call to start a new session (`$.session` has no start, only `send` to an existing id), so "Fix in a session" (open issues only) sends the issue to the current session with `$.prompt.submit`, like Push. Prompt: issue + comments, local copies of pictures and attached .txt/.log files (links when a download fails), asks for `Fixes #n` in the commit. State on the issue row and detail via `turn.start`/`turn.complete` (queued, working, done, stopped), module memory. Verified: test "Fix in a session...", `claude plugin validate`. Not verified live in the app |
| 2 | Crash-report reader: logs/crash reports attached to issues or comments (latest.log, crash-*.txt, hs_err) are detected and shown collapsed: exception, first stack line from the repo's own package, player's mod versions vs the versions the repo is tested with (libs/, build files, CLAUDE.md), environment (GPU, launcher, Java, shader pack); buttons "Whole log" and "Give to Claude" | done: issue view shows one card per attached .txt/.log (GitHub attachment links, downloaded with the gh login; >2 MB read as first + last MiB) and per code block that looks like a crash report / log / stack trace / hs_err. Card: exception (or hs_err signal), first frame in the repo's package (most common `src/main/java/a/b`) or a mixin handler `$modid$`, mods the repo pins (fabric.mod.json, gradle.properties, libs/ jar names on disk, CLAUDE.md; first mention wins) with ✓ or ≠ pin, mod count, GPU/Java/launcher/OS/shader pack lines. "Whole log" opens it in the panel (first 80000 chars), "Give to Claude" prompts with the local path. Non-Minecraft text: card has only name + buttons, nothing parsed. Verified: tests/crash.test.ts (parser: crash report, latest.log, hs_err, unrelated text) and a pane test (card, both buttons), `claude plugin validate`. Not verified live in the app or on a real player log |
| 3 | Release radar in the header: latest GitHub release, next version by semver from commits since the tag (fix -> patch, feat -> minor, breaking -> major), Modrinth status and downloads when the project has a Modrinth project (public API, no token) | done: a line under the header: latest release tag (from the Releases slot), commits since it (`git log <tag>..HEAD`, local clone; hidden when the tag is not fetched), next version from `nextVersion` (heuristic, said in the code: breaking/`!:` -> major, feat/add/new/support -> minor, else patch, only docs/CI/CLAUDE.md commits -> none), Modrinth status and downloads (slug from a modrinth.com link or "Modrinth slug `x`" in README/CLAUDE.md/fabric.mod.json, cached per repo; `curl` to api.modrinth.com/v2/project/<slug> with UA `github-panel`, at most every 30 min). Verified: tests/radar.test.tsx (semver cases, header with mocked gh/git/curl), `claude plugin validate`. Not verified live in the app or against the real Modrinth API |
| 4 | Before/after pictures in PRs and commits: changed PNG/JPG/GIF/WEBP get a compare view (old vs new, slider or side by side) instead of "binary file" | todo |
| 5 | Commit provenance: each commit made in a Claude session links to that session (via a commit trailer or the session's own record); button "Ask Claude about this commit" | todo |

## Notes

- Name chosen 2026-11-28: reposide (rename after the features)

- Same style as the rest of `hooks/register.tsx`; README section "Using it" gets each feature in one line.
- Version bump when releasing: minor (1.2.2 -> 1.3.0), new features.
