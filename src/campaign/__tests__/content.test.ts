import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import catalogRaw from '../content/learn-catalog.json'
import { RAW_PACKS, categories, eventsById, eventsByRole, getEvent, lessonForEvent, lessons, lessonsById } from '../content'
import { ROLES } from '../roles'
import { selectPositions } from '../selection'
import { validateCatalog, validatePack } from '../validate'
import { ALL_ROLES } from './helpers'

const versions = new Map(lessons.map((l) => [l.id, l.version]))

describe('campaign packs', () => {
  for (const role of ALL_ROLES) it(`${role} passes the runtime validator`, () => {
    assert.deepStrictEqual(validatePack(RAW_PACKS[role], ROLES[role], versions), [])
  })

  for (const role of ALL_ROLES) it(`${role} has 70 events in 25/25/20 banks with 20 required (8/7/5)`, () => {
    const evs = eventsByRole[role]
    assert.strictEqual(new Set(evs.map((e) => e.id)).size, 70)
    assert.deepStrictEqual([1, 2, 3].map((c) => evs.filter((e) => e.chapter === c).length), [25, 25, 20])
    assert.deepStrictEqual([1, 2, 3].map((c) => evs.filter((e) => e.chapter === c && e.required).length), [8, 7, 5])
    assert.equal((evs.flatMap((e) => e.choices)).length, 280)
  })

  it('has 280 events and 1,120 decisions in total', () => {
    assert.equal((Object.keys(eventsById)).length, 280)
  })

  for (const role of ALL_ROLES) it(`${role}: every event has a choice that spends nothing and links a catalog lesson`, () => {
    for (const e of eventsByRole[role]) {
      assert.strictEqual(e.choices.some((c) => !c.money.some((m) => m.op === 'spend')), true)
      assert.notStrictEqual(lessonForEvent(e), undefined)
      assert.strictEqual(lessonForEvent(e).version, e.lessonVersion)
    }
  })

  it('uses name tokens and no earlier planning names in protagonist text', () => {
    const tokens = { college: '{collegeName}', adult: '{adultName}', business: '{businessName}', athlete: '{athleteName}' }
    for (const role of ALL_ROLES) {
      const text = eventsByRole[role].map((e) => e.scenario).join(' ')
      assert.ok((text).includes(tokens[role]))
      assert.doesNotMatch(text, /\b(Jordan|Maya|Dev Patel|Marcus)\b/)
    }
  })

  it('gives every lesson its own outcome text in practice, advice, records and review scenes, and in all of college', () => {
    for (const role of ALL_ROLES) {
      const lessonFor = new Map<string, string>()
      for (const e of eventsByRole[role]) {
        if (role !== 'college' && !['practice', 'advice', 'records', 'review'].includes(e.mode)) continue
        for (const c of e.choices) {
          const owner = role === 'college' ? e.id + c.id : e.lessonId
          assert.strictEqual(lessonFor.get(c.outcomeText) ?? owner, owner, `${e.id} ${c.id} repeats another scene`)
          lessonFor.set(c.outcomeText, owner)
        }
      }
    }
  })

  it('starts college with zero debt and treats the $5,000 loan as hypothetical', () => {
    assert.deepStrictEqual(ROLES.college.initialAccounts, { checking: 25000, savings: 15000 })
    assert.match(getEvent('C221').scenario, /hypothetical|practice comparison/)
  })

  it('rejects a broken pack and a broken catalog', () => {
    const bad = structuredClone(RAW_PACKS.adult) as { events: { choices: { money: unknown[]; delayed_effects: unknown[] }[]; lesson_id: string }[] }
    bad.events[0].choices[0].money.push({ type: 'teleport', amount_cents: 1 })
    bad.events[1].lesson_id = 'not_a_lesson'
    const withIncome = bad.events.find((e) => e.choices.some((c) => c.delayed_effects.length))!
    withIncome.choices.find((c) => c.delayed_effects.length)!.delayed_effects = []
    const errors = validatePack(bad, ROLES.adult, versions)
    assert.strictEqual(errors.some((e) => e.includes('unknown operation')), true)
    assert.strictEqual(errors.some((e) => e.includes('not in the catalog')), true)
    assert.strictEqual(errors.some((e) => e.includes('does not mirror')), true)

    const badCat = structuredClone(catalogRaw) as { lessons: { prerequisites: string[]; quiz: unknown[]; difficulty: string }[] }
    badCat.lessons[0].prerequisites = [lessons[1].id]
    badCat.lessons[1].prerequisites = [lessons[0].id]
    badCat.lessons[2].quiz.pop()
    badCat.lessons[3].difficulty = 'hard'
    badCat.lessons[4].prerequisites = ['stocks']
    const lessonOf = new Map(Object.values(eventsById).map((e) => [e.id, e.lessonId]))
    const catErrors = validateCatalog(badCat, lessonOf)
    assert.strictEqual(catErrors.some((e) => e.includes('cycle')), true)
    assert.strictEqual(catErrors.some((e) => e.includes('two questions')), true)
    assert.strictEqual(catErrors.some((e) => e.includes('difficulty must be')), true)
    assert.strictEqual(catErrors.some((e) => e.includes('harder level')), true)
  })
})

