import { createContext, useContext, useEffect, useState } from 'react'
import { connectWallet, disconnectWallet, watchWallet } from '../flow'

const AppContext = createContext();

export const useAuth = () => useContext(AppContext)

export const AppProvider = ({ children }) => {
  const [address, setAddress] = useState(null)

  // The wallet decides who is logged in, also after a reload.
  useEffect(() => watchWallet(setAddress), [])

  return (
    <AppContext.Provider value={{ address, logIn: connectWallet, logOut: disconnectWallet }}>
      {children}
    </AppContext.Provider>
  )
}
