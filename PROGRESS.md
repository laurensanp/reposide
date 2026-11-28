# Progress: feature round 2026-11-28 (branch `feat/niche-ideas`)

Work file so the round can be resumed in a new session. Delete it before merging into main.
Status per item: todo / doing / done (verified how) / blocked (why).

User's decision (2026-11-28): build all five ideas. Rename and new GitHub presentation come later, after the user picks a design (no rename yet).

| # | Feature | Status |
|---|---|---|
| 1 | Issue to Claude: button "In Session lösen"/"Fix in a session" on an issue starts a Claude session with issue text, pictures and logs as context; the issue row shows live whether that session runs, waits or is done; the commit links back to the issue | done: the plugin API has no call to start a new session (`$.session` has no start, only `send` to an existing id), so "Fix in a session" (open issues only) sends the issue to the current session with `$.prompt.submit`, like Push. Prompt: issue + comments, local copies of pictures and attached .txt/.log files (links when a download fails), asks for `Fixes #n` in the commit. State on the issue row and detail via `turn.start`/`turn.complete` (queued, working, done, stopped), module memory. Verified: test "Fix in a session...", `claude plugin validate`. Not verified live in the app |
| 2 | Crash-report reader: logs/crash reports attached to issues or comments (latest.log, crash-*.txt, hs_err) are detected and shown collapsed: exception, first stack line from the repo's own package, player's mod versions vs the versions the repo is tested with (libs/, build files, CLAUDE.md), environment (GPU, launcher, Java, shader pack); buttons "Whole log" and "Give to Claude" | todo |
| 3 | Release radar in the header: latest GitHub release, next version by semver from commits since the tag (fix -> patch, feat -> minor, breaking -> major), Modrinth status and downloads when the project has a Modrinth project (public API, no token) | todo |
| 4 | Before/after pictures in PRs and commits: changed PNG/JPG/GIF/WEBP get a compare view (old vs new, slider or side by side) instead of "binary file" | todo |
| 5 | Commit provenance: each commit made in a Claude session links to that session (via a commit trailer or the session's own record); button "Ask Claude about this commit" | todo |

## Notes

- Same style as the rest of `hooks/register.tsx`; README section "Using it" gets each feature in one line.
- Version bump when releasing: minor (1.2.2 -> 1.3.0), new features.
