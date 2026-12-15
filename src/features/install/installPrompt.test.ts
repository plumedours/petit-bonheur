import { expect, it } from 'vitest';
import { detectPlatform } from './installPrompt';

it.each([
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)', 5, 'ios'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'ios'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, 'other'],
  ['Mozilla/5.0 (Linux; Android 16; Pixel 10)', 5, 'android'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10, 'other'],
])('%s (%i) : %s', (userAgent, touchPoints, platform) =>
  expect(detectPlatform(userAgent, touchPoints)).toBe(platform),
);
