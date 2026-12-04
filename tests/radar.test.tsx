import { expect, test } from 'claude-code/testing'
import { dayOf, happeningsOf, matches, nextVersion, pickModrinthSlug } from '../hooks/register'

test('the next version follows the commit messages (a heuristic)', async () => {
  expect(nextVersion('v0.5.1', ['Works with Sodium 0.9.3'])).toEqual({ version: 'v0.5.2', level: 'patch' })
  expect(nextVersion('v0.5.1', ['Fix the seam', 'feat: LOD shadows'])).toEqual({ version: 'v0.6.0', level: 'minor' })
  expect(nextVersion('1.2.2', ['Add a release radar'])).toEqual({ version: '1.3.0', level: 'minor' })
  expect(nextVersion('v0.9.0', ['refactor!: new config format', 'Add x'])).toEqual({ version: 'v1.0.0', level: 'major' })
  expect(nextVersion('v1.0.0', ['Fix x\n\nBREAKING CHANGE: the old file is gone'])?.level).toBe('major')
  expect(nextVersion('v1.0.0', ['CLAUDE.md: WEITER 1.0.0 published', 'docs: typo'])).toBe(null)
  expect(nextVersion('nightly', ['Fix x'])).toBe(null)
})

test('the header shows the last release, commits since, the next version and Modrinth', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  const calls: string[] = []
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    calls.push(cmd)
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd.startsWith('gh release list')) return ok(JSON.stringify([{ tagName: 'v1.0.0', name: 'X 1.0.0', publishedAt: '2026-11-28T00:00:00Z', isLatest: true }]))
    if (cmd.includes('/releases?per_page=30')) return ok(JSON.stringify([{ tag_name: 'v1.0.0', assets: [{ download_count: 100 }, { download_count: 42 }] }]))
    if (cmd.startsWith('git log --format=%B')) return ok('Add a radar\x00Fix a typo in the panel\x00')
    if (cmd === 'git show HEAD:README.md') return ok('Needs [Voxy](https://modrinth.com/mod/voxy). Get it on [Modrinth](https://modrinth.com/mod/weiter).')
    if (cmd.startsWith('git ls-files')) return ok('mod/src/main/resources/fabric.mod.json\n')
    if (cmd === 'git show HEAD:mod/src/main/resources/fabric.mod.json') return ok('{ "id": "weiter", "depends": { "voxy": "*" } }')
    if (cmd.startsWith('curl') && cmd.endsWith('https://api.modrinth.com/v2/project/weiter')) return ok(JSON.stringify({ status: 'approved', downloads: 1234, followers: 5 }) + '\n200')
    return { value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ plugin: 'reposide', component: 'Pane', requestId: 'reposide', surface: 'desktop',
    props: { title: 'GitHub', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any)
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  expect(await seen({ type: 'Text', text: /2 commits since/ }), 'commits since').toBeDefined()
  expect(await seen({ type: 'Text', text: /v1\.1\.0/ }), 'next version').toBeDefined()
  expect(await seen({ type: 'Text', text: /1\.2k/ }), 'Modrinth downloads').toBeDefined()
  expect(calls.filter(c => c.includes('api.modrinth.com')).length, 'Modrinth asked once').toBe(1)
  expect(calls.some(c => c.includes('project/voxy')), 'not the first linked project').toBe(false)
  await seen({ key: 'tab:releases' }); await ui.press({ key: 'tab:releases' })
  expect(await seen({ type: 'Text', text: /^ 142$/ }), 'downloads beside the release').toBeDefined()
  await ui.unmount()
})

test("the Modrinth project is the repo's own, or none", async () => {
  const readme = 'Needs [Voxy](https://modrinth.com/mod/voxy) and [Sodium](https://modrinth.com/mod/sodium). Mine: https://modrinth.com/mod/Weiter'
  expect(pickModrinthSlug(readme, '', ['weiter']), 'own link second, by mod id').toBe('Weiter')
  expect(pickModrinthSlug('https://modrinth.com/mod/voxy https://modrinth.com/mod/my_mod', '', ['', 'my-mod']), 'by repo name, -/_ alike').toBe('my_mod')
  expect(pickModrinthSlug('Modrinth: `weiter` (id IHYZKsvL), slug `weiter`', '', ['weiter'])).toBe('weiter')
  expect(pickModrinthSlug(readme, '{ "contact": { "modrinth": "https://modrinth.com/mod/far-view" } }', ['weiter']), 'metadata wins').toBe('far-view')
  expect(pickModrinthSlug(readme, '', ['other', 'viris']), 'no match, no Modrinth').toBe(null)
})

