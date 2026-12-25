// Everything that talks to the Flow blockchain. It uses Flow's test network,
// where FLOW has no value.
import * as fcl from '@onflow/fcl'

fcl.config()
  .put('app.detail.title', 'Fintrust')
  .put('flow.network', 'testnet')
  .put('accessNode.api', 'https://rest-testnet.onflow.org')
  .put('discovery.wallet', 'https://fcl-discovery.onflow.org/testnet/authn')
  .put('0xFlowToken', '0x7e60df042a9c0868')
  .put('0xFungibleToken', '0x9a0766d93b6608b7')

export const SEND_FLOW = `
import FungibleToken from 0xFungibleToken
import FlowToken from 0xFlowToken

transaction(recipient: Address, amount: UFix64) {
  let payment: @{FungibleToken.Vault}

  prepare(signer: auth(BorrowValue) &Account) {
    let vault = signer.storage.borrow<auth(FungibleToken.Withdraw) &FlowToken.Vault>(from: /storage/flowTokenVault)
      ?? panic("This wallet has no FLOW")
    self.payment <- vault.withdraw(amount: amount)
  }

  execute {
    let receiver = getAccount(recipient).capabilities.borrow<&{FungibleToken.Receiver}>(/public/flowTokenReceiver)
      ?? panic("The other wallet cannot receive FLOW")
    receiver.deposit(from: <- self.payment)
  }
}`

export const connectWallet = () => fcl.authenticate()
export const disconnectWallet = () => fcl.unauthenticate()
export const watchWallet = (onChange) =>
  fcl.currentUser.subscribe((user) => onChange(user?.loggedIn ? user.addr : null))

/** Asks the wallet to pay and waits until the payment is final. */
export async function sendFlow(recipient, amount, onSent = () => {}) {
  const id = await fcl.mutate({
    cadence: SEND_FLOW,
    args: (arg, t) => [arg(recipient, t.Address), arg(amount, t.UFix64)],
    limit: 500,
  })
  onSent(id)
  await fcl.tx(id).onceSealed() // throws when the payment failed
  return id
}
