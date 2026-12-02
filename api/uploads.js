import { put } from '@vercel/blob';
import crypto from 'node:crypto';
import { adminError, json, storageError } from '../lib/blog.js';

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const MIME_TYPES = {
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp'
};

function imageExtension(buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return '.png';
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return '.jpg';
  if (buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) return '.gif';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  return null;
}

export async function POST(request) {
  const unauthorized = adminError(request);
  if (unauthorized) return unauthorized;
  const unavailable = storageError();
  if (unavailable) return unavailable;
  if (Number(request.headers.get('content-length') || 0) > MAX_IMAGE_SIZE) {
    return json({ error: 'Das Bild darf höchstens 4 MB groß sein.' }, 413);
  }

  try {
    const contents = Buffer.from(await request.arrayBuffer());
    if (contents.length === 0 || contents.length > MAX_IMAGE_SIZE) {
      return json({ error: 'Das Bild darf höchstens 4 MB groß sein.' }, 413);
    }
    const extension = imageExtension(contents);
    if (!extension || request.headers.get('content-type') !== MIME_TYPES[extension]) {
      return json({ error: 'Erlaubt sind JPEG-, PNG-, GIF- und WebP-Bilder.' }, 415);
    }
    const pathname = `blog/images/${crypto.randomUUID()}${extension}`;
    const blob = await put(pathname, contents, {
      access: 'public',
      contentType: MIME_TYPES[extension],
      addRandomSuffix: false
    });
    return json({ url: blob.url }, 201);
  } catch (error) {
    console.error(error);
    return json({ error: 'Das Bild konnte nicht gespeichert werden.' }, 500);
  }
}
