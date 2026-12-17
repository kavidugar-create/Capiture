// Report-only content check: reading level and repeated text. It never fails the build.
// Run: npm run content:report
// shortcut: Flesch-Kincaid with a rough syllable counter; a grade estimate, not a reading-level certification.
import { readFileSync } from 'node:fs'

const dir = new URL('../src/campaign/content/', import.meta.url)
const load = name => JSON.parse(readFileSync(new URL(name, dir), 'utf8'))
const PACKS = ['college-v2-events.json', 'adult-events.json', 'business-events.json', 'athlete-events.json']
const TARGET_GRADE = 6 // upper elementary / middle school

function syllables(word) {
  let w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (w.length <= 3) return 1
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '')
  return w.match(/[aeiouy]{1,2}/g)?.length ?? 1
}

export function grade(text) {
  const words = text.split(/\s+/).filter(w => /[a-z]/i.test(w))
  if (!words.length) return 0
  const sentences = Math.max(1, (text.match(/[.!?]+(\s|$)/g) ?? []).length)
  const syl = words.reduce((sum, w) => sum + syllables(w), 0)
  return 0.39 * (words.length / sentences) + 11.8 * (syl / words.length) - 15.59
}

const fmt = n => n.toFixed(1)
const stats1 = v => [...v].sort((x, y) => x - y)[Math.floor(v.length / 2)]
function stats(values) {
  const a = [...values].sort((x, y) => x - y)
  const at = q => a[Math.min(a.length - 1, Math.floor(a.length * q))]
  return `median ${fmt(at(0.5))}, 90th pct ${fmt(at(0.9))}, max ${fmt(a[a.length - 1])}, over grade ${TARGET_GRADE}: ${a.filter(v => v > TARGET_GRADE).length}/${a.length}`
}

function repeats(texts, label, min = 5) {
  const counts = new Map()
  for (const t of texts.filter(Boolean)) {
    // Sentences are compared one by one so a shared closing line is caught even inside longer text.
    for (const s of t.split(/(?<=[.!?])\s+/)) if (s.length > 20) counts.set(s, (counts.get(s) ?? 0) + 1)
  }
  const top = [...counts].filter(([, n]) => n >= min).sort((x, y) => y[1] - x[1]).slice(0, 5)
  console.log(`  ${label}: ${new Set(texts).size} distinct of ${texts.length}`)
  for (const [s, n] of top) console.log(`    ${n}x "${s.length > 90 ? s.slice(0, 87) + '...' : s}"`)
}

function report() {
  console.log(`Content report (Flesch-Kincaid grade estimates; target about grade ${TARGET_GRADE} or lower)\n`)
  const cat = load('learn-catalog.json')
  const lessons = cat.lessons.map(l => ({ id: l.id, g: grade(l.sentences.join(' ')) }))
  console.log(`Learn lessons (${lessons.length}): ${stats(lessons.map(l => l.g))}`)
  console.log('  hardest:', lessons.sort((a, b) => b.g - a.g).slice(0, 8).map(l => `${l.id} ${fmt(l.g)}`).join(', '))
  for (const [level, aim] of [['starter', 4], ['builder', 6], ['expert', 7]]) {
    const inLevel = cat.lessons.filter(l => l.difficulty === level).map(l => ({ id: l.id, g: grade(l.sentences.join(' ')) }))
    if (!inLevel.length) continue
    const over = inLevel.filter(l => l.g > aim).map(l => `${l.id} ${fmt(l.g)}`)
    console.log(`  level ${level} (${inLevel.length} lessons, aim grade ${aim} or lower): median ${fmt(stats1(inLevel.map(l => l.g)))}; above aim: ${over.length ? over.join(', ') : 'none'}`)
  }
  const quiz = cat.lessons.flatMap(l => l.quiz.map(q => grade(`${q.prompt} ${q.options.join('. ')}. ${q.explanation}`)))
  console.log(`Quiz questions (${quiz.length}): ${stats(quiz)}\n`)

  for (const file of PACKS) {
    const events = load(file).events
    const choices = events.flatMap(e => e.choices)
    console.log(`${file} (${events.length} events, ${choices.length} choices)`)
    console.log(`  scenarios: ${stats(events.map(e => grade(e.scenario)))}`)
    console.log(`  choices: ${stats(choices.map(c => grade(`${c.label}. ${c.reason} ${c.outcome_text ?? ''}`)))}`)
    repeats(choices.map(c => c.reason), 'choice reasons')
    repeats(choices.map(c => c.outcome_text), 'outcome text')
    console.log()
  }
}

try {
  report()
} catch (err) {
  // Report-only: a content shape change should be visible, not break anyone's workflow.
  console.error('content report could not finish:', err.message)
}
