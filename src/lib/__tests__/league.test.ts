import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { botTimeline, currentLeague, daysUntilReset, DUEL_SECONDS, leagueStore, recordDuel, rivalRightAt, XP_PER_CORRECT } from '../league'

describe('league', () => {
  it('records a duel once, however many times it is reported', () => {
    const start = currentLeague()
    assert.strictEqual(recordDuel('duel-a', 4, 2), true)
    assert.strictEqual(recordDuel('duel-a', 4, 2), false)
    assert.strictEqual(recordDuel('duel-a', 9, 0), false)
    const after = leagueStore.get()
    assert.strictEqual(after.myXp - start.myXp, 4 * XP_PER_CORRECT)
    assert.strictEqual(after.rivalXp - start.rivalXp, 2 * XP_PER_CORRECT)
    assert.equal((after.duels.filter((d) => d.id === 'duel-a')).length, 1)
  })

  it('counts only the rival answers given by a moment, and all of them by the end', () => {
    const bot = botTimeline(currentLeague().rival, 'seed')
    assert.strictEqual(rivalRightAt(bot, 0), 0)
    const full = rivalRightAt(bot, DUEL_SECONDS)
    assert.strictEqual(full, bot.filter((b) => b.correct).length)
    for (let t = 0; t < DUEL_SECONDS; t += 5) assert.ok((rivalRightAt(bot, t)) <= rivalRightAt(bot, t + 5))
  })

  it('resets on Monday', () => {
    assert.strictEqual(daysUntilReset(new Date(2026, 9, 26)), 7) // a Monday
    assert.strictEqual(daysUntilReset(new Date(2026, 10, 1)), 1) // the Sunday after
  })
})
