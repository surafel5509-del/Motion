export async function mediaToDataUrl(media) {
  if (!media) return null;
  if (typeof media.dataUrl === 'string' && media.dataUrl.startsWith('data:image/')) return media.dataUrl;
  if (typeof media.webPath === 'string') {
    try {
      const response = await fetch(media.webPath);
      if (response.ok) {
        const blob = await response.blob();
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) return dataUrl;
      }
    } catch { /* Some native providers expose only a base64 thumbnail. */ }
  }
  const encoded = media.thumbnail || media.base64String;
  if (typeof encoded === 'string' && encoded.length) {
    if (encoded.startsWith('data:image/')) return encoded;
    const format = String(media.format || 'jpeg').toLowerCase();
    const mime = format === 'jpg' || format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
    return `data:${mime};base64,${encoded}`;
  }
  return null;
}

export function approximateDataUrlBytes(dataUrl) {
  if (typeof dataUrl !== 'string') return 0;
  const payload = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.ceil((payload.length * 3) / 4);
}
