import { expect, test } from 'vitest'
import { newLoan, nextStep, toAmount } from './rules'

const ALICE = '0x0000000000000001'
const BOB = '0x0000000000000002'

test('amounts get the form Flow needs', () => {
  expect(toAmount('10')).toBe('10.0')
  expect(toAmount(' 2.5 ')).toBe('2.5')
  for (const bad of ['', '0', '0.0', '-1', 'abc', '1e3', '1.123456789', null]) expect(() => toAmount(bad)).toThrow()
})

test('a request needs a wallet and a reason', () => {
  expect(newLoan({ amount: '5', reason: ' stock ', address: ALICE }))
    .toEqual({ amount: '5.0', wallet_address: ALICE, reason: 'stock' })
  expect(() => newLoan({ amount: '5', reason: 'x', address: null })).toThrow(/wallet/)
  expect(() => newLoan({ amount: '5', reason: ' ', address: ALICE })).toThrow(/what the loan/)
})

test('who can do what', () => {
  const open = { wallet_address: ALICE, lender: null, repaid: false }
  const funded = { ...open, lender: BOB }
  expect(nextStep(open, BOB)).toBe('lend')
  expect(nextStep(open, ALICE)).toBe('waiting')
  expect(nextStep(funded, ALICE)).toBe('repay')
  expect(nextStep(funded, BOB)).toBe('funded')
  expect(nextStep({ ...funded, repaid: true }, ALICE)).toBe('done')
})
