ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS counterparty_email TEXT;