import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const ALICE = '0x0000000000000001'
const BOB = '0x0000000000000002'
const mock = vi.hoisted(() => ({ wallet: null, loans: [] }))

vi.mock('./flow', () => ({
  watchWallet: (cb) => { cb(mock.wallet); return () => {} },
  connectWallet: vi.fn(),
  disconnectWallet: vi.fn(),
  sendFlow: vi.fn(async (to, amount, onSent) => { onSent('payment1'); return 'payment1' }),
}))
vi.mock('./loans', () => ({
  addLoan: vi.fn(async () => {}),
  listLoans: vi.fn(async () => mock.loans),
  getLoan: vi.fn(async (id) => mock.loans.find((l) => l.id === id)),
  rememberPayment: vi.fn(),
  recordPayment: vi.fn(async () => {}),
  recordWaiting: vi.fn(async () => {}),
}))

import App from './App'
import * as flow from './flow'
import * as db from './loans'

const loan = { id: 'a', amount: '5.0', reason: 'stock', wallet_address: ALICE, lender: null, repaid: false }
const open = (path) => { window.history.pushState({}, '', path); render(<App />) }
beforeEach(() => { vi.clearAllMocks(); mock.wallet = null; mock.loans = [] })
afterEach(cleanup)

test('logging in opens the wallet and pays nothing', () => {
  open('/')
  fireEvent.click(screen.getByText('LOG IN'))
  expect(flow.connectWallet).toHaveBeenCalledOnce()
  expect(flow.sendFlow).not.toHaveBeenCalled()
})

test('a lender pays the borrower', async () => {
  mock.wallet = BOB; mock.loans = [loan]
  open('/lend')
  fireEvent.click(await screen.findByRole('button', { name: 'LEND' }))
  await waitFor(() => expect(db.recordPayment).toHaveBeenCalledWith({ id: 'a', step: 'fund', tx: 'payment1', lender: BOB }))
  expect(flow.sendFlow.mock.calls[0].slice(0, 2)).toEqual([ALICE, '5.0'])
})

test('the borrower repays the lender', async () => {
  mock.wallet = ALICE; mock.loans = [{ ...loan, lender: BOB }]
  open('/lend')
  fireEvent.click(await screen.findByRole('button', { name: 'REPAY' }))
  await waitFor(() => expect(db.recordPayment).toHaveBeenCalledWith({ id: 'a', step: 'repay', tx: 'payment1', lender: ALICE }))
  expect(flow.sendFlow.mock.calls[0].slice(0, 2)).toEqual([BOB, '5.0'])
})

test('a loan someone else just funded is not paid again', async () => {
  mock.wallet = BOB; mock.loans = [loan]
  open('/lend')
  const button = await screen.findByRole('button', { name: 'LEND' })
  mock.loans = [{ ...loan, lender: ALICE }]
  fireEvent.click(button)
  await screen.findByText(/Nothing was paid/)
  expect(flow.sendFlow).not.toHaveBeenCalled()
})

test('a database error is shown', async () => {
  db.listLoans.mockRejectedValueOnce(new Error('denied'))
  open('/lend')
  await screen.findByText(/Couldn't load/)
})

test('a borrow request is saved with the wallet address', async () => {
  mock.wallet = ALICE
  open('/borrow')
  fireEvent.change(screen.getByLabelText(/amount/), { target: { value: '7' } })
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'stock' } })
  fireEvent.click(screen.getByText('SUBMIT'))
  await waitFor(() => expect(db.addLoan).toHaveBeenCalledWith({ amount: '7.0', reason: 'stock', wallet_address: ALICE }))
})
