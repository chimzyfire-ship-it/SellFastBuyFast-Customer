import { 
  pgTable, 
  pgEnum, 
  uuid, 
  text, 
  timestamp, 
  boolean, 
  bigint, 
  integer, 
  numeric,
  jsonb,
  index,
  uniqueIndex,
  primaryKey
} from 'drizzle-orm/pg-core';

// Enums
export const userRoleEnum = pgEnum('user_role_type', [
  'buyer',
  'merchant_owner',
  'merchant_staff',
  'support_agent',
  'catalogue_moderator',
  'finance_reviewer',
  'operations_admin',
  'security_admin'
]);

export const merchantStatusEnum = pgEnum('merchant_status_type', [
  'pending_verification',
  'active',
  'suspended',
  'rejected'
]);

export const merchantRegistrationStateEnum = pgEnum('merchant_registration_state_type', [
  'not_registered',
  'in_review',
  'registered'
]);

export const verificationStatusEnum = pgEnum('verification_status_type', [
  'pending',
  'approved',
  'rejected'
]);

export const productStatusEnum = pgEnum('product_status_type', [
  'draft',
  'pending_approval',
  'published',
  'rejected',
  'archived'
]);

export const orderStatusEnum = pgEnum('order_status_type', [
  'pending_payment',
  'payment_confirmed',
  'processing',
  'in_transit',
  'delivered',
  'completed',
  'cancelled',
  'refunded',
  'disputed'
]);

export const paymentStatusEnum = pgEnum('payment_status_type', [
  'initialized',
  'successful',
  'failed',
  'abandoned'
]);

export const ledgerAccountTypeEnum = pgEnum('ledger_account_type', [
  'asset',
  'liability',
  'equity',
  'revenue',
  'expense'
]);

export const journalDirectionEnum = pgEnum('journal_direction_type', [
  'debit',
  'credit'
]);

export const payoutStatusEnum = pgEnum('payout_status_type', [
  'pending_approval',
  'approved',
  'rejected',
  'processing',
  'successful',
  'failed',
  'reversed'
]);

export const reservationStatusEnum = pgEnum('reservation_status_type', [
  'active',
  'committed',
  'released'
]);

export const shipmentStatusEnum = pgEnum('shipment_status_type', [
  'pending',
  'packed',
  'in_transit',
  'delivered',
  'return_in_transit'
]);

export const returnStatusEnum = pgEnum('return_status_type', [
  'requested',
  'approved',
  'rejected',
  'received',
  'refund_initiated',
  'completed'
]);

export const disputeStatusEnum = pgEnum('dispute_status_type', [
  'open',
  'under_review',
  'resolved_buyer',
  'resolved_merchant',
  'closed'
]);

export const ticketStatusEnum = pgEnum('ticket_status_type', [
  'open',
  'pending',
  'resolved',
  'closed'
]);

export const refundStatusEnum = pgEnum('refund_status_type', [
  'initialized',
  'successful',
  'failed'
]);

export const outboxStatusEnum = pgEnum('outbox_status_type', [
  'pending',
  'processing',
  'processed',
  'failed'
]);

