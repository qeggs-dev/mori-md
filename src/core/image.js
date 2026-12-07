export const IMAGE_FORMATS = Object.freeze({
  png: {
    id: 'png',
    label: 'PNG',
    extension: 'png',
    mime: 'image/png',
    description: '清晰无损',
  },
  jpeg: {
    id: 'jpeg',
    label: 'JPEG',
    extension: 'jpg',
    mime: 'image/jpeg',
    description: '更小体积',
  },
  svg: {
    id: 'svg',
    label: 'SVG',
    extension: 'svg',
    mime: 'image/svg+xml',
    description: '可缩放',
  },
});

export function getImageFormat(value) {
  return IMAGE_FORMATS[value] || IMAGE_FORMATS.png;
}

export function formatBytes(bytes) {
  const number = Number(bytes) || 0;
  if (number < 1024) return number + ' B';
  if (number < 1024 * 1024) return (number / 1024).toFixed(number < 10 * 1024 ? 1 : 0) + ' KB';
  return (number / (1024 * 1024)).toFixed(1) + ' MB';
}

export function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== 'string' || dataUrl.slice(0, 5) !== 'data:') {
    throw new Error('无效的图片数据');
  }

  const comma = dataUrl.indexOf(',');
  if (comma === -1) throw new Error('无效的图片数据');

  const metadata = dataUrl.slice(5, comma);
  const body = dataUrl.slice(comma + 1);
  const isBase64 = /;base64/i.test(metadata);
  const mime = metadata.split(';')[0] || 'application/octet-stream';

  let bytes;
  if (isBase64) {
    const binary = atob(body.replace(/\s/g, ''));
    bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
  } else {
    let decoded = body;
    try {
      decoded = decodeURIComponent(body);
    } catch (error) {
      decoded = body;
    }
    bytes = new TextEncoder().encode(decoded);
  }

  return new Blob([bytes], { type: mime });
}
