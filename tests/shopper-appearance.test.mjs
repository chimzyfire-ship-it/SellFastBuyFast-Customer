import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, NIGHT, componentStyles } from '../src/theme/colors.js';

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const value = parseInt(pair, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function checkContrast(text, background) {
  const a = luminance(text);
  const b = luminance(background);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert.ok(ratio >= 4.5, `${text} on ${background} has only ${ratio.toFixed(2)}:1 contrast`);
}

for (const [mode, colors] of [['light', COLORS], ['dark', NIGHT]]) {
  test(`${mode} shopper text, actions and form states meet 4.5:1 contrast`, () => {
    const ui = componentStyles(colors);
    for (const surface of [colors.background, colors.surface, colors.cardBg]) {
      for (const text of [ui.title.color, ui.body.color, ui.label.color, colors.textMuted]) {
        checkContrast(text, surface);
      }
    }
    checkContrast(ui.actionText.color, ui.action.backgroundColor);
    checkContrast(ui.label.color, colors.emeraldSubtle);
    checkContrast(colors.onGold, colors.goldLight);
    checkContrast(colors.badgeRed, colors.warningSurface);
    checkContrast(ui.segmentText.color, ui.segmentTrack.backgroundColor);
    checkContrast(ui.segmentSelectedText.color, ui.segmentSelected.backgroundColor);
  });
}
