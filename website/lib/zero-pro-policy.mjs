// A restricted key and a standard key for the same account share billing records.
export function stripeKeyMode(key) {
  return typeof key === 'string' ? /^(?:sk|rk)_(live|test)_[a-zA-Z0-9]+$/.exec(key)?.[1] ?? null : null;
}

// Stripe amounts are in cents. The annual subscription has one licensed unit.
const graceSeconds = 7 * 24 * 60 * 60;
export function annualProPrice(price, live) {
  return price?.livemode === live && price.currency === 'usd' && price.unit_amount === 3600 &&
    (price.unit_amount_decimal == null || Number(price.unit_amount_decimal) === 3600) &&
    price.type === 'recurring' && price.billing_scheme === 'per_unit' && !price.transform_quantity &&
    price.recurring?.interval === 'year' && price.recurring.interval_count === 1 &&
    price.recurring.usage_type === 'licensed' && !price.recurring.trial_period_days;
}

const date = seconds => new Date(seconds * 1000).toISOString();
const noAccess = state => ({state, accessUntil:null, paidUntil:null, priceId:null});

// Recalculate from the locked subscription's current invoice, never from event
// delivery time. Keep the actual paid boundary separate from the grace deadline.
export function proSubscription(sub, prices, live, previous) {
  const items = sub.items.data;
  const item = items[0];
  if (items.length !== 1 || !prices.has(item?.price?.id) || !annualProPrice(item.price,live) ||
      item.quantity !== 1 || sub.currency !== 'usd' || sub.collection_method !== 'charge_automatically' ||
      sub.pause_collection || ['canceled','incomplete_expired'].includes(sub.status)) return noAccess('none');

  const invoice = sub.latest_invoice;
  const start = item.current_period_start, end = item.current_period_end;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start <= 0 || end <= start)
    throw new Error('Invalid Pro period');
  const priceId = item.price.id;
  const renewal = invoice?.billing_reason === 'subscription_cycle' && invoice.currency === 'usd';
  const initial = invoice?.billing_reason === 'subscription_create' && invoice.currency === 'usd';
  // A still-visible paid invoice from the prior year cannot prove a renewal.
  const currentLine = invoice?.lines?.data?.some(line => {
    const ref = line.pricing?.price_details?.price;
    return (typeof ref === 'string' ? ref : ref?.id) === priceId &&
      line.period?.start === start && line.period.end === end && line.amount > 0 &&
      line.parent?.subscription_item_details?.proration === false;
  });
  if (sub.status === 'active' && (initial || renewal) && invoice.status === 'paid' && invoice.amount_paid > 0 && currentLine) {
    const cancel = sub.cancel_at_period_end || sub.cancel_at != null;
    const paidUntil = date(end);
    return {state:cancel ? 'canceling' : 'active', priceId, paidUntil,
      accessUntil:sub.cancel_at != null ? date(Math.min(end, sub.cancel_at)) : paidUntil};
  }

  // Only the immediately preceding paid term of this same subscription can
  // qualify. A draft or as-yet unattempted invoice must not erase that proof.
  if (previous?.price_id === priceId && previous.paid_until &&
      new Date(previous.paid_until).getTime() === start * 1000 &&
      ['past_due','active'].includes(sub.status) &&
      ((!currentLine && invoice?.status === 'paid') || (renewal && ['draft','open'].includes(invoice.status)))) {
    const failed = currentLine && sub.status === 'past_due' && invoice.status === 'open' &&
      invoice.attempted === true && invoice.amount_remaining > 0;
    const until = failed ? start + graceSeconds : start;
    return {state:failed ? 'grace' : 'pending', priceId, paidUntil:date(start),
      accessUntil:date(sub.cancel_at == null ? until : Math.min(until,sub.cancel_at))};
  }
  return noAccess(['past_due','unpaid'].includes(sub.status) ? 'past_due' : 'pending');
}
