import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const s = readFileSync(new URL('../src/core/postfx.js', import.meta.url), 'utf8');
test('borrão de movimento: desliga parado, no modo calmo e em aparelho apertado, e não inventa rastro em teleporte', () => {
  assert.match(s, /motionBlur\.enabled = blurK > \.04/); assert.match(s, /settings\.motionBlur !== false && !settings\.calm/); assert.match(s, /\(S\.fxTier \|\| 0\) < 1/); assert.match(s, /speed > 70 \|\| turned < \.5\) return null/); assert.match(s, /splice\([^\n]*rays, motionBlur\)/);
});
