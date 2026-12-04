import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'reposide', component: 'Pane', requestId: 'reposide',
  props: { title: 'GitHub', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const REPO = {
  url: 'https://github.com/o/r', owner: { login: 'o' }, name: 'r', description: 'desc', stargazerCount: 3, forkCount: 1,
  languages: { totalSize: 10, edges: [{ size: 9, node: { name: 'Java', color: '#b07219' } }, { size: 1, node: { name: 'GLSL', color: '#5686a5' } }] },
  openIssues: { totalCount: 1 }, openPrs: { totalCount: 1 }, releases: { totalCount: 10 },
  issues: { nodes: [{ number: 3, comments: { totalCount: 1 } }] },
  pullRequests: { nodes: [{ number: 4, comments: { totalCount: 0 }, reviews: { totalCount: 0 } }] },
}
const PR = { number: 4, title: 'Fix interop', state: 'OPEN', isDraft: false, additions: 5, deletions: 2, labels: [], comments: [], author: { login: 'x' }, updatedAt: '2026-11-17T00:00:00Z' }
const ISSUE = { number: 3, title: 'Crash on join', state: 'OPEN', author: { login: 'y' }, updatedAt: '2026-11-17T00:00:00Z', labels: [], comments: [{}] }
const ISSUE_VIEW = { ...ISSUE, body: 'It crashes, see #4', createdAt: '2026-11-16T00:00:00Z', comments: [{ author: { login: 'o' }, body: 'Fixed in 0.5.0', createdAt: '2026-11-17T00:00:00Z', url: 'https://github.com/o/r/issues/3#issuecomment-777' }] }

const OUT: [RegExp, string][] = [
  [/^gh api graphql/, JSON.stringify({ data: { repository: REPO } })],
  [/^git status/, ['## main...origin/main [ahead 2]', ' M a.txt', ''].join('\n')],
  [/^git rev-list/, '42'],
  [/^git log -1/, ['abc1234', 'abc1234ff', 'last msg', 'me', '2026-11-17T00:00:00Z'].join('\t')],
  [/^git ls-tree/, ['040000 tree a\tmod', '100644 blob b\tREADME.md', ''].join('\n')],
  [/^git show/, '# Hello readme'],
  [/^gh pr list/, JSON.stringify([PR])],
  [/^gh issue list/, JSON.stringify([ISSUE])],
  [/^gh issue view 3/, JSON.stringify(ISSUE_VIEW)],
  [/stargazers/, JSON.stringify([{ starred_at: '2026-11-10T00:00:00Z', user: { login: 'alice', html_url: 'https://github.com/alice' } }])],
  [/-q \.default_branch/, 'main'],
  [/\/compare\/main\.\.\.bob:r:main/, JSON.stringify({ ahead_by: 1, behind_by: 3, commits: [{ sha: 'f00dbeef00', html_url: 'https://github.com/bob/r/commit/f00dbeef00', author: { login: 'bob' }, commit: { message: 'Faster chunk upload\n\nbody', author: { date: '2026-11-13T00:00:00Z' } } }],
    files: [{ filename: 'src/Upload.java', patch: '@@ -1 +1 @@\n-old\n+new' }] })],
  [/\/forks\?/, JSON.stringify([{ full_name: 'bob/r', owner: { login: 'bob' }, html_url: 'https://github.com/bob/r', stargazers_count: 2, created_at: '2026-11-12T00:00:00Z' }])],
  [/^gh api repos\/\{owner\}\/\{repo\}\/issues\/3\/timeline/, JSON.stringify([{ event: 'labeled', actor: { login: 'o' }, created_at: '2026-11-16T12:00:00Z', label: { name: 'bug', color: 'd73a4a' } }])],
  [/^gh pr view 4/, JSON.stringify({ ...PR, state: 'CLOSED', body: 'Interop fixes', createdAt: '2026-11-16T00:00:00Z', reviews: [], files: [], commits: [], baseRefName: 'main', headRefName: 'fix', isCrossRepository: true, headRepositoryOwner: { login: 'x' },
    comments: [{ author: { login: 'o' }, body: 'Thanks, most of it went in', createdAt: '2026-11-22T15:31:20Z', url: 'https://github.com/o/r/pull/4#issuecomment-888' }] })],
  [/^git log/, ['abc1234', 'abc1234ff', '2026-11-17T00:00:00Z', 'me', '', 'VIRIS 0.5.0'].join('\t')],
]

test('tabs draw, an issue opens inside the panel', async ($, on) => {
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get((e as any).key) }))
  on('store.set', (_, e) => (store.set((e as any).key, (e as any).value), { value: undefined }))
  const sent: { cmd: string; stdin?: string }[] = []
  const filled: string[] = []
  on('clock.after', () => ({ value: undefined }))
  on('ui.scroll', () => ({}))
  on('prompt.fill', (_, e) => (filled.push((e as any).text), { isFilled: true, cursor: 0 }))
  on('fs.stat', () => ({ value: { kind: 'file', size: 2048, mtimeMs: 0, isLink: false } }))
  on('fs.read', () => ({ value: { base64: 'iVBORw0KGgo=' } }))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    if (cmd.includes('OpenFileDialog')) return { value: { exitCode: 0, stdout: JSON.stringify(['C:/Temp/picked.png']), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    if (cmd === 'gh api user -q .login') return { value: { exitCode: 0, stdout: 'o', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    if (/^gh issue (comment|close|reopen)|^gh api --method (PATCH|DELETE)/.test(cmd)) {
      sent.push({ cmd, stdin: (e as any).stdin ?? (e as any).init?.stdin })
      return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    // Data lands in the background: look again until it is drawn.
    const seen = async (q: any) => {
      for (let i = 0; i < 50; i++) {
        const hit = await ui.find(q)
        if (hit) return hit
        await new Promise(r => setTimeout(r, 10))
      }
      return undefined
    }
    const pressWhenDrawn = async (q: any) => { await seen({ key: q.key }); await ui.press(q) }
    expect(await seen({ type: 'Text', text: /desc/ }), 'check 1').toBeDefined()
    expect(await seen({ type: 'Text', text: /90%/ }), 'check 2').toBeDefined()
    expect(await seen({ key: 'f:mod' }), 'check 3').toBeDefined()
    expect(await seen({ type: 'Text', text: /1 uncommitted/ }), 'check 4').toBeDefined()
    expect(await seen({ type: 'Text', text: /↑ 2/ }), 'check 5').toBeDefined()
    // Stars and forks open the people behind them.
    await pressWhenDrawn({ key: 'fact:stars' })
    expect(await seen({ type: 'Text', text: /alice/ }), 'a stargazer').toBeDefined()
    await pressWhenDrawn({ key: 'back' })
    await pressWhenDrawn({ key: 'fact:forks' })
    expect(await seen({ type: 'Text', text: /bob\/r/ }), 'a fork').toBeDefined()
    await pressWhenDrawn({ key: 'who:https://github.com/bob/r' })
    expect(await seen({ type: 'Text', text: /1 ahead/ }), 'fork compare').toBeDefined()
    expect(await seen({ type: 'Text', text: /Faster chunk upload/ }), 'fork commit').toBeDefined()
    expect(await seen({ type: 'Text', text: /src\/Upload\.java/ }), 'fork file').toBeDefined()
    await pressWhenDrawn({ key: 'back' })
    await pressWhenDrawn({ key: 'back' })
    await pressWhenDrawn({ key: 'tab:prs' })
    expect(await seen({ type: 'Text', text: /#4/ }), 'check 6').toBeDefined()
    expect(await seen({ type: 'Text', text: /\+5/ }), 'check 7').toBeDefined()
    // Your reply on a closed PR shows in its conversation.
    await pressWhenDrawn({ key: 'open:pr#4' })
    expect(await seen({ text: /most of it went in/ }), 'reply on a PR').toBeDefined()
    await pressWhenDrawn({ key: 'back' })
    await pressWhenDrawn({ key: 'tab:issues' })
    await pressWhenDrawn({ key: 'open:issue#3' })
    expect(await seen({ type: 'Text', text: /Crash on join/ }), 'check 8').toBeDefined()
    expect(await seen({ type: 'Text', text: /opened this/ }), 'check 9').toBeDefined()
    expect(await seen({ type: 'Text', text: /added/ }), 'a label event').toBeDefined()
    if (surface === 'desktop') {
      // Writing a comment sends it through gh with the text on stdin, then the box empties.
      await seen({ key: 'compose:issue|3' })
      // Enter in the desktop field types a line break: that sends, without the break.
      const beforeEnter = sent.length
      await ui.input({ key: 'compose:issue|3', text: 'Hello', kind: 'change' })
      await ui.input({ key: 'compose:issue|3', text: 'Hello\n', kind: 'change' })
      for (let i = 0; i < 50 && !sent.slice(beforeEnter).some(x => x.cmd.startsWith('gh issue comment 3')); i++) await new Promise(r => setTimeout(r, 10))
      expect(sent.slice(beforeEnter).find(x => x.cmd.startsWith('gh issue comment 3'))?.stdin, 'Enter sends').toBe('Hello')
      // ＋ opens the menu; Upload a file runs the file picker and attaches what it returns.
      await pressWhenDrawn({ key: 'add:issue|3' })
      expect(await seen({ key: 'menu:issue|3:upload' }), 'menu').toBeDefined()
      await pressWhenDrawn({ key: 'menu:issue|3:upload' })
      expect(await seen({ key: 'unattach:issue|3:picked.png' }), 'picked file').toBeDefined()
      // The menu has no "Enter a file path" any more.
      await pressWhenDrawn({ key: 'add:issue|3' })
      expect(await seen({ key: 'menu:issue|3:clipboard' }), 'menu open').toBeDefined()
      expect(await ui.find({ key: 'menu:issue|3:link' }), 'no path option').toBeUndefined()
      await pressWhenDrawn({ key: 'add:issue|3' })
      // Every message has Copy, since panel text cannot be selected.
      expect(await seen({ type: 'Text', text: /⎘ Copy/ }), 'copy button').toBeDefined()
      // Your own message: Edit saves through the API, Delete asks first, then deletes.
      await pressWhenDrawn({ key: 'edit:ic:777:open' })
      await seen({ key: 'edit:ic:777' })
      await ui.input({ key: 'edit:ic:777', text: 'Fixed in 0.5.1' })
      for (let i = 0; i < 50 && !sent.some(x => x.cmd.includes('PATCH')); i++) await new Promise(r => setTimeout(r, 10))
      const patch = sent.find(x => x.cmd.includes('PATCH'))
      expect(patch?.cmd, 'edit call').toContain('repos/{owner}/{repo}/issues/comments/777')
      expect(patch?.stdin, 'edited text').toBe('Fixed in 0.5.1')
      await pressWhenDrawn({ key: 'delete:ic:777' })
      await pressWhenDrawn({ key: 'deleteyes:ic:777' })
      for (let i = 0; i < 50 && !sent.some(x => x.cmd.includes('DELETE')); i++) await new Promise(r => setTimeout(r, 10))
      expect(sent.some(x => x.cmd === 'gh api --method DELETE repos/{owner}/{repo}/issues/comments/777'), 'delete call').toBe(true)
      await ui.input({ key: 'compose:issue|3', text: 'Thanks, fixed in 0.5.0' })
      for (let i = 0; i < 50 && !sent.length; i++) await new Promise(r => setTimeout(r, 10))
      expect([...sent].reverse().find(x => x.cmd.startsWith('gh issue comment 3'))?.stdin, 'comment body').toBe('Thanks, fixed in 0.5.0')
      expect(await seen({ type: 'Text', text: /Comment posted/ }), 'posted note').toBeDefined()
      // Close issue sends gh issue close for that number.
      await pressWhenDrawn({ key: 'close:issue|3' })
      for (let i = 0; i < 50 && !sent.some(x => x.cmd === 'gh issue close 3'); i++) await new Promise(r => setTimeout(r, 10))
      expect(sent.some(x => x.cmd === 'gh issue close 3'), 'closed').toBe(true)
      // /comment in Claude's own box posts to the issue open in the panel.
      const before = sent.length
      const r: any = await $.prompt.submit({ text: '/comment From the prompt box', } as any).catch((err: unknown) => ({ err: String(err) }))
      const posted = sent.slice(before).find(x => x.cmd.startsWith('gh issue comment 3'))
      expect(posted?.stdin, 'prompt comment text ' + JSON.stringify(r)).toBe('From the prompt box')
    }
    await pressWhenDrawn({ key: 'back' })
    await pressWhenDrawn({ key: 'tab:commits' })
    expect(await seen({ type: 'Text', text: /abc1234/ }), 'check 10').toBeDefined()
    await pressWhenDrawn({ key: 'tab:code' })
    await ui.unmount()
  }
})

test('Ctrl+V with a picture lands in the open comment box', async ($, on) => {
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get((e as any).key) }))
  on('store.set', (_, e) => (store.set((e as any).key, (e as any).value), { value: undefined }))
  on('fs.stat', () => ({ value: { kind: 'file', size: 2048, mtimeMs: 0, isLink: false } }))
  on('fs.read', () => ({ value: { base64: 'iVBORw0KGgo=' } }))
  on('ui.focus', () => ({}))
  // Timers fire at once here.
  on('clock.after', () => ({ value: undefined }))
  let release: () => void = () => {}
  const gate = new Promise<void>(r => { release = r })
  // The watcher: ready at once, reports one Ctrl+V with a copied picture once released
  // (again on every start: a removed picture must stay removed).
  let spawned = 0
  on('process.spawn', async function* () {
    yield { stream: 'stdout', text: 'READY' }
    spawned++
    await gate
    yield { stream: 'stdout', text: 'PASTE ' + JSON.stringify({ files: [], image: 'C:/Temp/clip.png' }) }
    return { value: { code: 0, signal: null } }
  } as any)
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, isFocused: true }, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) {
      const hit = await ui.find(q)
      if (hit) return hit
      await new Promise(r => setTimeout(r, 10))
    }
    return undefined
  }
  await seen({ key: 'tab:issues' }); await ui.press({ key: 'tab:issues' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  expect(await seen({ key: 'compose:issue|3' }), 'comment box').toBeDefined()
  release()
  expect(await seen({ key: 'unattach:issue|3:clip.png' }), 'pasted picture').toBeDefined()
  // Leave the issue and come back: the picture is still there and ✕ removes it.
  await ui.press({ key: 'back' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  expect(await seen({ key: 'unattach:issue|3:clip.png' }), 'still attached').toBeDefined()
  const r = await ui.press({ key: 'unattach:issue|3:clip.png' })
  let gone = false
  for (let i = 0; i < 50 && !gone; i++) { gone = !(await ui.find({ key: 'unattach:issue|3:clip.png' })); if (!gone) await new Promise(r2 => setTimeout(r2, 10)) }
  expect(gone, 'removed after ✕ ' + JSON.stringify(r)).toBe(true)
  // Leave and come back once more: the watcher restarts and repeats its report.
  await ui.press({ key: 'back' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  await seen({ key: 'compose:issue|3' })
  await new Promise(r2 => setTimeout(r2, 200))
  expect(await ui.find({ key: 'unattach:issue|3:clip.png' }), 'stays removed').toBeUndefined()
  await ui.unmount()
})

test('Ctrl+V while the panel does not have the keyboard is left alone', async ($, on) => {
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get((e as any).key) }))
  on('store.set', (_, e) => (store.set((e as any).key, (e as any).value), { value: undefined }))
  on('fs.stat', () => ({ value: { kind: 'file', size: 2048, mtimeMs: 0, isLink: false } }))
  on('fs.read', () => ({ value: { base64: 'iVBORw0KGgo=' } }))
  on('ui.focus', () => ({}))
  on('clock.after', () => ({ value: undefined }))
  let release: () => void = () => {}
  const gate = new Promise<void>(r => { release = r })
  let reported = false
  on('process.spawn', async function* () {
    await gate
    reported = true
    yield { stream: 'stdout', text: 'PASTE ' + JSON.stringify({ files: [], image: 'C:/Temp/clip.png' }) }
    return { value: { code: 0, signal: null } }
  } as any)
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, isFocused: false }, surface: 'desktop' })
  const seen = async (q: any, tries = 100) => {
    for (let i = 0; i < tries; i++) {
      const hit = await ui.find(q)
      if (hit) return hit
      await new Promise(r => setTimeout(r, 10))
    }
    return undefined
  }
  await seen({ key: 'tab:issues' }); await ui.press({ key: 'tab:issues' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  expect(await seen({ key: 'compose:issue|3' }), 'comment box').toBeDefined()
  release()
  for (let i = 0; i < 50 && !reported; i++) await new Promise(r => setTimeout(r, 10))
  expect(reported, 'watcher reported the paste').toBe(true)
  expect(await seen({ key: 'unattach:issue|3:clip.png' }, 30), 'no picture taken').toBeUndefined()
  await ui.unmount()
})

test('the panel follows the repository Claude works in', async ($, on) => {
  const calls: { cmd: string; cwd?: string }[] = []
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('tool.call', () => ({ result: {} }))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    calls.push({ cmd, cwd: (e as any).cwd ?? (e as any).init?.cwd })
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd === 'git -C C:/x/other/src rev-parse --show-toplevel') return ok('C:/x/other\n')
    if (cmd === 'git -C C:/x/other remote get-url origin') return ok('https://github.com/o/other.git\n')
    if (cmd === 'git -C C:/x/plain rev-parse --show-toplevel') return ok('C:/x/plain\n')
    if (cmd === 'git -C C:/x/plain remote get-url origin') return { value: { exitCode: 2, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await $.tool.call({ tool: 'Bash', command: 'cd "C:/x/plain" && ls' } as any) // no GitHub remote: stays
  await $.tool.call({ tool: 'Edit', file_path: 'C:/x/other/src/a.ts', old_string: 'a', new_string: 'b' } as any)
  for (let i = 0; i < 100 && !calls.some(c => c.cmd.includes('remote get-url') && c.cmd.includes('other')); i++) await new Promise(r => setTimeout(r, 10))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  for (let i = 0; i < 100 && !calls.some(c => c.cmd.startsWith('gh api graphql') && c.cwd === 'C:/x/other'); i++) await new Promise(r => setTimeout(r, 10))
  expect(calls.some(c => c.cmd.startsWith('gh api graphql') && c.cwd === 'C:/x/other'), 'GitHub asked about the other repo').toBe(true)
  expect(calls.some(c => c.cwd === 'C:/x/plain'), 'a folder without a GitHub remote is not followed').toBe(false)
  await ui.unmount()
})

test("the owner's name opens their repositories; a local clone opens in the panel", async ($, on) => {
  const calls: { cmd: string; cwd?: string }[] = []
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('tool.call', () => ({ result: {} }))
  on('clock.after', () => ({ value: undefined }))
  on('fs.list', () => ({ value: [{ name: 'r', kind: 'dir' }, { name: 'other', kind: 'dir' }, { name: 'notes.txt', kind: 'file' }] }))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    calls.push({ cmd, cwd: (e as any).cwd ?? (e as any).init?.cwd })
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd === 'git -C C:/w/r/src rev-parse --show-toplevel') return ok('C:/w/r\n')
    if (cmd === 'git -C C:/w/r rev-parse --show-toplevel') return ok('C:/w/r\n')
    if (cmd === 'git -C C:/w/other rev-parse --show-toplevel') return ok('C:/w/other\n')
    if (cmd === 'git -C C:/w/r remote get-url origin') return ok('https://github.com/o/r.git\n')
    if (cmd === 'git -C C:/w/other remote get-url origin') return ok('git@github.com:o/other.git\n')
    if (cmd.startsWith('gh repo list o')) return ok(JSON.stringify([
      { name: 'r', nameWithOwner: 'o/r', description: 'desc', primaryLanguage: { name: 'Java' }, stargazerCount: 3, updatedAt: '2026-11-17T00:00:00Z', isPrivate: false, url: 'https://github.com/o/r' },
      { name: 'other', nameWithOwner: 'o/other', description: 'the other one', primaryLanguage: null, stargazerCount: 0, updatedAt: '2026-11-20T00:00:00Z', isPrivate: true, url: 'https://github.com/o/other' },
      { name: 'far', nameWithOwner: 'o/far', description: '', primaryLanguage: null, stargazerCount: 0, updatedAt: '2026-10-01T00:00:00Z', isPrivate: false, url: 'https://github.com/o/far' },
    ]))
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await $.tool.call({ tool: 'Edit', file_path: 'C:/w/r/src/a.ts', old_string: 'a', new_string: 'b' } as any)
  for (let i = 0; i < 100 && !calls.some(c => c.cmd === 'git -C C:/w/r remote get-url origin'); i++) await new Promise(r => setTimeout(r, 10))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  await seen({ key: 'owner' })
  await ui.press({ key: 'owner' })
  expect(await seen({ key: 'drop:o/other:go' }), 'the dropdown lists the sibling clone').toBeDefined()
  await ui.press({ key: 'drop:all' })
  expect(await seen({ key: 'repo:o/other:go' }), 'a sibling clone is pressable').toBeDefined()
  expect(await seen({ key: 'clone:o/far' }), 'a repo with no clone offers Clone & open').toBeDefined()
  expect(await ui.find({ key: 'repo:o/far:go' }), 'and is not pressable as a switch').toBeUndefined()
  expect(await ui.find({ key: 'ownermenu' }), 'the dropdown closed').toBeUndefined()
  await ui.press({ key: 'owner' })
  await seen({ key: 'drop:o/other:go' })
  await ui.press({ key: 'drop:o/other:go' })
  for (let i = 0; i < 100 && !calls.some(c => c.cmd.startsWith('gh api graphql') && c.cwd === 'C:/w/other'); i++) await new Promise(r => setTimeout(r, 10))
  expect(calls.some(c => c.cmd.startsWith('gh api graphql') && c.cwd === 'C:/w/other'), 'the panel moved to the other repo').toBe(true)
  await ui.unmount()
})

test('outside a repository the panel lists your repositories and opens a clone', async ($, on) => {
  const calls: { cmd: string; cwd?: string }[] = []
  on('store.get', (_, e) => ({ value: (e as any).key === 'cache:index' ? ['C:/w/r'] : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('store.delete', () => ({ value: undefined }) as any)
  on('clock.after', () => ({ value: undefined }))
  on('clock.every', () => ({ value: { cancel() {} } }) as any)
  on('command.register', () => ({ value: {} }) as any)
  on('session.start', (_, e) => ({ cwd: (e as any).cwd }) as any)
  on('fs.list', () => ({ value: [{ name: 'r', kind: 'dir' }, { name: 'other', kind: 'dir' }] }))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    calls.push({ cmd, cwd: (e as any).cwd ?? (e as any).init?.cwd })
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd === 'gh api user -q .login') return ok('o\n')
    if (cmd === 'git -C C:/w/other rev-parse --show-toplevel') return ok('C:/w/other\n')
    if (cmd === 'git -C C:/w/other remote get-url origin') return ok('git@github.com:o/other.git\n')
    if (cmd.startsWith('gh repo list o')) return ok(JSON.stringify([
      { name: 'other', nameWithOwner: 'o/other', description: '', primaryLanguage: null, stargazerCount: 0, updatedAt: '2026-11-20T00:00:00Z', isPrivate: false, url: 'https://github.com/o/other' },
    ]))
    if (cmd.startsWith('git') || (e as any).cwd === undefined && !cmd.startsWith('gh')) return { value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await ($ as any).session.start({ cwd: 'C:/x/not-a-repo' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  expect(await seen({ key: 'repo:o/other:go' }), 'the clone beside the last shown repo is pressable').toBeDefined()
  await ui.press({ key: 'repo:o/other:go' })
  for (let i = 0; i < 100 && !calls.some(c => c.cmd.startsWith('gh api graphql') && c.cwd === 'C:/w/other'); i++) await new Promise(r => setTimeout(r, 10))
  expect(calls.some(c => c.cmd.startsWith('gh api graphql') && c.cwd === 'C:/w/other'), 'the panel opened it').toBe(true)
  await ui.unmount()
})

test('New issue creates one; search narrows the list; labels change in place', async ($, on) => {
  const calls: { cmd: string; stdin?: string }[] = []
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.scroll', () => ({}))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    calls.push({ cmd, stdin: (e as any).stdin ?? (e as any).init?.stdin })
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd === 'gh api user -q .login') return ok('o')
    if (cmd.startsWith('gh issue create')) return ok('https://github.com/o/r/issues/3\n')
    if (cmd.startsWith('gh issue edit')) return ok('')
    if (cmd.startsWith('gh label list')) return ok(JSON.stringify([{ name: 'bug', color: 'd73a4a' }, { name: 'docs', color: '0075ca' }]))
    if (cmd.startsWith('gh api repos/{owner}/{repo}/milestones')) return ok(JSON.stringify([{ title: '1.0', open_issues: 1, closed_issues: 3, due_on: null }]))
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  // The issue list: a milestone card, then search narrows it.
  await seen({ key: 'tab:issues' }); await ui.press({ key: 'tab:issues' })
  expect(await seen({ key: 'open:issue#3' }), 'issue listed').toBeDefined()
  expect(await seen({ type: 'Text', text: /3 of 4 done/ }), 'milestone progress').toBeDefined()
  await ui.input({ key: 'search:issues', text: 'zzz', kind: 'change' })
  expect(await seen({ type: 'Text', text: /No issues match/ }), 'search narrows').toBeDefined()
  await ui.input({ key: 'search:issues', text: '#3', kind: 'change' })
  expect(await seen({ key: 'open:issue#3' }), 'found by number').toBeDefined()
  // New issue: title and body go to gh, then the new issue opens.
  await ui.press({ key: 'newissue' })
  await seen({ key: 'newissue:title' })
  await ui.input({ key: 'newissue:title', text: 'Panel crashes', kind: 'change' })
  await ui.input({ key: 'newissue:body', text: 'Steps here', kind: 'change' })
  await ui.press({ key: 'newissue:create' })
  for (let i = 0; i < 100 && !calls.some(c => c.cmd.startsWith('gh issue create')); i++) await new Promise(r => setTimeout(r, 10))
  const made = calls.find(c => c.cmd.startsWith('gh issue create'))
  expect(made?.cmd, 'title passed').toContain('--title Panel crashes')
  expect(made?.stdin, 'body on stdin').toBe('Steps here')
  expect(await seen({ type: 'Text', text: /Crash on join/ }), 'the created issue opens').toBeDefined()
  // Labels: the picker lists the repo's labels; a press adds one.
  await seen({ key: 'labels:issue|3' }); await ui.press({ key: 'labels:issue|3' })
  await seen({ key: 'set:issue|3:labels:bug' }); await ui.press({ key: 'set:issue|3:labels:bug' })
  for (let i = 0; i < 100 && !calls.some(c => c.cmd.startsWith('gh issue edit')); i++) await new Promise(r => setTimeout(r, 10))
  expect(calls.find(c => c.cmd.startsWith('gh issue edit'))?.cmd).toBe('gh issue edit 3 --add-label bug')
  await ui.unmount()
})

test('/push hands Claude the push steps', async ($, on) => {
  const asked: string[] = []
  on('prompt.submit', (_, e) => (asked.push((e as any).text), { text: (e as any).text }) as any)
  await $.prompt.submit({ text: '/push' } as any)
  expect(asked[0]).toContain('Push all current progress')
  expect(asked[0]).toContain('CLAUDE.md')
  const r: any = await ($ as any).command.run({ command: 'push', args: '' })
  expect(r.context?.[0]).toContain('Push all current progress')
})

test('the Push button above the prompt starts the push steps', async ($, on) => {
  const asked: string[] = []
  on('prompt.submit', (_, e) => (asked.push((e as any).text), { text: (e as any).text }) as any)
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'true', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('command.register', () => ({ value: {} }) as any)
  on('clock.every', () => ({ value: {} }) as any)
  on('session.start', (_, e) => ({ cwd: (e as any).cwd }) as any)
  on('ui.open', () => ({ value: { isPlaced: true } }) as any)
  await ($ as any).session.start({ cwd: 'C:/x/repo' })
  const ui = await $.ui.mount({ plugin: 'reposide', component: 'AbovePrompt', surface: 'desktop', props: {} } as any)
  await ui.press({ key: 'band:push' })
  for (let i = 0; i < 50 && !asked.length; i++) await new Promise(r => setTimeout(r, 10))
  expect(asked[0]).toContain('Push all current progress')
  await ui.unmount()
})

test('an answer for the old repository does not come back after a switch', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('tool.call', () => ({ result: {} }))
  on('process.run', async (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const cwd = (e as any).cwd ?? (e as any).init?.cwd
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd === 'git -C C:/x/next rev-parse --show-toplevel') return ok('C:/x/next\n')
    if (cmd === 'git -C C:/x/next remote get-url origin') return ok('https://github.com/o/next.git\n')
    if (cmd.startsWith('gh api graphql')) {
      if (cwd === 'C:/x/next') return ok(JSON.stringify({ data: { repository: { ...REPO, name: 'newrepo' } } }))
      await new Promise(r => setTimeout(r, 150)) // the old repository answers late
      return ok(JSON.stringify({ data: { repository: { ...REPO, name: 'oldrepo' } } }))
    }
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await new Promise(r => setTimeout(r, 30)) // the old request is on its way
  await $.tool.call({ tool: 'Edit', file_path: 'C:/x/next/a.ts', old_string: 'a', new_string: 'b' } as any)
  let shown: unknown
  for (let i = 0; i < 100 && !shown; i++) { shown = await ui.find({ text: 'newrepo' } as any); if (!shown) await new Promise(r => setTimeout(r, 10)) }
  expect(shown, 'the new repository shows').toBeDefined()
  await new Promise(r => setTimeout(r, 300))
  expect(await ui.find({ text: 'oldrepo' } as any), 'the late answer is dropped').toBeUndefined()
  expect(await ui.find({ text: 'no-such-text' } as any)).toBeUndefined()
  await ui.unmount()
})

test('"to push" and "uncommitted" are Push and Commit buttons', async ($, on) => {
  const asked: string[] = []
  on('prompt.submit', (_, e) => (asked.push((e as any).text), { text: (e as any).text }) as any)
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  let chip: unknown
  for (let i = 0; i < 100 && !chip; i++) { chip = await ui.find({ key: 'chip:push:now' }); if (!chip) await new Promise(r => setTimeout(r, 10)) }
  expect(chip, 'the hover button is drawn').toBeDefined()
  await ui.press({ key: 'chip:push:go' })
  expect(asked[0]).toContain('Push all current progress')
  expect(await ui.find({ key: 'chip:commit:now' }), 'Commit now on hover').toBeDefined()
  await ui.press({ key: 'chip:commit:go' })
  expect(asked[1]).toContain('Commit the uncommitted changes')
  expect(asked[1]).toContain('without pushing')
  await ui.unmount()
})

// Each act waits for the key watcher's stream to settle, so this one needs longer.
test('mouse buttons 4 and 5 go back and forward', { timeoutMs: 15000 }, async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.focus', () => ({}))
  on('clock.after', () => ({ value: undefined }))
  const gates: (() => void)[] = []
  const step = () => new Promise<void>(r => gates.push(r))
  on('process.spawn', async function* () {
    yield { stream: 'stdout', text: 'READY' }
    for (const b of ['BACK', 'BACK', 'FORWARD', 'FORWARD']) { await step(); yield { stream: 'stdout', text: b } }
    await step()
    return { value: { code: 0, signal: null } }
  } as any)
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, isFocused: true }, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  const press = async () => { for (let i = 0; i < 100 && !gates.length; i++) await new Promise(r => setTimeout(r, 10)); gates.shift()!() }
  expect(await seen({ key: 'f:mod' }), 'Code tab').toBeDefined()
  await ui.press({ key: 'tab:issues' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  expect(await seen({ key: 'compose:issue|3' }), 'issue open').toBeDefined()
  await press() // button 4
  expect(await seen({ key: 'open:issue#3' }), 'back in the issue list').toBeDefined()
  await press() // button 4
  expect(await seen({ key: 'f:mod' }), 'back on the Code tab').toBeDefined()
  await press() // button 5
  expect(await seen({ key: 'open:issue#3' }), 'forward to the list').toBeDefined()
  await press() // button 5
  expect(await seen({ key: 'compose:issue|3' }), 'forward to the issue').toBeDefined()
  gates.shift()?.()
  await ui.unmount()
})

test('the panel keeps itself fresh in a session that did not start in a repository', async ($, on) => {
  let timers = 0
  on('clock.every', () => (timers++, { value: { cancel() {} } }) as any)
  on('clock.after', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: 'not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('command.register', () => ({ value: {} }) as any)
  on('session.start', (_, e) => ({ cwd: (e as any).cwd }) as any)
  await ($ as any).session.start({ cwd: 'C:/x/not-a-repo' })
  expect(timers, 'no repository, no timer yet').toBe(0)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  for (let i = 0; i < 50 && !timers; i++) await new Promise(r => setTimeout(r, 10))
  expect(timers, 'the drawn panel starts its refresh').toBe(1)
  await ui.unmount()
})

test('Fix in a session hands Claude the issue and shows its state on the row', async ($, on) => {
  const asked: string[] = []
  on('prompt.submit', (_, e) => (asked.push((e as any).text), { text: (e as any).text }) as any)
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.scroll', () => ({}))
  on('turn.start', (_, e) => ({ turnId: (e as any).turnId }) as any)
  on('turn.complete', () => ({ text: '' }) as any)
  const body = 'Crashes on join\n[latest.log](https://github.com/user-attachments/files/123/latest.log)'
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    if (/^gh issue view 3/.test(cmd)) return { value: { exitCode: 0, stdout: JSON.stringify({ ...ISSUE_VIEW, body }), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  await seen({ key: 'tab:issues' }); await ui.press({ key: 'tab:issues' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  await seen({ key: 'fix:3' }); await ui.press({ key: 'fix:3' })
  for (let i = 0; i < 100 && !asked.length; i++) await new Promise(r => setTimeout(r, 10))
  expect(asked[0]).toContain('Fix GitHub issue #3')
  expect(asked[0]).toContain('Fixes #3')
  expect(asked[0]).toContain('Fixed in 0.5.0') // the comment
  expect(asked[0]).toContain('latest.log') // the attached log, as a local copy or its link
  expect(await seen({ type: 'Text', text: /Claude queued/ }), 'queued').toBeDefined()
  await ($ as any).turn.start({ text: asked[0], turnId: 't1' })
  expect(await seen({ type: 'Text', text: /Claude working/ }), 'running').toBeDefined()
  await ($ as any).turn.complete({ answer: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })
  await ui.press({ key: 'back' })
  expect(await seen({ type: 'Text', text: /Claude done/ }), 'done on the row').toBeDefined()
  await ui.unmount()
})

test('a crash report pasted in an issue shows as a card with Whole log and Give to Claude', async ($, on) => {
  const asked: string[] = []
  const written: string[] = []
  on('prompt.submit', (_, e) => (asked.push((e as any).text), { text: (e as any).text }) as any)
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.scroll', () => ({}))
  on('fs.list', () => ({ value: [] }) as any)
  on('fs.write', (_, e) => (written.push((e as any).path), { value: undefined }) as any)
  const body = 'It crashed:\n```\n---- Minecraft Crash Report ----\njava.lang.NullPointerException: boom\n\tat com.mymod.Thing.run(Thing.java:3)\n```'
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (/^gh issue view 3/.test(cmd)) return ok(JSON.stringify({ ...ISSUE_VIEW, body }))
    if (cmd === 'git ls-files') return ok('src/main/java/com/mymod/Thing.java\n')
    if (cmd.startsWith('cmd /d /c echo')) return ok('C:/Temp\n')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  await seen({ key: 'tab:issues' }); await ui.press({ key: 'tab:issues' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  expect(await seen({ type: 'Text', text: /NullPointerException: boom/ }), 'exception').toBeDefined()
  expect(await seen({ type: 'Text', text: /at com\.mymod\.Thing\.run/ }), 'own frame').toBeDefined()
  await ui.press({ key: 'logclaude:block:3:0-0' })
  for (let i = 0; i < 100 && !asked.length; i++) await new Promise(r => setTimeout(r, 10))
  expect(written[0]).toContain('reposide-log-issue3')
  expect(asked[0]).toContain('C:/Temp/reposide-log-issue3-0-0.txt')
  await ui.press({ key: 'log:block:3:0-0' })
  expect(await seen({ type: 'Code' }), 'whole log').toBeDefined()
  await ui.unmount()
})

test('a changed picture in a commit shows before and after', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.scroll', () => ({}))
  on('fs.read', () => ({ value: { base64: 'iVBORw0KGgo=' } }))
  const specs: string[] = []
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const env = (e as any).env ?? (e as any).init?.env ?? {}
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd.startsWith('git show -s')) return ok('abc1234ff\x00me\x002026-11-17T00:00:00Z\x00New icon')
    if (cmd.startsWith('git show --format= --patch')) return ok('diff --git a/icon.png b/icon.png\nindex 1..2 100644\nBinary files a/icon.png and b/icon.png differ\n')
    if (env.GP_SPEC) { specs.push(env.GP_SPEC); return ok('') }
    if (env.GP_IN) return ok('200 100 200 100')
    if (cmd.startsWith('cmd /d /c echo')) return ok('C:/Temp\n')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  await seen({ key: 'tab:commits' }); await ui.press({ key: 'tab:commits' })
  await seen({ key: 'open:abc1234ff' }); await ui.press({ key: 'open:abc1234ff' })
  expect(await seen({ type: 'Svg', alt: 'Before: icon.png' }), 'before').toBeDefined()
  expect(await seen({ type: 'Svg', alt: 'After: icon.png' }), 'after').toBeDefined()
  expect(specs.sort()).toEqual(['abc1234ff:icon.png', 'abc1234ff^:icon.png'])
  await ui.unmount()
})

test('a commit made with Claude is marked and can be asked about', async ($, on) => {
  const asked: string[] = []
  on('prompt.submit', (_, e) => (asked.push((e as any).text), { text: (e as any).text }) as any)
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.scroll', () => ({}))
  on('ui.toast', () => ({ value: undefined }) as any)
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd.startsWith('git log -50')) return ok(['abc1234', 'abc1234ff', '2026-11-17T00:00:00Z', 'me', 'Claude <noreply@anthropic.com>', 'Faster LODs'].join('\t') + '\n')
    if (cmd.startsWith('git show -s')) return ok('abc1234ff\x00me\x002026-11-17T00:00:00Z\x00Faster LODs\n\nCo-Authored-By: Claude <noreply@anthropic.com>')
    if (cmd.startsWith('git show --format= --patch')) return ok('diff --git a/a.ts b/a.ts\n@@ -1 +1 @@\n-a\n+b\n')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  await seen({ key: 'tab:commits' }); await ui.press({ key: 'tab:commits' })
  expect(await seen({ type: 'Text', text: /✳ Claude/ }), 'mark on the row').toBeDefined()
  await seen({ key: 'open:abc1234ff' }); await ui.press({ key: 'open:abc1234ff' })
  expect(await seen({ type: 'Text', text: /Made with Claude/ }), 'made with Claude').toBeDefined()
  await seen({ key: 'askcommit:abc1234ff' }); await ui.press({ key: 'askcommit:abc1234ff' })
  for (let i = 0; i < 100 && !asked.length; i++) await new Promise(r => setTimeout(r, 10))
  expect(asked[0]).toContain('abc1234ff')
  expect(asked[0]).toContain('a.ts +1 -1')
  expect(await ui.find({ key: 'asksession:abc1234ff' }), 'no session link').toBeFalsy()
  await ui.unmount()
})

test('reactions show, can be given and taken back, and a refusal is undone', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('ui.scroll', () => ({}))
  on('ui.toast', () => ({ value: undefined }) as any)
  const heart = new Set(['ann'])
  const sent: string[] = []
  let refuse = false
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const out = (exitCode: number, stdout = '', stderr = '') => ({ value: { exitCode, stdout, stderr, isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd === 'gh api user -q .login') return out(0, 'o')
    if (cmd.includes('mutation(')) {
      if (refuse) return out(1, '', 'refused')
      sent.push(cmd.replace(/^.*\{(addReaction|removeReaction)\(.*-f id=/, '$1 '))
      cmd.includes('addReaction') ? heart.add('o') : heart.delete('o')
      return out(0, '{}')
    }
    if (cmd.includes('viewerCanReact')) {
      const group = (content: string, who: string[]) => ({ content, viewerHasReacted: who.includes('o'), reactors: { totalCount: who.length, nodes: who.map(login => ({ login })) } })
      return out(0, JSON.stringify({ data: { nodes: [...cmd.matchAll(/ids\[\]=(\S+)/g)].map(m =>
        ({ viewerCanReact: m[1] === 'IC_1', reactionGroups: [group('HEART', m[1] === 'IC_1' ? [...heart] : []), group('EYES', [])] })) } }))
    }
    if (/^gh issue view 3/.test(cmd)) return out(0, JSON.stringify({ ...ISSUE_VIEW, id: 'I_1', comments: [{ ...ISSUE_VIEW.comments[0], id: 'IC_1' }] }))
    const hit = OUT.find(([re]) => re.test(cmd))
    return out(hit ? 0 : 1, hit?.[1] ?? '')
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  await seen({ key: 'tab:issues' }); await ui.press({ key: 'tab:issues' })
  await seen({ key: 'open:issue#3' }); await ui.press({ key: 'open:issue#3' })
  expect(await seen({ text: /❤️ 1/ }), 'count').toBeDefined()
  expect(await seen({ text: /ann reacted with/ }), 'who').toBeDefined()
  expect(await ui.find({ key: 'react:I_1' }), 'a locked post offers none').toBeUndefined()
  await ui.press({ key: 'react:IC_1' })
  await seen({ key: 'pick:IC_1:HEART' })
  expect(await ui.find({ key: 'pick:IC_1:ROCKET' }), 'only what GitHub allows').toBeUndefined()
  await ui.press({ key: 'pick:IC_1:HEART' })
  expect(await seen({ text: /❤️ 2/ }), 'given').toBeDefined()
  for (let i = 0; i < 50 && !sent.length; i++) await new Promise(r => setTimeout(r, 10))
  await new Promise(r => setTimeout(r, 50))
  await ui.press({ key: 'pill:IC_1:HEART' })
  expect(await seen({ text: /❤️ 1/ }), 'taken back').toBeDefined()
  await new Promise(r => setTimeout(r, 50))
  expect(sent).toEqual(['addReaction IC_1 -f content=HEART', 'removeReaction IC_1 -f content=HEART'])
  refuse = true
  await ui.press({ key: 'pill:IC_1:HEART' })
  await new Promise(r => setTimeout(r, 50))
  expect(await seen({ text: /❤️ 1/ }), 'undone').toBeDefined()
  await ui.unmount()
})

test('a reopened panel draws the kept answers before GitHub answers', async ($, on) => {
  const kept = { 'issues|open': [{ key: 'issue#9', seenKey: 'issue#9', title: 'Kept issue', open: { kind: 'issue', id: '9' }, meta: '#9', id: '#9', icon: { name: 'issueOpen', color: '#3fb950' } }] }
  // Whatever folder the test runs in, its kept answers are these; GitHub never answers.
  on('store.get', (_, e) => ({ value: /^cache:(?!index|shared)/.test((e as any).key) ? kept : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: 'offline', isStdoutTruncated: false, isStderrTruncated: false } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 50; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  await seen({ key: 'tab:issues' }); await ui.press({ key: 'tab:issues' })
  expect(await seen({ type: 'Text', text: 'Kept issue' }), 'the kept list shows while gh fails').toBeDefined()
  await ui.unmount()
})

test('a narrow sidebar shows its tabs as pressable circles', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const hit = OUT.find(([re]) => re.test(cmd))
    return { value: { exitCode: hit ? 0 : 1, stdout: hit?.[1] ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns: 40 }, surface: 'desktop' })
  const seen = async (q: any) => {
    for (let i = 0; i < 50; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  expect(await seen({ key: 'rail:tab:issues' }), 'the circle row').toBeDefined()
  await ui.press({ key: 'tab:issues' })
  expect(await seen({ key: 'search:issues' }), 'pressing it opens Issues').toBeDefined()
  await ui.unmount()
})
