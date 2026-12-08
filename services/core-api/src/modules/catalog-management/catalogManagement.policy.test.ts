import assert from 'node:assert/strict';
import test from 'node:test';
import { AppError } from '../../lib/errors.js';
import {
  assertProductDetailContentReadyForSubmission,
  assertProductReadyForSubmission,
  assertProductTransition,
  requiresRemoderation,
} from './catalogManagement.policy.js';

test('allows merchant submission and moderator decisions', () => {
  assert.doesNotThrow(() => assertProductTransition('draft', 'pending_approval'));
  assert.doesNotThrow(() => assertProductTransition('pending_approval', 'published'));
  assert.doesNotThrow(() => assertProductTransition('pending_approval', 'rejected'));
  assert.doesNotThrow(() => assertProductTransition('rejected', 'draft'));
});

test('allows Operations to review incomplete submissions and remoderates listing-affecting edits', () => {
  assert.doesNotThrow(() => assertProductReadyForSubmission({
    description: 'Handcrafted leather Oxford shoes with cushioned insoles.',
    category: { isActive: true, parentId: null },
    variants: [{ sku: 'SFBF-OXFORD-42', priceMinor: 4_500_000 }],
    media: [{ mediaType: 'image' }],
    weightKg: 0.85,
    dimensionsCm: '33 × 21 × 12',
  }));
  assert.doesNotThrow(() => assertProductReadyForSubmission({
    description: 'Too short',
    category: null,
    variants: [{ sku: null, priceMinor: 0 }],
    media: [],
    weightKg: 0,
    dimensionsCm: '',
  }));
  assert.equal(requiresRemoderation({ comparePriceMinor: 5_500_000 } as any), false);
  assert.equal(requiresRemoderation({ title: 'Updated product title' }), true);
  assert.equal(requiresRemoderation({ condition: 'open_box' }), true);
  assert.equal(requiresRemoderation({ tags: ['leather', 'formal'] }), true);
});

test('requires two product photos, a description, highlights, and item specifications for submission', () => {
  const complete = {
    description: 'Lightweight canvas sneakers with a cushioned insole for everyday wear.',
    highlights: ['Cushioned insole', 'Breathable canvas upper'],
    specifications: { Material: 'Canvas', Fit: 'Regular' },
    media: [{ mediaType: 'image' }, { mediaType: 'image' }],
  };
  assert.doesNotThrow(() => assertProductDetailContentReadyForSubmission(complete));

  assert.throws(() => assertProductDetailContentReadyForSubmission({
    ...complete,
    media: [{ mediaType: 'image' }],
  }), /at least 2 clear product photos/);
  assert.throws(() => assertProductDetailContentReadyForSubmission({
    ...complete,
    specifications: { Material: 'Canvas', 'Care instructions': 'Wipe clean' },
  }), /at least 2 item-specific specifications/);
});

test('rejects publishing without moderation and editing a pending product', () => {
  assert.throws(
    () => assertProductTransition('draft', 'published'),
    (error) => error instanceof AppError && error.code === 'INVALID_PRODUCT_TRANSITION'
  );
  assert.throws(
    () => assertProductTransition('pending_approval', 'archived'),
    (error) => error instanceof AppError && error.code === 'INVALID_PRODUCT_TRANSITION'
  );
});

test('enforces safe media types and 5MB size limits for product uploads', async () => {
  const { MediaUploadUrlSchema, extensionForMediaContentType, MAX_MEDIA_SIZE_BYTES } = await import('./catalogManagement.policy.js');

  // Valid inputs
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/jpeg', sizeBytes: 1024 }).success, true);
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/png', sizeBytes: 5 * 1024 * 1024 }).success, true);
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/webp', sizeBytes: 2_000_000, filename: 'shoe.webp' }).success, true);

  // Invalid MIME types (SVG, GIF, PDF, HTML, executable)
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/svg+xml', sizeBytes: 1024 }).success, false);
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/gif', sizeBytes: 1024 }).success, false);
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'application/pdf', sizeBytes: 1024 }).success, false);
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'text/html', sizeBytes: 1024 }).success, false);

  // Invalid sizes (exceeding 5MB or non-positive)
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/jpeg', sizeBytes: MAX_MEDIA_SIZE_BYTES + 1 }).success, false);
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/jpeg', sizeBytes: 0 }).success, false);
  assert.equal(MediaUploadUrlSchema.safeParse({ contentType: 'image/jpeg', sizeBytes: -100 }).success, false);

  // File extension helper
  assert.equal(extensionForMediaContentType('image/jpeg'), 'jpg');
  assert.equal(extensionForMediaContentType('image/png'), 'png');
  assert.equal(extensionForMediaContentType('image/webp'), 'webp');
  assert.equal(extensionForMediaContentType('other'), 'jpg');
});