describe('Learn catalog', () => {
  it('puts every lesson in one of three levels, each with lessons', () => {
    for (const level of ['starter', 'builder', 'expert']) assert.ok(lessons.some((l) => l.difficulty === level), level)
    assert.strictEqual(lessons.every((l) => ['starter', 'builder', 'expert'].includes(l.difficulty)), true)
  })

  it('has 80 lessons in 19 populated categories, each lesson in exactly one', () => {
    assert.equal((lessons).length, 80)
    assert.equal((categories).length, 19)
    assert.strictEqual(categories.every((c) => c.lessonIds.length > 0), true)
    const placed = categories.flatMap((c) => c.lessonIds)
    assert.strictEqual(new Set(placed).size, 80)
    assert.equal((placed).length, 80)
  })

  it('has 160 unique canonical questions and an 800-coin ceiling', () => {
    const qids = lessons.flatMap((l) => l.quiz.map((q) => q.id))
    assert.strictEqual(new Set(qids).size, 160)
    assert.strictEqual(qids.length * 5, 800)
  })

  it('links every related event back to an event that teaches the lesson', () => {
    for (const l of lessons) for (const ref of l.eventRefs) assert.strictEqual(getEvent(ref.eventId).lessonId, l.id)
    for (const e of Object.values(eventsById)) assert.strictEqual(lessonsById[e.lessonId].eventRefs.some((r) => r.eventId === e.id), true)
  })

  it('shares one canonical lesson across lives instead of copies', () => {
    const stocksUsers = new Set(Object.values(eventsById).filter((e) => e.lessonId === 'stocks').map((e) => e.role))
    assert.ok((stocksUsers.size) > 1)
    assert.equal((lessons.filter((l) => l.title === lessonsById.stocks.title)).length, 1)
  })
})

describe('selection', () => {
  for (const role of ALL_ROLES) it(`${role}: 40 positions, 15/15/10, every required event, stable per seed`, () => {
    const required = eventsByRole[role].filter((e) => e.required).map((e) => e.id)
    assert.deepStrictEqual(selectPositions(role, 7), selectPositions(role, 7))
    for (let seed = 1; seed < 40; seed++) {
      const pos = selectPositions(role, seed)
      assert.equal((pos).length, 40)
      assert.deepStrictEqual([1, 2, 3].map((c) => pos.filter((p) => p.chapter === c).length), [15, 15, 10])
      for (const id of required) assert.strictEqual(pos.some((p) => p.eventId === id), true)
      for (const p of pos) assert.deepStrictEqual([getEvent(p.eventId).chapter, getEvent(p.eventId).slot, getEvent(p.eventId).role], [p.chapter, p.slot, role])
    }
  })

  for (const role of ALL_ROLES) it(`${role}: every alternative is reachable across seeds`, () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 400; seed++) for (const p of selectPositions(role, seed)) seen.add(p.eventId)
    assert.strictEqual(seen.size, 70)
  })
})
