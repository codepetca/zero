-- Apply as the entitlement schema owner before enabling Stripe; grant the runtime
-- SELECT/INSERT on customers, and SELECT/INSERT/UPDATE on subscriptions.
BEGIN;
CREATE TABLE zero_entitlements.stripe_customers (
  target_id text PRIMARY KEY CHECK (target_id ~ '^[1-9][0-9]{0,19}$'),
  customer_id text NOT NULL UNIQUE CHECK (customer_id ~ '^cus_[A-Za-z0-9]+$')
);
CREATE TABLE zero_entitlements.stripe_subscriptions (
  subscription_id text PRIMARY KEY CHECK (subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  customer_id text NOT NULL REFERENCES zero_entitlements.stripe_customers(customer_id),
  access_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stripe_subscriptions_customer ON zero_entitlements.stripe_subscriptions(customer_id);
COMMIT;
