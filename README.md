# <img src=".github/assets/reposide-icon.png" width="40" align="center"> reposide

*your repo, beside Claude*

A side panel in the Claude Code desktop app that shows the GitHub repository of the folder you are working in: code, commits, pull requests, issues and releases, all readable inside the panel. You can comment on issues, PRs and commits (with pictures and files), edit and delete your own comments, and the panel updates live.

Open it with `/github` (or `/reposide`), or with the GitHub button in the row above the message box (shown in git repositories).

## Requirements

- Claude Code (desktop app or terminal)
- [GitHub CLI](https://cli.github.com/) (`gh`), signed in with `gh auth login`
- `git`
- Windows for pasting pictures, the file picker and picture previews (they use PowerShell, which ships with Windows). Everything else works anywhere.

**Renamed from GitHub Panel** (2.0.0): uninstall the old plugin with `claude plugin uninstall github-panel`, then install reposide as below. Which items you have already seen starts fresh, because the plugin's storage goes with its name.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install reposide --marketplace laurensanp/reposide
```

Answer `y` to add the marketplace, then press Enter for the user scope.

From a shell:

```
claude plugin install reposide --marketplace laurensanp/reposide
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `laurensanp/reposide`, then **Add plugin**.

### Or let Claude install it

Paste this into Claude Code:

> Install the Claude Code plugin `reposide` from the marketplace `laurensanp/reposide` by running `claude plugin install reposide --marketplace laurensanp/reposide`, then tell me to open it with `/github`.

## Using it

- **Follows your work**: it shows the GitHub repository of the session's folder, and switches by itself when Claude edits files or runs commands (`cd`, `git -C`) in another GitHub repository.
- **Tabs**: Code, Commits, PRs, Issues, Releases. An orange dot with a number marks unread activity.
- **Open anything**: click an issue, PR, commit or release to read it in the panel. Click a picture to see it large.
- **Comment**: type in the box at the bottom. Enter sends, Ctrl+Enter (or Shift+Enter) starts a new line.
- **Attach**: Ctrl+V a copied picture or file, or use **+** (Upload a file, Paste from clipboard).
- **Your messages**: Edit puts the text into the message box at the bottom (➤ saves, Cancel above the box); Delete asks first.
- **Back and forward**: the back link, or mouse buttons 4 and 5 while the panel has focus.
- `/comment <text>` in Claude's own box comments on whatever is open in the panel.
- **Push** (next to the GitHub button above the message box, or the green "↑ 2 to push" in the panel's header, which reads "Push now" on hover) or `/push`: Claude commits what is left in small commits, bumps the version if the changes need one (semver), pushes, makes the GitHub release (and Modrinth, where the project's CLAUDE.md says so) and notes it in CLAUDE.md. A project's own "Releases" section in CLAUDE.md wins over the default steps. Claude asks before merging a branch into main, and stops to ask when something needs you.
- **Commit** (the orange "● 1 uncommitted" in the panel's header, "Commit now" on hover): Claude commits the changes in small commits by topic, without a version bump or push. Everything is committed except secrets and build output.
- **Fix in a session** (on an open issue): Claude gets the issue, its comments, pictures and attached logs, fixes it and commits with `Fixes #n`; the issue's row shows whether Claude is queued, working or done.
- **Crash reports**: logs and crash reports attached to an issue (or pasted in it) show as a card with the exception, the first line in the repo's own code, mod versions that differ from the ones the project uses, and the player's GPU, Java, launcher and shader pack; **Whole log** opens it, **Give to Claude** hands it over.
- **Release radar** (under the header): the latest release, how many commits came since, the version they would make (a guess from the commit messages), and the Modrinth project's status and downloads when the README or CLAUDE.md links one.
- **Before and after**: a changed picture in a commit or a pull request's Files shows the old and the new one side by side.
- **Made with Claude**: commits Claude co-authored are marked; Push, Commit and Fix add the session's id to the commit, so the commit view can name that session and **Ask that session**. **Ask Claude about this commit** hands the commit to Claude.
- The tabs always stay on one row: in a narrow panel the counts go first, then the names of the tabs that aren't open.

## What runs in the background

The panel only talks to GitHub through your own `gh` and `git`. The one exception is the release radar: when the README, CLAUDE.md or fabric.mod.json names a Modrinth project, it asks Modrinth's public API for that project's status and downloads (no login, at most every 30 minutes). It sends nothing anywhere else and stores only which items you have already seen (in Claude Code's own plugin storage).

On Windows it starts small PowerShell scripts. All of them are in [`hooks/register.tsx`](hooks/register.tsx), readable as plain text:

| Script | When it runs | What it does |
|---|---|---|
| Key watcher (`PASTE_WATCH_PS`) | While the panel is open in the desktop app; stopped when you close the panel | Every 25 ms it checks whether Ctrl+V, Ctrl/Shift+Enter or mouse buttons 4/5 (back/forward) are held down (key state only, it records no typing). Mouse buttons 4/5 go back and forward in the panel while it has focus. The app itself also uses these buttons for its own back/forward, so it may react too. On Ctrl+V while Claude is the window in front, it reads the clipboard once: copied files are passed as paths, a copied picture is saved as a PNG in `%TEMP%`. The panel uses it only when the panel itself has focus. |
| File picker (`PICK_FILES_PS`) | When you click **+ → Upload a file** | Opens the normal Windows file dialog and returns the files you chose. |
| Clipboard read (`READ_CLIP_PS`) | When you click **+ → Paste from clipboard** | Reads the clipboard once, like the watcher. |
| Old picture copy (`REV_FILE_PS`) | When a commit or PR changes a picture | Writes the picture as it was at that commit (`git show`) to `%TEMP%`, so before and after can be shown. |
| Picture shrink (`SHRINK_PS`) | When a picture is shown | Scales a picture down with Windows' own System.Drawing so it fits the panel; your original file is not changed. |

Pictures from private repositories are downloaded with your `gh` token into `%TEMP%` (files named `reposide-*`), so they can be shown in the panel.

## License

MIT
