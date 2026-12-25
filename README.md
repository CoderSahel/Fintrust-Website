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
Loan requests are stored in a Neon Postgres database. The website reaches it through a small API, `server/index.js`, that runs as a [Neon Function](https://neon.com/docs/compute/functions/overview).

The API marks a loan as funded or repaid only after it finds the payment on the Flow blockchain and checks who paid, who received it, the amount and the time. Each payment counts once.

To set up your own:
1. Create a Neon project and run `server/schema.sql` in it.
2. Deploy the API: `neon functions deploy loans --src server/index.js`
3. Put the function's address in `.env` as `VITE_API_URL`, without a slash at the end.

## Where things are
| File | What it does |
|---|---|
| `src/flow.js` | Wallet login and payments |
| `src/loans.js` | Talks to the API |
| `server/index.js` | The API: saves loans and checks payments |
| `src/rules.js` | Checks amounts and decides who can lend or repay |
| `src/screens/` | The Home, Borrow and Lend pages |
