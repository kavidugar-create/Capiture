import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { eventLessonKey, getEvent, lessonForEvent, lessonsById } from '../content'
import { acknowledgeQuestion, answerQuestion, chooseOption, progress, type Ctx } from '../engine'
import { acknowledgeLesson, answerLesson, mergeMastery, totalCoins, type PlayerProgress } from '../mastery'
import { createRun } from '../run'
import { finishLesson, freshPlayer, newCtx, play } from './helpers'

const budget = lessonsById.budget
const [q1, q2] = budget.quiz
const wrong = (q: { answer_index: number }) => (q.answer_index + 1) % 3
const learnAll = (p: PlayerProgress, lesson = budget, correct = true) => {
  for (const q of lesson.quiz) {
    p = answerLesson(p, lesson, q.id, correct ? q.answer_index : wrong(q), 1, 'learn')
    p = acknowledgeLesson(p, lesson, q.id, 'learn')
  }
  return p
}

describe('lesson rewards', () => {
  it('pays 5 FiCoins per correct first answer, at most 10 per lesson', () => {
    let p = freshPlayer()
    p = answerLesson(p, budget, q1.id, q1.answer_index, 1, 'learn')
    assert.strictEqual(totalCoins(p), 5)
    p = answerLesson(p, budget, q2.id, q2.answer_index, 2, 'learn')
    assert.strictEqual(totalCoins(p), 10)
    p = answerLesson(p, budget, q2.id, q2.answer_index, 3, 'learn')
    assert.strictEqual(totalCoins(p), 10)
  })

  it('records a wrong first answer and never pays for the retry', () => {
    let p = answerLesson(freshPlayer(), budget, q1.id, wrong(q1), 1, 'learn')
    p = answerLesson(p, budget, q1.id, q1.answer_index, 2, 'learn')
    assert.strictEqual(totalCoins(p), 0)
    assert.deepStrictEqual(p.mastery['budget@1'].receipts[q1.id], { correct: false, coins: 0, at: 1 })
  })

  it('completes on acknowledging both explanations, even with wrong answers', () => {
    let p = learnAll(freshPlayer(), budget, false)
    assert.strictEqual(p.mastery['budget@1'].completed, true)
    assert.strictEqual(totalCoins(p), 0)
    p = answerLesson(p, budget, q1.id, q1.answer_index, 9, 'learn')
    assert.strictEqual(totalCoins(p), 0) // a review never pays
  })

  it('Learn first makes the story event a review with no reward', () => {
    const player = learnAll(freshPlayer())
    const ctx = progress({ run: createRun('adult', 3), player })
    assert.strictEqual(getEvent(ctx.run.current!.eventId).lessonId, 'budget')
    assert.partialDeepStrictEqual(ctx.run.current, { mode: 'review', stage: 'decide' })
    assert.strictEqual(totalCoins(ctx.player), 10)
  })

  it('story first marks the lesson completed for Learn', () => {
    const ctx = finishLesson(progress(newCtx('business', 2)))
    assert.strictEqual(ctx.player.mastery[eventLessonKey(getEvent(ctx.run.current!.eventId))].completed, true)
    const again = answerLesson(ctx.player, budget, q1.id, q1.answer_index, 99, 'learn')
    assert.strictEqual(totalCoins(again), totalCoins(ctx.player))
  })

  it('another character meets the same lesson as a review, with that character’s own money', () => {
    const college = play(newCtx('college', 4), { stopAt: 1 })
    const coins = totalCoins(college.player)
    const athlete = progress({ run: createRun('athlete', 4), player: college.player })
    assert.strictEqual(athlete.run.current!.mode, 'review')
    assert.strictEqual(totalCoins(athlete.player), coins)
    assert.strictEqual(athlete.run.accounts.checking, 1500000)
  })

  it('pays only once when Learn answers a question the open story event already answered', () => {
    let ctx: Ctx = progress(newCtx('adult', 5))
    const lesson = lessonForEvent(getEvent(ctx.run.current!.eventId))
    const q = lesson.quiz[0]
    ctx = answerQuestion(ctx, q.id, q.answer_index, 10)
    const learnView = answerLesson(ctx.player, lesson, q.id, q.answer_index, 11, 'learn')
    assert.strictEqual(totalCoins(learnView), 5)
  })

  it('finishing the lesson in Learn while the story quiz is open does not strand the event', () => {
    let ctx: Ctx = progress(newCtx('adult', 5))
    const lesson = lessonForEvent(getEvent(ctx.run.current!.eventId))
    ctx = { ...ctx, player: learnAll(ctx.player, lesson) }
    for (const q of lesson.quiz) {
      ctx = answerQuestion(ctx, q.id, q.answer_index, 20)
      ctx = acknowledgeQuestion(ctx, q.id)
    }
    assert.strictEqual(ctx.run.current!.stage, 'decide')
    assert.strictEqual(totalCoins(ctx.player), 10)
    assert.strictEqual(chooseOption(ctx, 'D').run.current!.stage, 'done')
  })

  it('merging two open views keeps one receipt per question and never double pays', () => {
    const base = freshPlayer()
    const tabA = answerLesson(base, budget, q1.id, q1.answer_index, 100, 'learn')
    const tabB = answerLesson(base, budget, q1.id, wrong(q1), 50, 'story')
    const merged = mergeMastery(tabA.mastery, tabB.mastery)
    assert.deepStrictEqual(Object.keys(merged['budget@1'].receipts), [q1.id])
    assert.strictEqual(merged['budget@1'].receipts[q1.id].at, 50) // the earlier answer wins
    assert.strictEqual(totalCoins({ coinBase: 0, mastery: merged }), 0)
    const both = mergeMastery(tabA.mastery, tabA.mastery)
    assert.strictEqual(totalCoins({ coinBase: 0, mastery: both }), 5)
  })

  it('ignores questions that do not belong to the lesson', () => {
    const p = answerLesson(freshPlayer(), budget, lessonsById.stocks.quiz[0].id, 0, 1, 'learn')
    assert.deepStrictEqual(p.mastery, {})
  })
})
