import type { TabId } from '../types/game'

const tabs: TabId[] = ['home', 'life', 'learn', 'compete', 'shop', 'profile', 'settings']

// Tabs live in the URL hash (#/learn) so refresh, back/forward, and shared
// links work on static hosting like GitHub Pages without server rewrites.
// 'showcase' is the art-direction sheet: reachable by URL in local development only, never in the nav.
export function tabFromHash(hash: string, showcase: boolean = import.meta.env.DEV): TabId {
  const id = hash.replace(/^#\/?/, '').split('/')[0]
  if (id === 'showcase') return showcase ? 'showcase' : 'home'
  return (tabs as string[]).includes(id) ? (id as TabId) : 'home'
}

export const hashFor = (tab: TabId) => (tab === 'home' ? '' : `#/${tab}`)
