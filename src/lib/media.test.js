import { describe, expect, it } from 'vitest';
import { approximateDataUrlBytes, mediaToDataUrl } from './media.js';

describe('media conversion', () => {
  it('keeps an existing image data URL intact', async () => {
    const dataUrl = 'data:image/png;base64,AQID';
    await expect(mediaToDataUrl({ dataUrl })).resolves.toBe(dataUrl);
  });

  it('converts a native base64 thumbnail into an image data URL', async () => {
    await expect(mediaToDataUrl({ thumbnail: 'AQID', format: 'jpg' })).resolves.toBe('data:image/jpeg;base64,AQID');
  });

  it('estimates the binary size represented by a data URL', () => {
    expect(approximateDataUrlBytes('data:image/png;base64,AQID')).toBe(3);
    expect(approximateDataUrlBytes(null)).toBe(0);
  });
});
