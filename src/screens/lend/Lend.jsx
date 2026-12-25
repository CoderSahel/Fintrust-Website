import { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import './lend.css'
import Navbar from '../../components/navbar/Navbar'
import { useAuth } from '../../context/AppContext'
import { getLoan, listLoans, recordPayment, recordWaiting, rememberPayment } from '../../loans'
import { sendFlow } from '../../flow'
import { nextStep, toAmount } from '../../rules'

const Lend = () => {
  const { address, logIn } = useAuth()
  const [loans, setLoans] = useState(null)
  const [problem, setProblem] = useState('')
  const [paying, setPaying] = useState(null)

  const load = useCallback(async () => {
    try {
      setLoans(await listLoans())
      setProblem('')
    } catch (error) {
      console.error(error)
      setProblem("Couldn't load the loan requests. Please try again later.")
    }
  }, [])
  useEffect(() => { recordWaiting().then(load) }, [load])

  const pay = async (id, step) => {
    if (!address) return logIn()
    setPaying(id)
    let payment
    try {
      // Look again first, so a loan is not paid twice.
      const loan = await getLoan(id)
      if (nextStep(loan, address) !== step) throw new Error('This loan has just changed')
      const recipient = step === 'lend' ? loan.wallet_address : loan.lender
      await sendFlow(recipient, toAmount(loan.amount), (tx) => {
        payment = { id, step: step === 'lend' ? 'fund' : 'repay', tx, lender: address }
        rememberPayment(payment)
      })
      await recordPayment(payment)
      toast.success(step === 'lend' ? 'Loan sent' : 'Loan repaid')
    } catch (error) {
      console.error(error)
      const reason = error.message?.length < 80 ? error.message : ''
      toast.error(payment
        ? `Payment ${payment.tx} is not recorded. ${reason} Check it in your wallet before you try again.`
        : `Nothing was paid. ${reason}`, { duration: 15000 })
    }
    setPaying(null)
    load()
  }

  const open = loans?.filter((loan) => !loan.repaid)
  const labels = { lend: 'LEND', repay: 'REPAY' }
  const states = { waiting: 'Your request', funded: 'Funded' }

  return (
    <div className='lend_container'>
      <Navbar />
      <p className='lend_message' role='status'>
        {problem || (!loans ? 'Loading…' : open.length === 0 ? 'No one is asking for a loan right now.' : '')}
      </p>
      <div className="lend_cards">
        {open?.map((loan) => {
          const step = nextStep(loan, address)
          return (
            <div className="land_card" key={loan.id}>
              <div className='land_card_address'>{`address: ${loan.wallet_address}`}</div>
              <div>{`amount: ${Number(loan.amount)} FLOW`}</div>
              <div className='land_card_reason'>{`Reason: ${loan.reason}`}</div>
              {labels[step]
                ? <button className='btn' disabled={paying !== null} onClick={() => pay(loan.id, step)}>
                  {paying === loan.id ? 'PAYING…' : labels[step]}
                </button>
                : <div>{states[step]}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Lend
