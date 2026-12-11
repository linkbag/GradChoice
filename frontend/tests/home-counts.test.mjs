import assert from 'node:assert/strict'
import test from 'node:test'
import { parseHomeCounts } from '../src/types/homeCounts.ts'
import { onRequest } from '../functions/api/[[path]].ts'

const snapshot = { total_supervisors: 0, total_ratings: 0, total_schools: 0, as_of: '2025-06-01T08:00:00+08:00' }

test('snapshots preserve real zeroes, normalize dates and retain only public fields', () => {
  assert.deepEqual(parseHomeCounts({ ...snapshot, extra: 17 }), { ...snapshot, as_of: '2025-06-01T00:00:00.000Z' })
  for (const change of [{ total_schools: 1 }, { total_ratings: -1 }, { total_supervisors: '0' },
    { as_of: 'yesterday' }, { as_of: '2999-01-01T00:00:00Z' }]) {
    assert.equal(parseHomeCounts({ ...snapshot, ...change }), null)
  }
})

test('the proxy stores complete public GETs and keeps credentialed responses private', async t => {
  const entries = new Map()
  t.mock.method(globalThis, 'fetch', async request => new Response(
    request.method === 'HEAD' ? null : JSON.stringify(snapshot),
    { headers: { 'Cache-Control': 'public, s-maxage=900' } },
  ))
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'caches')
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: {
    async match(key) { return entries.get(key.url)?.clone() },
    async put(key, response) { entries.set(key.url, response) },
  } } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'caches', previous)
    else delete globalThis.caches
  })
  async function read(init) {
    const pending = []
    const response = await onRequest({
      request: new Request('https://example.test/api/analytics/home-counts', init),
      env: {}, waitUntil: promise => pending.push(promise),
    })
    await Promise.all(pending)
    return response
  }
  await read({ method: 'HEAD' })
  assert.equal(entries.size, 0)
  const first = await read()
  assert.equal(first.headers.get('x-edge-cache'), 'MISS')
  const hit = await read()
  assert.equal(hit.headers.get('x-edge-cache'), 'HIT')
  assert.deepEqual(await hit.json(), snapshot)
  assert.equal(await (await read({ method: 'HEAD' })).text(), '')
  for (const headers of [{ Authorization: 'Bearer test' }, { Cookie: 'test=1' }]) {
    const personal = await read({ headers })
    assert.equal(personal.headers.get('x-edge-cache'), 'BYPASS')
    assert.equal(personal.headers.get('cache-control'), 'private, no-store')
  }
})
