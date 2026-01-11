import { describe, test, expect, beforeAll } from 'bun:test';

// Add delay to give inspector client time to connect and enable domains
beforeAll(async () => {
  console.log('[TEST] Starting tests, waiting 5000ms for inspector to connect...');
  await Bun.sleep(5000);
  console.log('[TEST] Delay complete, running tests');
});

describe('Example Test Suite', () => {
  test('simple addition', () => {
    expect(1 + 1).toBe(2);
  });

  test('simple subtraction', () => {
    expect(5 - 3).toBe(2);
  });

  test('simple multiplication', () => {
    expect(2 * 3).toBe(6);
  });
});
