CREATE TABLE IF NOT EXISTS loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  amount numeric(17, 8) NOT NULL CHECK (amount > 0),
  wallet_address text NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{16}$'),
  reason text NOT NULL CHECK (length(reason) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  lender text CHECK (lender <> wallet_address),
  fund_tx text UNIQUE,
  funded_at timestamptz,
  repay_tx text UNIQUE,
  repaid_at timestamptz
);
