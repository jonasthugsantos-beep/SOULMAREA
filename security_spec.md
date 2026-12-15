# Security Specification — SOUL MAREA

## 1. Data Invariants
1. **Admin RBAC Integrity**: Only verified bootstrapped admin (`jonasthugsantos@gmail.com` with `email_verified == true`) or UIDs explicitly listed in `/admins/{uid}` have administrative privileges. Users cannot self-assign `role: "admin"` during registration or profile updates.
2. **PII Isolation**: Customer PII (`email`, `whatsapp`, `cpf`, `shippingAddress`) lives in `/users/{userId}/private/info`, `/customers/{customerId}`, and `/orders/{orderId}`. None of these are readable by anonymous users or other non-admin users.
3. **Catalog & Content Integrity**: Unpublished products, unpublished collections, inactive categories, inactive banners, and inactive campaigns are never readable by the public (`list` or `get`). Only admins can create, edit, or delete catalog and CMS entities.
4. **Stock Concurrency & Atomicity**: Non-admin clients cannot arbitrarily modify product prices, names, or stock. A checkout transaction may only decrement `products/{productId}.stock` and increment `salesCount` when atomically coupled with an `inventory/{productId}` update referencing a newly created `orders/{orderId}` via `existsAfter` / `getAfter`.
5. **Order Lifecycle & State Integrity**: Newly created orders must begin with `status == "pending"` and `paymentStatus == "pending"`. Only admins (or verified server-side webhook integrations) can transition an order to `paid`, `preparing`, `shipped`, or `delivered`.
6. **Immutable Ownership & Timestamps**: `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on updates.

## 2. Dirty Dozen Adversarial Payloads (All Must Result in PERMISSION_DENIED)
1. **Self-Role Escalation**: Authenticated customer creates `/users/{uid}` with `role: "admin"`.
2. **Shadow Field Injection on Product**: User attempts to create/update `/products/{id}` with an unallowed ghost field `isVerified: true`.
3. **Email Spoofing Without Verification**: Attacker sets email to admin email with `email_verified: false` to read `/orders/{id}`.
4. **Cross-User PII Read**: Authenticated customer A attempts `get` on `/users/{userB}/private/info` or `/orders/{orderOfB}`.
5. **Blanket Order List Scraping**: Unauthenticated or non-admin user runs `list` on `/orders` without `userId == request.auth.uid`.
6. **Unpublished Product Leak**: Public user attempts `get` on `/products/{unpublishedId}` where `isPublished == false`.
7. **Arbitrary Stock Tampering**: Non-admin attempts to update `/products/{id}` setting `stock: 9999` or changing `price: 0.01`.
8. **Orphan Stock Decrement**: Non-admin attempts to decrement `products/{id}.stock` without creating an `/orders/{orderId}` in the same transaction.
9. **Payment Bypass on Order Create**: Customer creates `/orders/{id}` directly with `paymentStatus: "paid"` and `status: "paid"`.
10. **Path Variable Poisoning**: Attacker writes to `/newsletter/../../evil` or a 1.5KB malformed document ID.
11. **Newsletter Email Harvesting**: Non-admin attempts `list` or `get` on `/newsletter/{id}`.
12. **Integration Settings Tampering**: Non-admin attempts `get` or `write` on `/settings/integrations`.