// 1. Identity & Profiles
export const profiles = pgTable('profiles', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey(),
  email: text('email').notNull().unique(),
  fullName: text('full_name'),
  phone: text('phone'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const userRoles = pgTable('user_roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }).notNull(),
  role: userRoleEnum('role').default('buyer').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const addresses = pgTable('addresses', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }).notNull(),
  contactName: text('contact_name').notNull(),
  contactPhone: text('contact_phone').notNull(),
  state: text('state').notNull(),
  lga: text('lga').notNull(),
  streetAddress: text('street_address').notNull(),
  landmark: text('landmark'),
  isDefault: boolean('is_default').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

// 2. Merchants
export const merchants = pgTable('merchants', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  businessName: text('business_name').notNull(),
  description: text('description'),
  logoUrl: text('logo_url'),
  bannerUrl: text('banner_url'),
  contactEmail: text('contact_email').notNull(),
  contactPhone: text('contact_phone').notNull(),
  whatsappPhone: text('whatsapp_phone'),
  state: text('state').notNull(),
  lga: text('lga').notNull(),
  address: text('address').notNull(),
  dispatchContactName: text('dispatch_contact_name'),
  dispatchContactPhone: text('dispatch_contact_phone'),
  fulfillmentSla: text('fulfillment_sla').default('same_day').notNull(),
  vacationMode: boolean('vacation_mode').default(false).notNull(),
  registrationState: merchantRegistrationStateEnum('registration_state').default('not_registered').notNull(),
  status: merchantStatusEnum('status').default('pending_verification').notNull(),
  commissionRateBps: integer('commission_rate_bps').default(500).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const merchantMembers = pgTable('merchant_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }).notNull(),
  role: text('role').default('owner').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const merchantVerifications = pgTable('merchant_verifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'cascade' }).notNull(),
  cacNumber: text('cac_number'),
  tinNumber: text('tin_number'),
  directorNinEncrypted: text('director_nin_encrypted'),
  directorNinLast4: text('director_nin_last4'),
  idType: text('id_type'),
  idDocumentUrl: text('id_document_url'),
  utilityBillUrl: text('utility_bill_url'),
  status: verificationStatusEnum('status').default('pending').notNull(),
  rejectionReason: text('rejection_reason'),
  reviewedBy: uuid('reviewed_by').references(() => profiles.id),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const merchantProfileDrafts = pgTable('merchant_profile_drafts', {
  merchantId: uuid('merchant_id').primaryKey().references(() => merchants.id, { onDelete: 'cascade' }),
  data: jsonb('data').default({}).notNull(),
  updatedBy: uuid('updated_by').references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const merchantBankAccounts = pgTable('merchant_bank_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'cascade' }).notNull(),
  bankName: text('bank_name').notNull(),
  bankCode: text('bank_code').notNull(),
  accountNumber: text('account_number').notNull(),
  accountName: text('account_name').notNull(),
  paystackRecipientCode: text('paystack_recipient_code'),
  isVerified: boolean('is_verified').default(false).notNull(),
  isPrimary: boolean('is_primary').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

// 3. Catalogue & Inventory
export const categories = pgTable('categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  icon: text('icon'),
  parentId: uuid('parent_id'),
  sortOrder: integer('sort_order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const brands = pgTable('brands', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  logoUrl: text('logo_url'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const products = pgTable('products', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'restrict' }).notNull(),
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
  brandId: uuid('brand_id').references(() => brands.id, { onDelete: 'set null' }),
  brand: text('brand').default('SellFast Signature').notNull(),
  condition: text('condition').default('brand_new').notNull(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  basePriceMinor: bigint('base_price_minor', { mode: 'number' }).notNull(),
  comparePriceMinor: bigint('compare_price_minor', { mode: 'number' }),
  weightKg: numeric('weight_kg', { precision: 6, scale: 2 }),
  dimensionsCm: text('dimensions_cm').default('').notNull(),
  returnPolicy: text('return_policy').default('7_day_escrow').notNull(),
  warranty: text('warranty').default('30_days').notNull(),
  tags: text('tags').array().default([]).notNull(),
  highlights: text('highlights').array().default([]).notNull(),
  specifications: jsonb('specifications').$type<Record<string, string>>().default({}).notNull(),
  rejectionReason: text('rejection_reason'),
  moderatedBy: uuid('moderated_by').references(() => profiles.id),
  moderatedAt: timestamp('moderated_at', { withTimezone: true }),
  qualityScore: integer('quality_score').default(100).notNull(),
  currency: text('currency').default('NGN').notNull(),
  status: productStatusEnum('status').default('draft').notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const productVariants = pgTable('product_variants', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }).notNull(),
  sku: text('sku'),
  title: text('title').default('Default').notNull(),
  optionSize: text('option_size'),
  optionColor: text('option_color'),
  priceMinor: bigint('price_minor', { mode: 'number' }).notNull(),
  attributes: jsonb('attributes').default({}).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (t) => ({
  productSkuIdx: uniqueIndex('product_variants_product_sku_unique').on(t.productId, t.sku),
}));

export const productMedia = pgTable('product_media', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }).notNull(),
  mediaUrl: text('media_url').notNull(),
  mediaType: text('media_type').default('image').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  altText: text('alt_text'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const inventoryLevels = pgTable('inventory_levels', {
  variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'cascade' }).primaryKey(),
  availableQuantity: integer('available_quantity').default(0).notNull(),
  reservedQuantity: integer('reserved_quantity').default(0).notNull(),
  lowStockThreshold: integer('low_stock_threshold').default(3).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const inventoryReservations = pgTable('inventory_reservations', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }).notNull(),
  variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'cascade' }).notNull(),
  quantity: integer('quantity').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  status: reservationStatusEnum('status').default('active').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const inventoryTransactions = pgTable('inventory_transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'cascade' }).notNull(),
  delta: integer('delta').notNull(),
  actionType: text('action_type').notNull(),
  referenceId: text('reference_id'),
  actorId: uuid('actor_id').references(() => profiles.id),
  note: text('note'),
  balanceAfter: integer('balance_after').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  variantCreatedIdx: index('inventory_transactions_variant_created_idx').on(t.variantId, t.createdAt),
}));

export const productModerationLogs = pgTable('product_moderation_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id').references(() => products.id, { onDelete: 'cascade' }).notNull(),
  action: text('action').notNull(),
  note: text('note'),
  actorId: uuid('actor_id').references(() => profiles.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  productCreatedIdx: index('product_moderation_logs_product_created_idx').on(t.productId, t.createdAt),
}));

// 4. Shopping & Orders
export const carts = pgTable('carts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }).notNull().unique(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const cartItems = pgTable('cart_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  cartId: uuid('cart_id').references(() => carts.id, { onDelete: 'cascade' }).notNull(),
  variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'cascade' }).notNull(),
  quantity: integer('quantity').default(1).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const orders = pgTable('orders', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  orderNumber: text('order_number').notNull().unique(),
  buyerId: uuid('buyer_id').references(() => profiles.id, { onDelete: 'restrict' }).notNull(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'restrict' }).notNull(),
  deliveryAddress: jsonb('delivery_address').notNull(),
  currency: text('currency').default('NGN').notNull(),
  pricingPolicyVersion: text('pricing_policy_version'),
  merchantNameAtCheckout: text('merchant_name_at_checkout'),
  includedVatMinor: bigint('included_vat_minor', { mode: 'number' }),
  deliveryVatRateBps: integer('delivery_vat_rate_bps'),
  deliveryVatMinor: bigint('delivery_vat_minor', { mode: 'number' }),
  commissionVatRateBps: integer('commission_vat_rate_bps'),
  commissionVatMinor: bigint('commission_vat_minor', { mode: 'number' }),
  subtotalMinor: bigint('subtotal_minor', { mode: 'number' }).notNull(),
  deliveryFeeMinor: bigint('delivery_fee_minor', { mode: 'number' }).default(0).notNull(),
  platformCommissionMinor: bigint('platform_commission_minor', { mode: 'number' }).default(0).notNull(),
  totalAmountMinor: bigint('total_amount_minor', { mode: 'number' }).notNull(),
  status: orderStatusEnum('status').default('pending_payment').notNull(),
  paymentMethod: text('payment_method').default('paystack').notNull(),
  trackingCode: text('tracking_code'),
  returnWindowEndsAt: timestamp('return_window_ends_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const orderLines = pgTable('order_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }).notNull(),
  variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'restrict' }).notNull(),
  productTitle: text('product_title').notNull(),
  variantTitle: text('variant_title').notNull(),
  unitPriceMinor: bigint('unit_price_minor', { mode: 'number' }).notNull(),
  quantity: integer('quantity').notNull(),
  totalMinor: bigint('total_minor', { mode: 'number' }).notNull(),
  commissionRateBps: integer('commission_rate_bps'),
  pricingRuleVersion: text('pricing_rule_version'),
  vatTreatment: text('vat_treatment'),
  categoryIdAtCheckout: uuid('category_id_at_checkout'),
  vatRateBps: integer('vat_rate_bps'),
  includedVatMinor: bigint('included_vat_minor', { mode: 'number' }),
  commissionMinor: bigint('commission_minor', { mode: 'number' }).default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const orderStatusEvents = pgTable('order_status_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }).notNull(),
  fromStatus: orderStatusEnum('from_status'),
  toStatus: orderStatusEnum('to_status').notNull(),
  actorId: uuid('actor_id').references(() => profiles.id),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// 5. Payments
export const paymentAttempts = pgTable('payment_attempts', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'restrict' }).notNull(),
  provider: text('provider').default('paystack').notNull(),
  providerReference: text('provider_reference').notNull().unique(),
  accessCode: text('access_code'),
  amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
  currency: text('currency').default('NGN').notNull(),
  status: paymentStatusEnum('status').default('initialized').notNull(),
  rawResponse: jsonb('raw_response'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const providerEvents = pgTable('provider_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventId: text('event_id').notNull().unique(),
  provider: text('provider').default('paystack').notNull(),
  eventType: text('event_type').notNull(),
  payload: jsonb('payload').notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// 6. Double-Entry Ledger & Payouts
export const ledgerAccounts = pgTable('ledger_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  accountCode: text('account_code').notNull().unique(),
  accountName: text('account_name').notNull(),
  accountType: ledgerAccountTypeEnum('account_type').notNull(),
  currency: text('currency').default('NGN').notNull(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const journalEntries = pgTable('journal_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  reference: text('reference').notNull().unique(),
  entryType: text('entry_type').notNull(),
  narration: text('narration').notNull(),
  currency: text('currency').default('NGN').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const journalLines = pgTable('journal_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  journalEntryId: uuid('journal_entry_id').references(() => journalEntries.id, { onDelete: 'restrict' }).notNull(),
  accountId: uuid('account_id').references(() => ledgerAccounts.id, { onDelete: 'restrict' }).notNull(),
  direction: journalDirectionEnum('direction').notNull(),
  amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const payouts = pgTable('payouts', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'restrict' }).notNull(),
  bankAccountId: uuid('bank_account_id').references(() => merchantBankAccounts.id, { onDelete: 'restrict' }).notNull(),
  amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
  currency: text('currency').default('NGN').notNull(),
  feeMinor: bigint('fee_minor', { mode: 'number' }).default(0).notNull(),
  status: payoutStatusEnum('status').default('pending_approval').notNull(),
  providerReference: text('provider_reference').unique(),
  paystackTransferCode: text('paystack_transfer_code'),
  requestedBy: uuid('requested_by').references(() => profiles.id),
  approvedBy: uuid('approved_by').references(() => profiles.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const auditEvents = pgTable('audit_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  actorId: uuid('actor_id').references(() => profiles.id),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id'),
  metadata: jsonb('metadata').default({}).notNull(),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// 7. Fulfilment
export const shipments = pgTable('shipments', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }).notNull().unique(),
  carrier: text('carrier').default('platform_default').notNull(),
  trackingCode: text('tracking_code'),
  status: shipmentStatusEnum('status').default('pending').notNull(),
  pickupEvidenceUrl: text('pickup_evidence_url'),
  deliveryEvidenceUrl: text('delivery_evidence_url'),
  shippedAt: timestamp('shipped_at', { withTimezone: true }),
  deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const shipmentEvents = pgTable('shipment_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  shipmentId: uuid('shipment_id').references(() => shipments.id, { onDelete: 'cascade' }).notNull(),
  status: shipmentStatusEnum('status').notNull(),
  note: text('note'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull()
});

export const deliveryZones = pgTable('delivery_zones', {
  id: uuid('id').primaryKey().defaultRandom(),
  state: text('state').notNull(),
  lga: text('lga').notNull(),
  feeMinor: bigint('fee_minor', { mode: 'number' }).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (t) => ({
  stateLgaIdx: uniqueIndex('delivery_zones_state_lga_idx').on(t.state, t.lga)
}));

export const deliveryPickups = pgTable('delivery_pickups', {
  merchantId: uuid('merchant_id').primaryKey().references(() => merchants.id, { onDelete: 'cascade' }),
  addressCode: integer('address_code'),
  details: jsonb('details').$type<{
    address: string; lga: string; state: string; landmark: string;
    dispatchContactName: string; dispatchContactPhone: string;
  }>(),
  version: integer('version').default(0).notNull(),
});

export const deliveryQuotes = pgTable('delivery_quotes', {
  id: uuid('id').primaryKey().defaultRandom(),
  buyerId: uuid('buyer_id').references(() => profiles.id).notNull(),
  inputHash: text('input_hash').notNull(),
  subtotalMinor: bigint('subtotal_minor', { mode: 'number' }).notNull(),
  feeMinor: bigint('fee_minor', { mode: 'number' }).notNull(),
  requestToken: text('request_token').notNull(),
  courierId: text('courier_id').notNull(),
  serviceCode: text('service_code').notNull(),
  courierName: text('courier_name').notNull(),
  deliveryEta: text('delivery_eta'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  orderId: uuid('order_id').unique().references(() => orders.id),
});

// 8. Returns, Disputes, Support
export const returnRequests = pgTable('return_requests', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }).notNull(),
  buyerId: uuid('buyer_id').references(() => profiles.id, { onDelete: 'restrict' }).notNull(),
  merchantId: uuid('merchant_id').references(() => merchants.id, { onDelete: 'restrict' }).notNull(),
  reason: text('reason').notNull(),
  evidenceUrl: text('evidence_url'),
  status: returnStatusEnum('status').default('requested').notNull(),
  decidedBy: uuid('decided_by').references(() => profiles.id),
  decisionNote: text('decision_note'),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const disputes = pgTable('disputes', {
  returnId: uuid('return_id').references(() => returnRequests.id),
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }).notNull(),
  openedBy: uuid('opened_by').references(() => profiles.id, { onDelete: 'restrict' }).notNull(),
  reason: text('reason').notNull(),
  status: disputeStatusEnum('status').default('open').notNull(),
  resolutionNote: text('resolution_note'),
  resolvedBy: uuid('resolved_by').references(() => profiles.id),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const supportTickets = pgTable('support_tickets', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }).notNull(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  category: text('category').default('general').notNull(),
  subject: text('subject').notNull(),
  body: text('body'),
  status: ticketStatusEnum('status').default('open').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const supportTicketMessages = pgTable('support_ticket_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  ticketId: uuid('ticket_id').references(() => supportTickets.id, { onDelete: 'cascade' }).notNull(),
  senderId: uuid('sender_id').references(() => profiles.id, { onDelete: 'restrict' }).notNull(),
  senderRole: text('sender_role').default('user').notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// 9. Refunds
export const refunds = pgTable('refunds', {
  adminVersion: bigint('admin_version', { mode: 'number' }).default(1).notNull(),
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'cascade' }).notNull(),
  paymentAttemptId: uuid('payment_attempt_id').references(() => paymentAttempts.id, { onDelete: 'restrict' }).notNull(),
  amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
  currency: text('currency').default('NGN').notNull(),
  reason: text('reason').notNull(),
  status: refundStatusEnum('status').default('initialized').notNull(),
  providerRefCode: text('provider_ref_code'),
  initiatedBy: uuid('initiated_by').references(() => profiles.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

// 10. Notifications
export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }).notNull(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  body: text('body'),
  data: jsonb('data').default({}).notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// 11. Outbox & Idempotency
export const outboxEvents = pgTable('outbox_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: text('type').notNull(),
  payload: jsonb('payload').notNull(),
  status: outboxStatusEnum('status').default('pending').notNull(),
  attempts: integer('attempts').default(0).notNull(),
  availableAt: timestamp('available_at', { withTimezone: true }).defaultNow().notNull(),
  lastError: text('last_error'),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const idempotencyKeys = pgTable('idempotency_keys', {
  requestHash: text('request_hash'),
  key: text('key').primaryKey(),
  scope: text('scope').notNull(),
  responseStatus: integer('response_status').notNull(),
  responseBody: jsonb('response_body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

// Server-owned operations records. SQL migrations own RLS, checks, partial indexes,
// read views, append-only history and revision triggers. Apply migrations, not schema push.
export const adminCustomerControls = pgTable("admin_customer_controls", {
  id: uuid("id")
    .primaryKey()
    .references(() => profiles.id),
  restricted: boolean("restricted").default(false).notNull(),
  deletionRequestedAt: timestamp("deletion_requested_at", {
    withTimezone: true,
  }),
  privacyReviewStartedAt: timestamp("privacy_review_started_at", {
    withTimezone: true,
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export const adminStaffAccess = pgTable("admin_staff_access", {
  id: uuid("id")
    .primaryKey()
    .references(() => profiles.id),
  status: text("status").notNull(),
  validAfter: timestamp("valid_after", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export const adminInvitations = pgTable("admin_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  roles: text("roles").array().notNull(),
  status: text("status").default("invited").notNull(),
  invitedBy: uuid("invited_by")
    .notNull()
    .references(() => profiles.id),
  acceptedBy: uuid("accepted_by").references(() => profiles.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  adminVersion: bigint("admin_version", { mode: "number" })
    .default(1)
    .notNull(),
});
export const adminCaseMetadata = pgTable(
  "admin_case_metadata",
  {
    section: text("section").notNull(),
    resourceId: uuid("resource_id").notNull(),
    assignedTo: uuid("assigned_to").references(() => profiles.id),
    priority: text("priority").default("normal").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    escalatedAt: timestamp("escalated_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.section, t.resourceId] })],
);
export const adminNotes = pgTable("admin_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  section: text("section").notNull(),
  resourceId: uuid("resource_id").notNull(),
  actorId: uuid("actor_id")
    .notNull()
    .references(() => profiles.id),
  note: text("note").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export const adminCampaigns = pgTable("admin_campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  placement: text("placement").notNull(),
  targetType: text("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  imageUrl: text("image_url").notNull(),
  altText: text("alt_text").notNull(),
  priority: integer("priority").default(0).notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: text("status").default("draft").notNull(),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => profiles.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  adminVersion: bigint("admin_version", { mode: "number" })
    .default(1)
    .notNull(),
});
export const adminRefundReviews = pgTable("admin_refund_reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id),
  returnId: uuid("return_id").references(() => returnRequests.id),
  disputeId: uuid("dispute_id").references(() => disputes.id),
  amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
  reason: text("reason").notNull(),
  status: text("status").default("review_required").notNull(),
  requestedBy: uuid("requested_by").references(() => profiles.id),
  reviewedBy: uuid("reviewed_by").references(() => profiles.id),
  refundId: uuid("refund_id").references(() => refunds.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  adminVersion: bigint("admin_version", { mode: "number" })
    .default(1)
    .notNull(),
});
export const adminReconciliation = pgTable("admin_reconciliation", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerEventId: uuid("provider_event_id").references(
    () => providerEvents.id,
  ),
  providerReference: text("provider_reference").notNull(),
  kind: text("kind").notNull(),
  orderId: uuid("order_id").references(() => orders.id),
  payoutId: uuid("payout_id").references(() => payouts.id),
  providerAmountMinor: bigint("provider_amount_minor", { mode: "bigint" }),
  ledgerAmountMinor: bigint("ledger_amount_minor", { mode: "bigint" }),
  reason: text("reason").notNull(),
  status: text("status").default("unmatched").notNull(),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  adminVersion: bigint("admin_version", { mode: "number" })
    .default(1)
    .notNull(),
});

export const operationsRuntime = pgTable('operations_runtime', {
  name: text('name').primaryKey(),
  leaseToken: uuid('lease_token'),
  leaseUntil: timestamp('lease_until', { withTimezone: true }).notNull(),
  lastStartedAt: timestamp('last_started_at', { withTimezone: true }),
  lastSucceededAt: timestamp('last_succeeded_at', { withTimezone: true }),
  lastError: text('last_error'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
