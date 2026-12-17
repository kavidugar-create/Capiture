import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openAccounts } from './accounts.mjs'

test('invited accounts keep independent saves, credentials, answers and sessions', async () => {
  const service = openAccounts(mkdtempSync(join(tmpdir(), 'capiture-account-test-')))
  const password = 'synthetic test phrase only'
  try {
    const invite = service.invite()
    const a = await service.handle('register', { alias: 'sample_a', password, invite })
    await assert.rejects(service.handle('register', { alias: 'sample_b', password, invite }), { status: 403 })
    const b = await service.handle('register', { alias: 'sample_b', password, invite: service.invite() })
    const session = async cookie => (await service.handle('session', {}, cookie)).data
    const first = await session(a.cookie)
    const other = await session(b.cookie)
    const call = (name, data) => service.handle(name, data, a.cookie, first.tag)
    await call('save', { revision: 0, storage: { 'filife.tutorial': 'done' } })
    await assert.rejects(call('save', { revision: 0, storage: {} }), { status: 409 })
    assert.deepEqual((await session(b.cookie)).storage, {})
    assert.equal((await session(a.cookie)).storage['filife.tutorial'], 'done')
    await assert.rejects(service.handle('save', { revision: 1, storage: {} }, b.cookie, first.tag), { status: 401 })
    await call('answer', { question: 'budget.v1.q1', option: 0 })
    await call('answer', { question: 'budget.v1.q1', option: 1 })
    assert.equal((await call('export', {})).data.answers.length, 1)
    assert.equal((await service.handle('export', {}, b.cookie, other.tag)).data.answers.length, 0)
    await call('help', {})
    assert.equal(service.requests()[0].alias, 'sample_a')
    await call('logout', {})
    assert.equal((await session(a.cookie)).alias, null)
    await assert.rejects(service.handle('login', { alias: 'sample_a', password: 'incorrect password' }), { status: 403 })
    const fresh = await service.handle('login', { alias: 'sample_a', password })
    const signed = await session(fresh.cookie)
    assert.equal(signed.revision, 1)
    // A save that lost a sync conflict must not stop the player from deleting the account.
    await assert.rejects(service.handle('save', { revision: 0, storage: {} }, fresh.cookie, signed.tag), { status: 409 })
    await service.handle('delete', { password }, fresh.cookie, signed.tag)
    assert.equal((await session(fresh.cookie)).alias, null)
    assert.deepEqual(service.requests(), [])
    assert.equal((await session(b.cookie)).alias, 'sample_b')
  } finally { service.close() }
})

