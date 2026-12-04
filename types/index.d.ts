export type Tab = 'code' | 'commits' | 'releases' | 'prs' | 'issues' | 'repos'
export type Filter = 'open' | 'closed' | 'all'
export type Sub = 'conversation' | 'commits' | 'files'
/** Something opened inside the panel: an issue or PR by number, a commit by sha, a release by tag, a log by its URL or block id. */
export type Detail = { kind: 'issue' | 'pr' | 'commit' | 'release' | 'image' | 'log' | 'stars' | 'forks' | 'fork'; id: string }
export type View = { tab: Tab; dir: string; file: string | null; filter: Filter; stack: Detail[]; sub: Sub }

declare module 'claude-code' {
  interface PluginState {
    'reposide': { view: Shaped<View> }
  }
}