test('a Modrinth project still in review shows as not public yet', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const cmd = (e as any).argv.join(' ')
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
    if (cmd === 'git remote get-url origin') return ok('https://github.com/laurensanp/fresh-mod.git\n')
    if (cmd === 'git show HEAD:README.md') return ok('Needs [Voxy](https://modrinth.com/mod/voxy), soon on [Modrinth](https://modrinth.com/mod/fresh-mod).')
    if (cmd.startsWith('curl') && cmd.endsWith('project/fresh-mod')) return ok('\n404')
    if (cmd.startsWith('curl')) return ok(JSON.stringify({ status: 'approved', downloads: 8100000, followers: 5 }) + '\n200')
    return { value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ plugin: 'reposide', component: 'Pane', requestId: 'reposide', surface: 'desktop',
    props: { title: 'GitHub', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any)
  let hit
  for (let i = 0; i < 100 && !hit; i++) { hit = await ui.find({ type: 'Text', text: /not public yet/ }); if (!hit) await new Promise(r => setTimeout(r, 10)) }
  expect(hit, 'not public yet').toBeDefined()
  expect(await ui.find({ type: 'Text', text: /8\.1M/ }), 'no other project\'s downloads').toBeUndefined()
  await ui.unmount()
})

test('commits are headed by their day', async () => {
  const now = new Date(2026, 11, 4, 15)
  expect(dayOf(new Date(2026, 11, 4, 1).toISOString(), now)).toBe('Today')
  expect(dayOf(new Date(2026, 11, 3, 23).toISOString(), now)).toBe('Yesterday')
  expect(dayOf(new Date(2026, 10, 28, 12).toISOString(), now)).toBe('Nov 28')
  expect(dayOf(new Date(2025, 0, 2, 12).toISOString(), now)).toBe('Jan 2, 2025')
  expect(dayOf('', now)).toBe('Earlier')
})
test('search matches title or number; Mine is author or assignee', async () => {
  const r = { title: 'Crash on join', key: 'issue#31', author: 'y', assignees: ['o'] }
  expect(matches(r, '', '')).toBe(true)
  expect(matches(r, 'CRASH', '')).toBe(true)
  expect(matches(r, '#31', '')).toBe(true)
  expect(matches(r, '31', '')).toBe(true)
  expect(matches(r, '#4', '')).toBe(false)
  expect(matches(r, '', 'o'), 'assigned to me').toBe(true)
  expect(matches(r, '', 'y'), 'opened by me').toBe(true)
  expect(matches(r, '', 'z')).toBe(false)
})
test('timeline events read as GitHub writes them', async () => {
  const h = happeningsOf([
    { event: 'labeled', actor: { login: 'o' }, created_at: '2026-11-17T00:00:00Z', label: { name: 'bug', color: 'd73a4a' } },
    { event: 'assigned', actor: { login: 'o' }, created_at: '2026-11-17T00:01:00Z', assignee: { login: 'o' } },
    { event: 'closed', actor: { login: 'y' }, created_at: '2026-11-17T00:02:00Z', state_reason: 'not_planned' },
    { event: 'commented', actor: { login: 'y' }, created_at: '2026-11-17T00:03:00Z' },
    { event: 'cross-referenced', actor: { login: 'x' }, created_at: '2026-11-17T00:04:00Z', source: { issue: { number: 4, pull_request: {} } } },
  ])
  expect(h.map(x => `${x.who} ${x.text}`)).toEqual([
    'o added the label', 'o self-assigned this', 'y closed this as not planned', 'x mentioned this in PR #4',
  ])
  expect(h[0]!.label).toEqual({ name: 'bug', color: '#d73a4a' })
})
