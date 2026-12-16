-- Apply as owner before enabling billing. Grant runtime SELECT/INSERT on
-- customers, and SELECT/INSERT/UPDATE on subscriptions and checkout attempts.
BEGIN;
CREATE TABLE zero_entitlements.stripe_customers (
  scope text NOT NULL CHECK (scope ~ '^(test|live):acct_[A-Za-z0-9]+$'),
  target_id text NOT NULL CHECK (target_id ~ '^[1-9][0-9]{0,19}$'),
  customer_id text NOT NULL CHECK (customer_id ~ '^cus_[A-Za-z0-9]+$'),
  PRIMARY KEY(scope,target_id), UNIQUE(scope,customer_id)
);
CREATE TABLE zero_entitlements.stripe_subscriptions (
  scope text NOT NULL,
  subscription_id text NOT NULL CHECK (subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  customer_id text NOT NULL,
  -- Paid boundary is never moved by failed retries or notification delivery.
  paid_until timestamptz,
  price_id text CHECK (price_id ~ '^price_[A-Za-z0-9]+$'),
  state text NOT NULL DEFAULT 'none' CHECK (state IN ('none','active','canceling','grace','past_due','pending')),
  access_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(scope,subscription_id),
  FOREIGN KEY(scope,customer_id) REFERENCES zero_entitlements.stripe_customers(scope,customer_id)
);
CREATE INDEX stripe_subscriptions_customer ON zero_entitlements.stripe_subscriptions(scope,customer_id);
CREATE TABLE zero_entitlements.stripe_checkout_attempts (
  scope text NOT NULL,
  target_id text NOT NULL,
  customer_id text NOT NULL,
  attempt_id uuid NOT NULL,
  price_id text NOT NULL CHECK (price_id ~ '^price_[A-Za-z0-9]+$'),
  session_id text CHECK (session_id IS NULL OR session_id ~ '^cs_(test|live)_[A-Za-z0-9]+$'),
  rejected_reason text CHECK (rejected_reason IS NULL OR rejected_reason='missing_price'),
  CHECK (session_id IS NULL OR rejected_reason IS NULL),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(scope,target_id),
  FOREIGN KEY(scope,customer_id) REFERENCES zero_entitlements.stripe_customers(scope,customer_id)
);
COMMIT;
