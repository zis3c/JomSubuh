import { describe, expect, it } from 'vitest';
import { urlBase64ToUint8Array } from '@/services/push';

describe('urlBase64ToUint8Array', () => {
  it('decodes a url-safe key to the original bytes', () => {
    expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3]);
    expect(Array.from(urlBase64ToUint8Array('-_8'))).toEqual([251, 255]);
  });
});
