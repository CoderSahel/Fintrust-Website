import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import './borrow.css'
import Navbar from '../../components/navbar/Navbar'
import { useAuth } from '../../context/AppContext'
import { addLoan } from '../../loans'
import { newLoan } from '../../rules'

const Borrow = () => {
  const navigate = useNavigate()
  const { address, logIn } = useAuth()
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSave = async (event) => {
    event.preventDefault()
    if (!address) return logIn()
    let loan
    try {
      loan = newLoan({ amount, reason, address })
    } catch (error) {
      return toast.error(error.message)
    }
    setSaving(true)
    try {
      await addLoan(loan)
      toast.success('Loan request sent')
      navigate('/lend')
    } catch (error) {
      console.error(error)
      toast.error(error.status ? error.message : "Couldn't save the request. Please try again.")
      setSaving(false)
    }
  }

  return (
    <div className='borrow_container'>
      <Navbar />
      <div className="borrow_container_box">
        <div className='borrow_container_heading' ><h5>Application for loan</h5></div>
        <form className='borrow_box_inpbtn' onSubmit={handleSave}>
          <input id='amount_area' type="text" inputMode='decimal' required
            aria-label='Loan amount in FLOW' placeholder='Enter the loan amount you want, in FLOW'
            onChange={(e) => setAmount(e.target.value)} value={amount}
          />
          <textarea id='reason_area' required maxLength={500}
            aria-label='Reason for the loan' placeholder='Explain your need for the loan'
            onChange={(e) => setReason(e.target.value)} value={reason}
          />
          <button className='btn' disabled={saving}>{address ? 'SUBMIT' : 'LOG IN'}</button>
        </form>
      </div>
    </div>
  )
}

export default Borrow
