// The Fintrust API. It runs as a Neon Function beside its Postgres database.
// Neon sets DATABASE_URL. A loan only changes after its payment is found on Flow.
const FLOW = 'https://rest-testnet.onflow.org/v1/'
const TOKEN = 'A.7e60df042a9c0868.FlowToken.Tokens'
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST',
  'Access-Control-Allow-Headers': 'Content-Type',
}
const FIELDS = `id, amount::text, wallet_address, reason, lender, created_at, funded_at,
  fund_tx, repay_tx, repay_tx IS NOT NULL AS repaid`

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status }
}
const need = (ok, status, message) => { if (!ok) throw new Problem(status, message) }

async function sql(query, params = []) {
  const url = process.env.DATABASE_URL
  const host = new URL(url).hostname.replace(/^[^.]+/, 'api')
  const res = await fetch(`https://${host}/sql`, {
    method: 'POST',
    headers: { 'Neon-Connection-String': url },
    body: JSON.stringify({ query, params }),
  })
  const body = await res.json()
  if (!res.ok) throw Object.assign(new Error(body.message), { code: body.code })
  return body.rows
}

async function flow(path) {
  const res = await fetch(FLOW + path, { signal: AbortSignal.timeout(10000) })
  if (res.status === 404) return null
  if (!res.ok) throw new Problem(503, 'Flow is not answering. Please try again.')
  return res.json()
}

/** Checks that `from` really paid `amount` to `to`, and returns when. */
async function checkPayment(tx, from, to, amount, after) {
  let result
  for (let i = 0; i < 5; i++) {
    result = await flow(`transaction_results/${tx}`)
    if (result?.status === 'Sealed') break
    await new Promise((done) => setTimeout(done, 2000))
  }
  need(result?.status === 'Sealed', 503, 'The payment is not final yet. Please try again.')
  need(result.status_code === 0 && !result.error_message, 422, 'The payment failed')
  const { authorizers } = await flow(`transactions/${tx}`)
  need(authorizers.length === 1 && `0x${authorizers[0]}` === from, 422, 'The payment came from another wallet')

  const moved = (type, side, address) => result.events.some((event) => {
    if (event.type !== TOKEN + type) return false
    const fields = JSON.parse(atob(event.payload)).value.fields
    const get = (name) => fields.find((field) => field.name === name)?.value.value
    return get('amount') === amount && get(side)?.value === address
  })
  need(moved('Withdrawn', 'from', from) && moved('Deposited', 'to', to), 422, 'The payment does not match this loan')

  const block = await flow(`blocks/${result.block_id}`)
  const time = block[0].header.timestamp
  need(Date.parse(time) >= Date.parse(after), 422, 'The payment is older than this loan')
  return time
}

async function addLoan({ amount, wallet_address, reason }) {
  need(typeof amount === 'string' && /^\d{1,9}(\.\d{1,8})?$/.test(amount) && Number(amount) > 0, 400, 'Enter a valid amount')
  need(/^0x[0-9a-f]{16}$/.test(wallet_address), 400, 'Enter a valid wallet address')
  need(typeof reason === 'string' && reason.trim() && reason.length <= 500, 400, 'Explain the loan in up to 500 characters')
  const [count] = await sql(`SELECT count(*) FILTER (WHERE wallet_address = $1 AND repay_tx IS NULL)::int AS mine,
    count(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS today FROM loans`, [wallet_address])
  need(count.mine < 3, 429, 'You already have 3 open loans')
  need(count.today < 200, 429, 'Too many requests today. Please try again tomorrow.')
  const [loan] = await sql(`INSERT INTO loans (amount, wallet_address, reason) VALUES ($1, $2, $3) RETURNING ${FIELDS}`,
    [amount, wallet_address, reason.trim()])
  return loan
}

async function getLoan(id) {
  const [loan] = await sql(`SELECT ${FIELDS} FROM loans WHERE id = $1`, [id])
  need(loan, 404, 'This loan request is gone')
  return loan
}

async function pay(id, step, { tx, lender }) {
  need(/^[0-9a-f]{64}$/.test(tx), 400, 'Enter a valid payment ID')
  const loan = await getLoan(id)
  if (loan[`${step}_tx`] === tx) return loan // sent twice
  let rows
  if (step === 'fund') {
    need(!loan.fund_tx, 409, 'Someone else already funded this loan')
    need(/^0x[0-9a-f]{16}$/.test(lender) && lender !== loan.wallet_address, 400, 'You cannot fund your own loan')
    // One minute of slack, because the two clocks can differ.
    const after = Date.parse(loan.created_at) - 60000
    const time = await checkPayment(tx, lender, loan.wallet_address, loan.amount, new Date(after).toISOString())
    rows = await sql(`UPDATE loans SET lender = $2, fund_tx = $3, funded_at = $4
      WHERE id = $1 AND fund_tx IS NULL RETURNING ${FIELDS}`, [id, lender, tx, time])
  } else {
    need(loan.fund_tx, 409, 'This loan is not funded yet')
    need(!loan.repay_tx, 409, 'This loan is already repaid')
    const time = await checkPayment(tx, loan.wallet_address, loan.lender, loan.amount, loan.funded_at)
    rows = await sql(`UPDATE loans SET repay_tx = $2, repaid_at = $3
      WHERE id = $1 AND repay_tx IS NULL RETURNING ${FIELDS}`, [id, tx, time])
  }
  need(rows.length, 409, 'This loan has just changed')
  return rows[0]
}

async function route(request) {
  const path = new URL(request.url).pathname
  if (path === '/loans' && request.method === 'GET') {
    return sql(`SELECT ${FIELDS} FROM loans WHERE repay_tx IS NULL ORDER BY created_at DESC LIMIT 200`)
  }
  const [, id, step] = path.match(/^\/loans\/([0-9a-f-]{36})(?:\/(fund|repay))?$/) ?? []
  if (id && !step && request.method === 'GET') return getLoan(id)
  need(request.method === 'POST' && (path === '/loans' || step), 404, 'Not found')
  const text = await request.text()
  need(text.length < 5000, 413, 'Too long')
  let body
  try { body = JSON.parse(text) } catch { /* reported below */ }
  need(body && typeof body === 'object', 400, 'Send JSON')
  return step ? pay(id, step, body) : addLoan(body)
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    try {
      return Response.json(await route(request), { headers: CORS })
    } catch (error) {
      const used = error.code === '23505'
      const status = used ? 409 : error.status ?? 500
      if (status === 500) console.error(error.message)
      const message = used ? 'This payment was already used' : status === 500 ? 'Something went wrong' : error.message
      return Response.json({ error: message }, { status, headers: CORS })
    }
  },
}
