# FinTrust
**Live site:** https://codersahel.github.io/Fintrust-Website/

A decentralized finance (DeFi) platform designed to support small businesses by facilitating small loan requests and lending opportunities. Our solution leverages the Flow blockchain to ensure secure and efficient transactions.

![FinTrust](https://raw.githubusercontent.com/CoderSahel/Fintrust-Website/master/public/Introductionas.png)

This project was done in a hackathon: Hack4Bengal 2.0

## Team members worked on this project:
1. Sahel Bej sahel22.vis@gmail.com
2. Alok Paul alokpaul5584@gmail.com
3. Snahanku Karar ayankarar67131@gmail.com

## How it works
1. **Log in** with a Flow wallet.
2. **Borrow:** ask for an amount of FLOW and say what it is for.
3. **Lend:** pick a request and pay it. The money goes straight to the borrower's wallet.
4. **Repay:** the borrower sees the funded loan on the Lend page and pays the lender back.

Payments run on Flow's test network, where FLOW has no value. Get some for a test wallet from the [Flow faucet](https://faucet.flow.com/fund-account).

## Run it
Needs Node.js 22 or later.

```bash
npm install
npm start
```

`npm test` runs the tests and `npm run build` makes the site in `build/`.

## Database
Loan requests are stored in Firebase Firestore. To set it up:
1. In the [Firebase console](https://console.firebase.google.com/), open the project, then **Firestore Database** and **Rules**.
2. Paste in [firestore.rules](firestore.rules) and publish.

To use your own Firebase project, set `VITE_FIREBASE_CONFIG` to its web app settings as JSON when building.

The rules check the form of each entry and stop anyone from editing or deleting a request. They can't check that a payment really happened: each entry keeps its Flow payment ID, so it can be looked up on the blockchain.

## Where things are
| File | What it does |
|---|---|
| `src/flow.js` | Wallet login and payments |
| `src/loans.js` | Reads and saves loan requests |
| `src/rules.js` | Checks amounts and decides who can lend or repay |
| `src/screens/` | The Home, Borrow and Lend pages |
