// @vitest-environment node
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import api from './index.js'

// A real Postgres runs in this process. Only Flow's answers are made up.
const ALICE = '0x0000000000000001'
const BOB = '0x0000000000000002'
const [T1, T2, T3] = ['1', '2', '3'].map((n) => n.repeat(64))
const db = new PGlite()
let chain

const event = (type, side, address, amount) => ({
  type: `A.7e60df042a9c0868.FlowToken.Tokens${type}`,
  payload: btoa(JSON.stringify({ value: { fields: [
    { name: 'amount', value: { type: 'UFix64', value: amount } },
    { name: side, value: { type: 'Optional', value: { type: 'Address', value: address } } },
  ] } })),
})
const paid = (tx, from, to, amount, extra = {}) => {
  chain[tx] = { from, time: new Date(Date.now() + 1000).toISOString(), result: {
    status: 'Sealed', status_code: 0, error_message: '', block_id: tx,
    events: [event('Withdrawn', 'from', from, amount), event('Deposited', 'to', to, amount)] }, ...extra }
}

beforeAll(async () => {
  process.env.DATABASE_URL = 'postgres://user:pass@ep-test.example.test/db'
  await db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  vi.stubGlobal('fetch', async (url, options) => {
    if (url === 'https://api.example.test/sql') {
      const { query, params } = JSON.parse(options.body)
      try {
        return Response.json({ rows: (await db.query(query, params)).rows })
      } catch (error) {
        return Response.json({ message: error.message, code: error.code }, { status: 400 })
      }
    }
    const [, kind, id] = url.match(/v1\/(\w+)\/(\w+)$/)
    const tx = chain[id]
    if (!tx) return new Response('', { status: 404 })
    if (kind === 'transactions') return Response.json({ authorizers: [tx.from.slice(2)] })
    return Response.json(kind === 'blocks' ? [{ header: { timestamp: tx.time } }] : tx.result)
  })
})
beforeEach(async () => { chain = {}; await db.exec('DELETE FROM loans') })

const send = async (path, body) => {
  const res = await api.fetch(new Request(`http://api${path}`, body && { method: 'POST', body: JSON.stringify(body) }))
  return { status: res.status, data: await res.json() }
}
const ask = async (amount = '5.0') => (await send('/loans', { amount, reason: 'stock', wallet_address: ALICE })).data

test('a loan is asked for, funded and repaid', async () => {
  const { id } = await ask()
  paid(T1, BOB, ALICE, '5.00000000')
  expect((await send(`/loans/${id}/fund`, { tx: T1, lender: BOB })).data).toMatchObject({ lender: BOB, repaid: false })
  expect((await send(`/loans/${id}/fund`, { tx: T1, lender: BOB })).status).toBe(200) // sent twice
  paid(T2, ALICE, BOB, '5.00000000', { time: new Date(Date.now() + 5000).toISOString() })
  expect((await send(`/loans/${id}/repay`, { tx: T2 })).data.repaid).toBe(true)
  expect((await send('/loans')).data).toEqual([])
})

test('payments that do not fit are refused', async () => {
  const { id } = await ask()
  const fund = async () => (await send(`/loans/${id}/fund`, { tx: T1, lender: BOB })).status
  paid(T1, BOB, ALICE, '4.00000000'); expect(await fund()).toBe(422) // amount
  paid(T1, BOB, BOB, '5.00000000'); expect(await fund()).toBe(422) // receiver
  paid(T1, ALICE, ALICE, '5.00000000'); expect(await fund()).toBe(422) // sender
  paid(T1, BOB, ALICE, '5.00000000', { time: '2024-01-01T00:00:00Z' }); expect(await fund()).toBe(422) // old
  paid(T1, BOB, ALICE, '5.00000000'); chain[T1].result.status_code = 1; expect(await fund()).toBe(422) // failed
  expect((await send(`/loans/${id}`)).data.lender).toBe(null)
})

test('one payment cannot fund two loans, and a loan is funded once', async () => {
  const [a, b] = [await ask(), await ask()]
  paid(T1, BOB, ALICE, '5.00000000'); paid(T3, BOB, ALICE, '5.00000000')
  expect((await send(`/loans/${a.id}/fund`, { tx: T1, lender: BOB })).status).toBe(200)
  expect((await send(`/loans/${b.id}/fund`, { tx: T1, lender: BOB })).status).toBe(409)
  expect((await send(`/loans/${a.id}/fund`, { tx: T3, lender: BOB })).status).toBe(409)
})

test('bad input is refused', async () => {
  const good = { amount: '5', reason: 'stock', wallet_address: ALICE }
  for (const bad of [{ amount: '0' }, { amount: 5 }, { amount: '-1' }, { reason: ' ' }, { reason: 'x'.repeat(501) }, { wallet_address: 'x' }]) {
    expect((await send('/loans', { ...good, ...bad })).status).toBe(400)
  }
  const { id } = await ask()
  expect((await send(`/loans/${id}/fund`, { tx: T1, lender: ALICE })).status).toBe(400)
  expect((await send(`/loans/${id}/repay`, { tx: T1 })).status).toBe(409)
  expect((await send('/other')).status).toBe(404)
})

test('a wallet can have 3 open loans', async () => {
  for (let i = 0; i < 3; i++) await ask()
  expect((await send('/loans', { amount: '5', reason: 'x', wallet_address: ALICE })).status).toBe(429)
})
