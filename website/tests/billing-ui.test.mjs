import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripeDestination} from '../components/billing-redirect.mjs';

test('billing navigation accepts only the appropriate Stripe HTTPS host', () => {
  assert.equal(stripeDestination('https://checkout.stripe.com/c/pay/test', 'checkout'), 'https://checkout.stripe.com/c/pay/test');
  assert.equal(stripeDestination('https://billing.stripe.com/p/session/test', 'portal'), 'https://billing.stripe.com/p/session/test');
  for (const url of ['http://checkout.stripe.com/x', 'https://checkout.stripe.com.evil.test/x', 'https://user@checkout.stripe.com/x', 'https://checkout.stripe.com:444/x', '/x', 'javascript:alert(1)', null]) {
    assert.equal(stripeDestination(url, 'checkout'), null);
  }
  assert.equal(stripeDestination('https://billing.stripe.com/x', 'checkout'), null);
  assert.equal(stripeDestination('https://checkout.stripe.com/x', 'portal'), null);
});

test('account exposes billing without asserting a successful payment', async () => {
  const [page, menu, component] = await Promise.all(['../app/zero-account/page.tsx','../components/AccountMenu.tsx','../components/BillingAccount.tsx'].map(path => readFile(new URL(path, import.meta.url), 'utf8')));
  assert.match(page, /<BillingAccount\s*\/>/);
  assert.match(menu, /href="\/zero-account"/);
  assert.match(component, /!user \|\| !managed/);
  assert.match(component, /X-Hub-CSRF/);
  assert.match(component, /Changes may take a little time/);
  assert.doesNotMatch(component, /payment (?:successful|complete)|subscription (?:active|confirmed)/i);
});

test('checkout return triggers a CSRF-protected reconciliation with retry and no access claim', async () => {
  const component = await readFile(new URL('../components/BillingAccount.tsx', import.meta.url), 'utf8');
  assert.match(component, /get\('billing'\) !== 'return'/);
  assert.match(component, /fetch\('\/api\/billing\/reconcile'/);
  assert.match(component, /data\?\.ok !== true/);
  assert.match(component, /setReconcileAttempt\(value => value \+ 1\)/);
  assert.match(component, /Could not check your billing update/);
  assert.doesNotMatch(component, /(?:access|subscription) (?:is )?(?:active|confirmed)/i);
});
