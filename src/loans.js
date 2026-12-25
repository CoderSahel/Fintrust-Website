// Loan requests, kept by the Fintrust API (server/index.js).
const API = import.meta.env.VITE_API_URL
const WAITING = 'fintrust-payments'

async function call(path, body) {
  const response = await fetch(API + path, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status })
  return data
}

export const listLoans = () => call('/loans')
export const getLoan = (id) => call(`/loans/${id}`)
export const addLoan = (loan) => call('/loans', loan)

const waiting = () => JSON.parse(localStorage.getItem(WAITING) || '[]')
const keep = (payments) => localStorage.setItem(WAITING, JSON.stringify(payments))

/** Remembers a payment until the API has recorded it. */
export function rememberPayment(payment) {
  keep([...waiting().filter(({ tx }) => tx !== payment.tx), payment])
}

/** Records a payment. The API checks it on the blockchain first. */
export async function recordPayment({ id, step, tx, lender }) {
  const forget = () => keep(waiting().filter((payment) => payment.tx !== tx))
  try {
    await call(`/loans/${id}/${step}`, { tx, lender })
    forget()
  } catch (error) {
    if (error.status >= 400 && error.status < 500) forget() // it will never be accepted
    throw error
  }
}

/** Tries again for payments that were made but not recorded. */
export const recordWaiting = () => Promise.allSettled(waiting().map(recordPayment))
