import { lessons } from '../campaign/content'

/** Every badge there is, in the order they are earned: `count` is lessons completed. */
export const badgeGoals = [
  { count: 1, name: 'First Lesson' },
  { count: 10, name: 'Study Regular' },
  { count: 25, name: 'Money Explorer' },
  { count: 50, name: 'Lesson Pro' },
  { count: lessons.length, name: 'Library Scholar' },
]
