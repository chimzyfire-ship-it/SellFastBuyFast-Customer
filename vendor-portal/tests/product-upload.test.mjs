import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const helperStart = source.indexOf('function productCategoryProfile(categoryName');
const helperEnd = source.indexOf('function safeMediaUrl(value)', helperStart);
const previewStart = source.indexOf('function photoCountLabel(');
const previewEnd = source.indexOf('\nasync function uploadProductMediaImage(file, position)', previewStart);
const uploadStart = source.indexOf('async function uploadProductMediaImage(file, position)');
const uploadEnd = source.indexOf("document.addEventListener('dragover'", uploadStart);
function harness(upload = async () => ({ error: null }), dimensions = { width: 1200, height: 1200 }) {
  const nodes = new Map();
  for (const id of ['prod-image', 'prod-image-file', 'prod-image-upload-status', 'cover-thumb-preview', 'product-gallery-preview', 'product-photo-count']) {
    nodes.set(id, { value: '', style: {}, dispatchEvent() {}, removeAttribute() {}, setAttribute() {} });
  }
  const submit = { disabled: false };
  const signed = [];
  const canvas = {
    getContext: () => ({ drawImage() {} }),
    toBlob: (done, type) => done(new Blob(['resized'], { type })),
  };
  const notices = [];
  let signingCalls = 0;
  const state = {
    merchant: { id: 'merchant-one' }, productDraft: {},
    client: { storage: { from: () => ({ uploadToSignedUrl: upload }) } },
  };
  const context = vm.createContext({
    state, File, crypto,
    document: {
      createElement: () => canvas,
      getElementById: (id) => nodes.get(id),
      querySelector: () => null,
      querySelectorAll: () => [submit],
    },
    URL: {
      createObjectURL: () => 'blob:test-image',
      revokeObjectURL() {},
    },
    Image: class {
      constructor() {
        this.naturalWidth = dimensions.width;
        this.naturalHeight = dimensions.height;
      }
      set src(_value) {
        this.onload();
      }
    },
    api: async (_path, {body}) => { signed.push(body); signingCalls++; return { path: 'merchant-one/products/photo.png', token: 'signed', signedUrl: 'https://storage.invalid/upload', publicUrl: 'https://storage.invalid/photo.png' }; },
    showNotice: (message, type) => notices.push({ message, type }),
    escapeHtml: (value) => value, escapeAttribute: (value) => value, safeMediaUrl: (value) => value,
    icon: () => '', Event: class {}, console: { error() {} },
  });
  vm.runInContext(source.slice(helperStart, helperEnd) + source.slice(previewStart, previewEnd) + source.slice(uploadStart, uploadEnd), context);
  return { context, canvas, signed, batch: context.uploadProductPhotos, run: (file) => context.uploadProductMediaImage(file), state, nodes, notices, submit, calls: () => signingCalls };
}
const photo = { name: 'photo.png', type: 'image/png', size: 1024 };

test('Successful upload fills the saved draft and image field only after storage succeeds', async () => {
  const h = harness();
  await h.run(photo);
  assert.equal(h.state.productDraft.imageUrl, 'https://storage.invalid/photo.png');
  assert.equal(h.nodes.get('prod-image').value, h.state.productDraft.imageUrl);
  assert.equal(h.state.isUploadingProductImage, false);
  assert.equal(h.submit.disabled, false);
});

test('Storage failures preserve the previous photo and allow retrying the same file', async () => {
  let attempts = 0;
  const h = harness(async () => ({ error: attempts++ === 0 ? { message: 'Upload interrupted' } : null }));
  h.state.productDraft.imageUrl = 'https://storage.invalid/previous.png';
  h.nodes.get('prod-image-file').value = 'photo.png';
  await h.run(photo);
  assert.equal(h.state.productDraft.imageUrl, 'https://storage.invalid/previous.png');
  assert.equal(h.nodes.get('prod-image-file').value, '');
  assert.equal(h.notices.at(-1).type, 'error');
  await h.run(photo);
  assert.equal(h.state.productDraft.imageUrl, 'https://storage.invalid/previous.png');
  assert.deepEqual(Array.from(h.state.productDraft.media, (item) => item.mediaUrl), [
    'https://storage.invalid/previous.png',
    'https://storage.invalid/photo.png',
  ]);
  assert.equal(h.nodes.get('product-photo-count').className, 'status-pill status-pill-success');
});

test('Concurrent uploads are ignored and an upload cannot overwrite a different merchant draft', async () => {
  let complete;
  const h = harness(() => new Promise((resolve) => { complete = resolve; }));
  const pending = h.run(photo);
  await Promise.resolve();
  assert.equal(h.submit.disabled, true);
  await h.run(photo);
  assert.equal(h.calls(), 1);
  h.state.merchant = { id: 'merchant-two' };
  h.state.productDraft = { imageUrl: 'https://storage.invalid/other.png' };
  complete({ error: null });
  await pending;
  assert.equal(h.state.productDraft.imageUrl, 'https://storage.invalid/other.png');
});

test('A non-recommended image size uploads for Operations review instead of blocking the listing', async () => {
  const h = harness(undefined, { width: 320, height: 1200 });
  await h.run(photo);
  assert.equal(h.calls(), 1);
  assert.equal(h.state.productDraft.imageUrl, 'https://storage.invalid/photo.png');
  assert.equal(h.state.productDraft.imageValidation.valid, true);
  assert.equal(h.state.productDraft.imageValidation.meetsGridRecommendation, false);
  assert.match(h.nodes.get('prod-image-upload-status').innerHTML, /Recommended shopper-grid guidance/);
});

