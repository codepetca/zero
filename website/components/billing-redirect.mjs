// Only navigate to the Stripe-hosted destination for the requested action.
export function stripeDestination(value, action) {
  if (typeof value !== 'string' || !['checkout', 'portal'].includes(action)) return null;
  try {
    const url = new URL(value);
    const host = action === 'checkout' ? 'checkout.stripe.com' : 'billing.stripe.com';
    return url.protocol === 'https:' && url.hostname === host && !url.port && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

// A customer can have a cancelled or abandoned subscription and still retry.
export function billingActions(hasCustomer, state) {
  return {checkout:state === 'none', portal:hasCustomer === true};
}

// Portal returns have no query marker; existing customers are reconciled on load.
export function shouldReconcile({checkoutReturn, hasCustomer, requested}) {
  return checkoutReturn || hasCustomer || requested;
}
