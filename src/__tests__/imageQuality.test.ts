import { describe, expect, it } from 'vitest';
import { isBlankImageData } from '@/utils/imageQuality';

function solid(rgba: [number, number, number, number], pixels = 1024): Uint8ClampedArray {
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i += 1) {
    data[i * 4] = rgba[0];
    data[i * 4 + 1] = rgba[1];
    data[i * 4 + 2] = rgba[2];
    data[i * 4 + 3] = rgba[3];
  }
  return data;
}

function varied(pixels = 1024): Uint8ClampedArray {
  const data = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i += 1) {
    const value = i % 2 === 0 ? 10 : 230;
    data[i * 4] = value;
    data[i * 4 + 1] = value;
    data[i * 4 + 2] = value;
    data[i * 4 + 3] = 255;
  }
  return data;
}

describe('isBlankImageData', () => {
  it('rejects an all-black or all-white frame', () => {
    expect(isBlankImageData(solid([0, 0, 0, 255]))).toBe(true);
    expect(isBlankImageData(solid([255, 255, 255, 255]))).toBe(true);
  });

  it('accepts a frame with real detail', () => {
    expect(isBlankImageData(varied())).toBe(false);
  });
});