test('Unsupported formats and oversized files never request an upload', async () => {
  const h = harness();
  await h.run({ ...photo, type: 'image/heic' });
  await h.run({ ...photo, size: 21 * 1024 * 1024 });
  assert.equal(h.calls(), 0);
  assert.equal(h.notices.length, 2);
});

test('Product Studio uses its native form submit instead of the catalogue-row submit action', () => {
  const studioStart = source.indexOf('<form id="product-form"');
  const studioEnd = source.indexOf('</form>', studioStart);
  const studio = source.slice(studioStart, studioEnd);
  assert.match(studio, /<button class="btn btn-primary" type="submit"/);
  assert.match(studio, /type="submit" value="draft"/);
  assert.match(studio, /type="submit" value="review"/);
  assert.doesNotMatch(studio, /type="submit" data-action="submit-product"/);
});

test('phone photo keeps portrait proportions and signs the resized bytes', async () => {
  let uploaded;
  const h = harness(async (_path, _token, file) => { uploaded = file; return {}; }, {width: 2400, height: 3200});
  await h.run({...photo, size: 8 * 1024 * 1024});
  assert.deepEqual([h.canvas.width, h.canvas.height], [1200, 1600]);
  assert.equal(h.signed[0].contentType, 'image/webp');
  assert.equal(h.signed[0].filename, 'photo.webp');
  assert.equal(h.signed[0].sizeBytes, uploaded.size);
  assert.equal(await uploaded.text(), 'resized');
});

test('batch keeps good photos, skips duplicate bytes and reports a failed file', async () => {
  const h = harness();
  h.nodes.set('product-form', {});
  const shot = (name, bytes) => new File([bytes], name, {type: 'image/jpeg'});
  await h.batch([shot('front.jpg', 'front'), shot('copy.jpg', 'front'), {...photo, type: 'image/heic'}, shot('back.jpg', 'back')]);
  assert.equal(h.calls(), 2);
  assert.equal(h.state.productDraft.media.length, 2);
  assert.match(h.nodes.get('prod-image-upload-status').textContent, /copy.jpg, photo.png/);
});

test('new cover, removal and assistance update inputs without overwriting vendor copy', () => {
  const fields = {};
  for (const name of ['title', 'bullet1', 'bullet2', 'bullet3', 'description', 'specificationsText']) {
    fields[name] = {value: '', dispatchEvent() { this.updated = true; }};
  }
  fields.title.value = 'Linen dress';
  fields.specificationsText.value = 'Material: Linen\nFit: Loose';
  fields.bullet1.value = 'Hand stitched';
  const media = ['front', 'side'].map(mediaUrl => ({mediaUrl}));
  const state = {productDraft: {media}};
  const input = {dispatchEvent() {}};
  const nodes = {'product-form': {elements: fields}, 'prod-image': input, 'draft-details-status': {}, 'prod-image-upload-status': {style: {}}};
  const start = source.indexOf("  if (action === 'draft-details')");
  const end = source.indexOf("  if (action === 'trigger-product-image-upload')", start);
  const parser = source.slice(source.indexOf('function parseProductSpecifications('), source.indexOf('function renderAddProductView()'));
  const run = (action, index) => vm.runInNewContext(parser + '(() => {' + source.slice(start, end) + '})()', {
    action, state, button: {dataset: {index}}, document: {getElementById: id => nodes[id]}, Event, refreshProductGalleryPreview() {},
  });
  run('draft-details');
  assert.equal(fields.bullet1.value, 'Hand stitched');
  assert.equal(fields.bullet2.value, 'Material: Linen');
  assert.ok(fields.bullet2.updated);
  assert.match(fields.description.value, /Linen dress.*Fit: Loose/);
  fields.description.value = 'My edited description';
  run('draft-details');
  assert.equal(fields.description.value, 'My edited description');
  run('photo-cover', 1);
  assert.equal(input.value, 'side');
  run('photo-remove', 0);
  assert.equal(input.value, 'front');
  run('photo-remove', 0);
  assert.equal(input.value, '');
});

test('photo review waits for consent, skips rejected shots and only uploads the chosen file', async () => {
  const uploaded = [];
  const h = harness(async (_path, _token, file) => { uploaded.push(file); return {}; });
  h.nodes.set('photo-help', { checked: true });
  let choose;
  h.context.reviewProductPhoto = () => new Promise(resolve => { choose = resolve; });
  const pending = h.run(photo);
  await Promise.resolve();
  assert.equal(h.calls(), 0);
  assert.equal(h.submit.disabled, true);
  choose({skip: true});
  await pending;
  assert.equal(h.calls(), 0);
  assert.equal(h.submit.disabled, false);
  const file = new File(['centred'], 'centred.jpg', {type: 'image/jpeg'});
  h.context.reviewProductPhoto = async () => ({file, width: 900, height: 900});
  await h.run(photo);
  assert.equal(h.signed[0].contentType, 'image/jpeg');
  assert.equal(uploaded[0], file);
  h.context.reviewProductPhoto = async () => ({original: true});
  await h.run(photo);
  assert.equal(uploaded[1], photo);
});
