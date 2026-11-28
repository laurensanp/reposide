import { expect, test } from 'claude-code/testing'
import { nextVersion } from '../hooks/register'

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
    if (cmd.startsWith('git log --format=%B')) return ok('Add a radar\x00Fix a typo in the panel\x00')
    if (cmd === 'git show HEAD:README.md') return ok('Get it on [Modrinth](https://modrinth.com/mod/weiter).')
    if (cmd.startsWith('curl -sf --max-time 15 -A github-panel https://api.modrinth.com/v2/project/weiter')) return ok(JSON.stringify({ status: 'approved', downloads: 1234, followers: 5 }))
    return { value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  const ui = await $.ui.mount({ plugin: 'github-panel', component: 'Pane', requestId: 'github-panel', surface: 'desktop',
    props: { title: 'GitHub', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any)
  const seen = async (q: any) => {
    for (let i = 0; i < 100; i++) { const hit = await ui.find(q); if (hit) return hit; await new Promise(r => setTimeout(r, 10)) }
    return undefined
  }
  expect(await seen({ type: 'Text', text: /2 commits since/ }), 'commits since').toBeDefined()
  expect(await seen({ type: 'Text', text: /v1\.1\.0/ }), 'next version').toBeDefined()
  expect(await seen({ type: 'Text', text: /1\.2k/ }), 'Modrinth downloads').toBeDefined()
  expect(calls.filter(c => c.includes('api.modrinth.com')).length, 'Modrinth asked once').toBe(1)
  await ui.unmount()
})
