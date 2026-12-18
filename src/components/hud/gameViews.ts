import type { GameView } from '../../lib/settings'
import type { IconName } from '../world/sprites'

/** The two Game view choices, worded the same in Settings and in the first-time question. */
export const GAME_VIEWS: { id: GameView; label: string; icon: IconName; about: string }[] = [
  { id: 'simple', label: 'Simple view', icon: 'road', about: 'Just your story and lessons. Compete, Shop and Profile wait in the More button.' },
  { id: 'full', label: 'Full view', icon: 'star', about: 'Everything on screen: Compete, Shop, Profile and progress cards.' },
]
