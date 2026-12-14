// Analyse only a bounded sample. Never infer product attributes or reconstruct hidden parts.
function inspectPhoto({ data, width, height }) {
  const size = width * height;
  const light = new Uint8Array(size);
  const edge = [];
  let dark = 0;
  let sharp = 0;
  for (let i = 0; i < size; i++) {
    const p = i * 4;
    const y = i / width | 0;
    const x = i % width;
    light[i] = (data[p] * 3 + data[p + 1] * 6 + data[p + 2]) / 10;
    if (light[i] < 55 && data[p + 3] > 128) dark++;
    if (!x || !y || x === width - 1 || y === height - 1) edge.push(i);
  }
  for (let i = width; i < size - width; i++) {
    if (i % width === 0 || i % width === width - 1) continue;
    const laplacian = 4 * light[i] - light[i-1] - light[i+1] - light[i-width] - light[i+width];
    if (Math.abs(laplacian) > 22) sharp++;
  }
  const warnings = [];
  if (dark > size * 0.55) warnings.push('This looks dark. Check the details in daylight.');
  if (sharp < size * 0.003) warnings.push('This may be soft. Check the focus on the label and edges.');

  // Only erase background reachable from the outside. Preserve similar colours inside the item.
  const median = [0, 1, 2, 3].map(channel =>
    edge.map(i => data[i*4 + channel]).sort((a, b) => a - b)[Math.floor(edge.length / 2)]);
  function background(i) {
    const p = i * 4;
    if (median[3] < 32) return data[p + 3] < 32;
    return Math.max(Math.abs(data[p] - median[0]), Math.abs(data[p+1] - median[1]),
      Math.abs(data[p+2] - median[2]), Math.abs(data[p+3] - median[3])) <= 32;
  }
  if (edge.filter(background).length < edge.length * 0.94) {
    warnings.push('The outline is unclear. Check for hands, clutter or cut-off edges. Try a plain background.');
    return { warnings };
  }
  const mask = new Uint8Array(size);
  const queue = new Int32Array(size);
  let tail = 0;
  function visit(i) {
    if (mask[i] || !background(i)) return;
    mask[i] = 1;
    queue[tail++] = i;
  }
  edge.forEach(visit);
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    if (i % width) visit(i-1);
    if (i % width < width-1) visit(i+1);
    if (i >= width) visit(i-width);
    if (i < size-width) visit(i+width);
  }
  let left = width, top = height, right = -1, bottom = -1;
  for (let i = 0; i < size; i++) {
    if (mask[i]) continue;
    const x = i % width, y = Math.floor(i / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (size - tail < size * 0.035) {
    warnings.push('Move closer or try a background that contrasts with the item.');
    return { warnings };
  }
  if (!left || !top || right === width-1 || bottom === height-1 || tail < size * 0.12) {
    warnings.push('Leave space around every edge of the product.');
    return { warnings };
  }
  // Keep ambiguous scenes intact when there is a second large separate object.
  const seen = mask.slice();
  let largest = 0;
  for (let i = 0; i < size; i++) {
    if (seen[i]) continue;
    queue[0] = i;
    seen[i] = 1;
    let length = 1;
    for (let head = 0; head < length; head++) {
      const j = queue[head];
      for (const adjacent of [j-1, j+1, j-width, j+width]) {
        if (seen[adjacent]) continue;
        seen[adjacent] = 1;
        queue[length++] = adjacent;
      }
    }
    largest = Math.max(largest, length);
  }
  if (largest < (size - tail) * 0.9) {
    warnings.push('Several separate shapes are visible. Check that nothing blocks the item.');
    return { warnings };
  }
  return { mask, left, top, right, bottom, warnings };
}

function photoCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Photo preview unavailable.');
  return ctx;
}

function framePhoto(image, sample, result) {
  const { left, top, right, bottom, mask } = result;
  const { width, height } = sample;
  const originalWidth = image.naturalWidth;
  const originalHeight = image.naturalHeight;
  const x = left * originalWidth / width, y = top * originalHeight / height;
  const w = (right + 1 - left) * originalWidth / width;
  const h = (bottom + 1 - top) * originalHeight / height;
  const side = Math.min(1600, Math.round(Math.max(w, h) / 0.88));
  const factor = side * 0.88 / Math.max(w, h);
  const dx = (side - w * factor) / 2 - x * factor;
  const dy = (side - h * factor) / 2 - y * factor;
  const alpha = photoCanvas(width, height);
  for (let i = 0; i < mask.length; i++) sample.data[i*4 + 3] = mask[i] ? 0 : 255;
  alpha.putImageData(sample, 0, 0);
  const ctx = photoCanvas(side, side);
  ctx.drawImage(image, dx, dy, originalWidth * factor, originalHeight * factor);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(alpha.canvas, dx, dy, originalWidth * factor, originalHeight * factor);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#F5F4F0';
  ctx.fillRect(0, 0, side, side);
  return ctx.canvas;
}

async function reviewProductPhoto(image, position) {
  const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const sample = photoCanvas(width, height);
  sample.drawImage(image, 0, 0, width, height);
  const pixels = sample.getImageData(0, 0, width, height);
  const result = inspectPhoto(pixels);
  const framed = result.mask ? framePhoto(image, pixels, result) : null;
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-review';
  dialog.setAttribute('aria-labelledby', 'photo-review-title');
  dialog.innerHTML = `
    <h2 id="photo-review-title">Check your photo</h2>
    <p class="photo-position"></p>
    <div class="photo-comparison"><figure><figcaption>Original</figcaption></figure>
      ${framed ? '<figure><figcaption>Centred on neutral</figcaption></figure>' : ''}</div>
    <p class="photo-advice"></p>
    <div class="studio-actions">
      <button type="button" class="btn btn-quiet" value="skip">Skip photo</button>
      <button type="button" class="btn ${framed ? 'btn-secondary' : 'btn-primary'}" value="original">Keep original</button>
      ${framed ? '<button type="button" class="btn btn-primary" value="framed">Use centred photo</button>' : ''}
    </div>`;
  dialog.querySelector('.photo-position').textContent = position;
  dialog.querySelector('figure').prepend(sample.canvas);
  if (framed) dialog.querySelector('figure:last-child').prepend(framed);
  dialog.querySelector('.photo-advice').textContent = [...result.warnings,
    framed ? 'Check the outline, colours and small parts. Keep the original if anything is missing.' : 'No automatic edit was made.'].join(' ');
  const choice = new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true });
    dialog.querySelectorAll('button').forEach(button => button.onclick = () => dialog.close(button.value));
  });
  document.body.append(dialog);
  try {
    dialog.showModal();
    const selected = await choice;
    if (selected === 'original') return { original: true };
    if (selected !== 'framed') return { skip: true };
    const blob = await new Promise(resolve => framed.toBlob(resolve, 'image/jpeg', 0.93));
    if (!blob || blob.size > 5 * 1024 * 1024) throw new Error('Photo encoding failed.');
    return { file: new File([blob], 'centred.jpg', { type: blob.type }), width: framed.width, height: framed.height };
  } finally {
    dialog.remove();
  }
}
