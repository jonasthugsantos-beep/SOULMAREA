/**
 * Security Rules Specification Verification Suite for SOUL MAREA
 * Documents the 12 Dirty Dozen adversarial test payloads mapped to firestore.rules guards.
 */

export interface DirtyDozenCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
  guardVerified: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01-self-role-escalation',
    collection: 'users/user123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user123', displayName: 'Mallory', role: 'admin' },
    guardVerified: "incoming().role == 'customer'",
  },
  {
    id: 'DD-02-shadow-field-product',
    collection: 'products/prod1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'prod1', name: 'Bikini', isVerified: true },
    guardVerified: 'data.keys().hasOnly([...]) inside isValidProduct',
  },
  {
    id: 'DD-03-unverified-admin-email-spoof',
    collection: 'orders/ord1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { authEmail: 'jonasthugsantos@gmail.com', email_verified: false },
    guardVerified: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 'DD-04-cross-user-pii-read',
    collection: 'users/victimUid/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: 'attackerUid' },
    guardVerified: 'isOwner(userId) || isAdmin()',
  },
  {
    id: 'DD-05-blanket-order-list',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: null },
    guardVerified: 'isAdmin() || (isSignedIn() && existing().userId == request.auth.uid)',
  },
  {
    id: 'DD-06-unpublished-product-leak',
    collection: 'products/draftProd',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { isPublished: false },
    guardVerified: 'existing().isPublished == true || isAdmin()',
  },
  {
    id: 'DD-07-arbitrary-stock-price-tampering',
    collection: 'products/prod1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { price: 0.01, stock: 9999 },
    guardVerified: "affectedKeys().hasOnly(['stock', 'salesCount', 'updatedAt'])",
  },
  {
    id: 'DD-08-orphan-stock-decrement',
    collection: 'products/prod1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { stock: 4, salesCount: 1 },
    guardVerified: 'existsAfter(/databases/$(database)/documents/orders/...)',
  },
  {
    id: 'DD-09-payment-status-bypass',
    collection: 'orders/ord99',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'ord99', status: 'paid', paymentStatus: 'paid' },
    guardVerified: "incoming().status == 'pending' && incoming().paymentStatus in ['pending', 'awaiting_confirmation']",
  },
  {
    id: 'DD-10-path-id-poisoning',
    collection: 'newsletter/' + 'x'.repeat(300),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { email: 'spam@example.com' },
    guardVerified: 'isValidId(subscriberId) enforces size <= 128 and regex',
  },
  {
    id: 'DD-11-newsletter-scraping',
    collection: 'newsletter',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: 'customer123' },
    guardVerified: 'allow get, list: if isAdmin()',
  },
  {
    id: 'DD-12-integrations-tampering',
    collection: 'settings/integrations',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: 'customer123' },
    guardVerified: "allow get: if isValidId(settingId) && (settingId == 'store' || isAdmin())",
  },
];
