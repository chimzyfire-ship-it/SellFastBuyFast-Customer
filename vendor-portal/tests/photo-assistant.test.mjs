import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const context = vm.createContext({});
vm.runInContext(readFileSync(new URL('../photo-assistant.js', import.meta.url), 'utf8'), context);
function inspect(pixel) {
  const width = 100, height = 100;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = pixel(x, y);
      data.set([value, value, value, 255], (y * width + x) * 4);
    }
  }
  return context.inspectPhoto({ data, width, height });
}

test('an off-centre product keeps highlights surrounded by the product outline', () => {
  const result = inspect((x, y) => x >= 10 && x <= 45 && y >= 25 && y <= 85 && !(x === 23 && y === 50) ? 20 : 255);
  assert.deepEqual([result.left, result.top, result.right, result.bottom], [10, 25, 45, 85]);
  assert.equal(result.mask[5023], 0);
  assert.equal(result.mask[100], 1);
  assert.equal(result.warnings.length, 0);
});

test('low light and soft edges trigger guidance without fabricating a subject', () => {
  const result = inspect((x) => Math.floor(x / 3));
  assert.equal(result.mask, undefined);
  assert.match(result.warnings.join(' '), /dark.*focus/);
});

test('busy backgrounds, touching edges and multiple objects stay intact', () => {
  for (const pattern of [
    (x, y) => (x + y) % 2 ? 255 : 0,
    (x, y) => x <= 40 && y >= 5 && y <= 15 ? 0 : 255,
    (x, y) => y > 20 && y < 80 && ((x > 10 && x < 35) || (x > 60 && x < 85)) ? 0 : 255,
  ]) {
    const result = inspect(pattern);
    assert.equal(result.mask, undefined);
    assert.ok(result.warnings.length);
  }
});
