// Loan requests, kept in Firestore. The database rules are in firestore.rules.
import { initializeApp } from 'firebase/app'
import { addDoc, collection, doc, getDoc, getDocs, getFirestore, limit, query, updateDoc } from 'firebase/firestore/lite'

// These values name the Firebase project. They are public by design.
// Set VITE_FIREBASE_CONFIG (JSON) to use another project.
const firebaseConfig = import.meta.env.VITE_FIREBASE_CONFIG ? JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG) : {
  apiKey: "AIzaSyC_5MJYoGPCyxSagVcVEX3BDWrkehzSHKY",
  authDomain: "fintrust-b003e.firebaseapp.com",
  projectId: "fintrust-b003e",
  storageBucket: "fintrust-b003e.appspot.com",
  messagingSenderId: "641859289383",
  appId: "1:641859289383:web:a3d93c5b81dad0a2de6902",
}

const loans = collection(getFirestore(initializeApp(firebaseConfig)), 'user')

export const addLoan = (loan) => addDoc(loans, loan)

export async function listLoans() {
  const found = await getDocs(query(loans, limit(200)))
  return found.docs.map((entry) => ({ ...entry.data(), id: entry.id }))
}

export async function getLoan(id) {
  const found = await getDoc(doc(loans, id))
  if (!found.exists()) throw new Error('This loan request is gone')
  return { ...found.data(), id }
}

export const markFunded = (id, lender, payment) =>
  updateDoc(doc(loans, id), { repay: true, lender, fund_tx: payment })

export const markRepaid = (id, payment) =>
  updateDoc(doc(loans, id), { repaid: true, repay_tx: payment })
