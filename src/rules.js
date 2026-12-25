// The checks and steps of a loan, without any network code.

/** "10" becomes "10.0", the form Flow needs. Throws when it is not a valid amount. */
export function toAmount(text) {
  const value = String(text ?? '').trim()
  if (!/^\d{1,9}(\.\d{1,8})?$/.test(value) || Number(value) <= 0) {
    throw new Error('Enter an amount above 0, such as 10 or 2.5')
  }
  return value.includes('.') ? value : `${value}.0`
}

export function newLoan({ amount, reason, address }) {
  if (!address) throw new Error('Log in with your wallet first')
  const why = String(reason ?? '').trim()
  if (!why) throw new Error('Explain what the loan is for')
  if (why.length > 500) throw new Error('Keep the reason under 500 characters')
  return { amount: toAmount(amount), wallet_address: address, reason: why, repay: false, lender: '' }
}

/** What the person with this wallet can do with a loan. */
export function nextStep(loan, address) {
  if (loan.repaid) return 'done'
  if (!loan.lender) return loan.wallet_address === address ? 'waiting' : 'lend'
  return loan.wallet_address === address ? 'repay' : 'funded'
}
