// Pinned Endive invoice line shape for a single, non-prorated Pro term.
export function invoiceLines(start,end,price='price_pro') {
  return {has_more:false,data:[{amount:3600,period:{start,end},
    pricing:{price_details:{price}},parent:{subscription_item_details:{proration:false}}}]};
}
