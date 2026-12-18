import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const digest = value => createHash('sha256').update(value).digest('hex')
const token = () => randomBytes(32).toString('base64url')
const days = n => n * 86400000
const catalog = JSON.parse(readFileSync(new URL('../src/campaign/content/learn-catalog.json', import.meta.url)))
const questions = new Map(catalog.lessons.flatMap(l => l.quiz.map(q => [q.id, q])))
const allowedKeys = new Set(['filife.save.v3', 'filife.daily.v1', 'filife.league.v1', 'filife.onboarding', 'filife.tutorial', 'filife.settings.v1'])
const passwordHash = (value, salt) => derive(value, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })

export class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
function requireValue(condition, status, message) {
  if (!condition) throw new RequestError(status, message)
}

export function openAccounts(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const keyPath = join(directory, 'private.key')
  try { writeFileSync(keyPath, randomBytes(32), { flag: 'wx', mode: 0o600 }) }
  catch (err) { if (err.code !== 'EEXIST') throw err }
  const key = readFileSync(keyPath)
  const db = new DatabaseSync(join(directory, 'accounts.sqlite'))
  db.exec(`PRAGMA foreign_keys=ON;
    PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY, alias TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier BLOB NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0, progress TEXT, help INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, player INTEGER REFERENCES players ON DELETE CASCADE, tag TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS invites (digest TEXT PRIMARY KEY, expires INTEGER);
    CREATE TABLE IF NOT EXISTS answers (player INTEGER REFERENCES players ON DELETE CASCADE, question TEXT, correct INTEGER, PRIMARY KEY(player,question));`)
  const sql = query => db.prepare(query)
  function seal(data) {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const bytes = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()])
    return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64')
  }
  function unseal(value) {
    if (!value) return {}
    const bytes = Buffer.from(value, 'base64')
    const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
    cipher.setAuthTag(bytes.subarray(12, 28))
    return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8'))
  }
  function invite() {
    sql('DELETE FROM invites WHERE expires <= ?').run(Date.now())
    const code = token()
    sql('INSERT INTO invites VALUES (?,?)').run(digest(code), Date.now() + days(1))
    return code
  }
  function session(cookie) {
    if (!cookie || cookie.length !== 43) return null
    return sql('SELECT p.*, s.tag FROM sessions s JOIN players p ON p.id=s.player WHERE s.digest=? AND s.expires>?').get(digest(cookie), Date.now())
  }
  const attempts = new Map()
  const dummySalt = token()
  let activeHashes = 0
  async function handle(action, input, cookie, tag) {
    const player = session(cookie)
    if (action === 'session') return { data: player ? {
      alias: player.alias, tag: player.tag, revision: player.revision, storage: unseal(player.progress),
      verified: sql('SELECT COUNT(*) AS n FROM answers WHERE player=? AND correct=1').get(player.id).n,
    } : { alias: null } }
    if (action === 'register' || action === 'login' || action === 'delete') {
      const alias = action === 'delete' ? player?.alias : input.alias
      requireValue(typeof alias === 'string' && /^[a-z][a-z0-9_-]{2,23}$/.test(alias), 400, 'Use a nickname of 3–24 lowercase letters, numbers, dashes or underscores.')
      requireValue(typeof input.password === 'string' && input.password.length >= 12 && input.password.length <= 128, 400, 'Use a password between 12 and 128 characters.')
      if (action === 'register') requireValue(typeof input.invite === 'string' && input.invite.length === 43 && sql('SELECT 1 FROM invites WHERE digest=? AND expires>?').get(digest(input.invite), Date.now()), 403, 'This invitation is invalid or has expired.')
      const now = Date.now()
      for (const [a, item] of attempts) if (item.until <= now) attempts.delete(a)
      const count = attempts.get(alias) ?? { n: 0, until: now + 600000 }
      requireValue(count.n < 8 && attempts.size < 200 && activeHashes < 3, 429, 'Too many attempts. Try again later.')
      attempts.set(alias, { ...count, n: count.n + 1 })
      const existing = sql('SELECT * FROM players WHERE alias=?').get(alias)
      const salt = action === 'register' ? token() : existing?.salt ?? dummySalt
      activeHashes++
      let hash
      try { hash = await passwordHash(input.password, salt) } finally { activeHashes-- }
      if (action !== 'register') requireValue(existing && timingSafeEqual(hash, existing.verifier), 403, 'The nickname or password is incorrect.')
      db.exec('BEGIN IMMEDIATE')
      try {
        let id = existing?.id
        if (action === 'register') {
          requireValue(!sql('SELECT 1 FROM players WHERE alias=?').get(alias), 409, 'Choose another nickname.')
          requireValue(sql('DELETE FROM invites WHERE digest=? AND expires>?').run(digest(input.invite), Date.now()).changes === 1, 403, 'This invitation has already been used.')
          id = sql('INSERT INTO players(alias,salt,verifier) VALUES (?,?,?)').run(alias, salt, hash).lastInsertRowid
        }
        if (action === 'delete') {
          requireValue(player && player.tag === tag && session(cookie)?.id === id, 403, 'Sign in again.')
          sql('DELETE FROM players WHERE id=?').run(id)
          db.exec('COMMIT')
          return { data: {}, cookie: '' }
        }
        if (cookie) sql('DELETE FROM sessions WHERE digest=?').run(digest(cookie))
        sql('DELETE FROM sessions WHERE expires<=?').run(Date.now())
        const fresh = token()
        sql('INSERT INTO sessions VALUES (?,?,?,?)').run(digest(fresh), id, token(), Date.now() + days(1))
        db.exec('COMMIT')
        attempts.delete(alias)
        return { data: {}, cookie: fresh }
      } catch (e) { db.exec('ROLLBACK'); throw e }
    }
    requireValue(player && tag === player.tag, 401, 'Your session ended. Sign in again.')
    if (action === 'logout') {
      sql('DELETE FROM sessions WHERE digest=?').run(digest(cookie))
      return { data: {}, cookie: '' }
    }
    if (action === 'save') {
      const entries = input.storage
      requireValue(entries && Object.getPrototypeOf(entries) === Object.prototype && Object.entries(entries).every(([k,v]) => (allowedKeys.has(k) || k.startsWith('filife.save.unreadable.')) && typeof v === 'string'), 400, 'Invalid save.')
      requireValue(Number.isSafeInteger(input.revision), 400, 'Missing save version.')
      const result = sql('UPDATE players SET progress=?,revision=revision+1 WHERE id=? AND revision=?').run(seal(entries), player.id, input.revision)
      requireValue(result.changes === 1, 409, 'A newer save exists. Reload to continue from that save.')
      return { data: { revision: input.revision + 1 } }
    }
    if (action === 'answer') {
      const q = questions.get(input.question)
      requireValue(q && Number.isInteger(input.option) && input.option >= 0 && input.option < q.options.length, 400, 'Invalid answer.')
      sql('INSERT OR IGNORE INTO answers VALUES (?,?,?)').run(player.id, q.id, Number(input.option === q.answer_index))
      return { data: { verified: sql('SELECT COUNT(*) AS n FROM answers WHERE player=? AND correct=1').get(player.id).n } }
    }
    if (action === 'export') return { data: { answers: sql('SELECT question,correct FROM answers WHERE player=? ORDER BY question').all(player.id) } }
    if (action === 'help') {
      sql('UPDATE players SET help=1 WHERE id=?').run(player.id)
      return { data: {} }
    }
    throw new RequestError(404, 'Unknown action.')
  }
  return { handle, invite, requests: () => sql('SELECT alias FROM players WHERE help=1').all(), close: () => db.close() }
}
