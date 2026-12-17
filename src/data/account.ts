import { accountPreset } from '../sprites/catalog'
import type { PlayerAccount } from '../types/game'

// Starting equipment and progress for a new player.
export const sampleAccount: PlayerAccount = {
  username: 'Capiture',
  title: 'Budget Apprentice',
  knowledgeLevel: 1,
  xp: 0,
  xpToNext: 500,
  fiCoins: 250,
  streakDays: 0,
  lessonsCompleted: 0,
  dailyChallenge: { topic: 'Budgeting Basics', answered: 0, total: 5, rewardCoins: 20 },
  nextCosmetic: { name: 'Graduation Cap', unlockLevel: 8 },
  mastery: { topic: 'Lessons completed', percent: 0 },
  badges: [],
  accessories: ['Round Glasses', 'Teal Cap'],
  appearance: accountPreset,
}
