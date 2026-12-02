import { del, get, put } from '@vercel/blob';
import crypto from 'node:crypto';

const POSTS_PATH = 'blog/posts.json';
const RESUME_PATH = 'blog/resume.json';
const SESSION_COOKIE = 'mio_admin_session';
const SESSION_LIFETIME = 8 * 60 * 60;

export function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers }
  });
}

function safeEqual(value, expected) {
  const supplied = Buffer.from(value);
  const configured = Buffer.from(expected);
  return supplied.length === configured.length && crypto.timingSafeEqual(supplied, configured);
}

export function passwordMatches(password) {
  const expected = process.env.ADMIN_PASSWORD;
  return Boolean(expected && typeof password === 'string' && safeEqual(password, expected));
}

function sessionSignature(payload) {
  return crypto.createHmac('sha256', process.env.ADMIN_PASSWORD).update(payload).digest('base64url');
}

function sessionToken() {
  const payload = Buffer.from(JSON.stringify({
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_LIFETIME,
    nonce: crypto.randomBytes(16).toString('base64url')
  })).toString('base64url');
  return `${payload}.${sessionSignature(payload)}`;
}

function readCookie(request) {
  const cookie = request.headers.get('cookie') || '';
  const pair = cookie.split(';').map(value => value.trim()).find(value => value.startsWith(`${SESSION_COOKIE}=`));
  return pair ? pair.slice(SESSION_COOKIE.length + 1) : '';
}

export function adminError(request) {
  if (!process.env.ADMIN_PASSWORD) {
    return json({ error: 'ADMIN_PASSWORD ist in den Vercel-Umgebungsvariablen nicht gesetzt.' }, 503);
  }
  const [payload, signature, extra] = readCookie(request).split('.');
  if (!payload || !signature || extra) return json({ error: 'Bitte zuerst anmelden.' }, 401);
  if (!safeEqual(signature, sessionSignature(payload))) return json({ error: 'Bitte erneut anmelden.' }, 401);
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!Number.isInteger(data.expiresAt) || data.expiresAt <= Math.floor(Date.now() / 1000)) {
      return json({ error: 'Deine Anmeldung ist abgelaufen. Bitte erneut anmelden.' }, 401);
    }
  } catch {
    return json({ error: 'Bitte erneut anmelden.' }, 401);
  }
  return null;
}

export function createSessionCookie(request) {
  const secure = new URL(request.url).protocol === 'https:'
    || request.headers.get('x-forwarded-proto') === 'https';
  return `${SESSION_COOKIE}=${sessionToken()}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${SESSION_LIFETIME}${secure ? '; Secure' : ''}`;
}

export function clearSessionCookie(request) {
  const secure = new URL(request.url).protocol === 'https:'
    || request.headers.get('x-forwarded-proto') === 'https';
  return `${SESSION_COOKIE}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function storageError() {
  if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) {
    return json({ error: 'Vercel Blob ist noch nicht mit diesem Projekt verbunden.' }, 503);
  }
  return null;
}

export async function readJsonBlob(pathname, fallback) {
  const blob = await get(pathname, { access: 'public' });
  if (!blob) return { data: fallback, etag: null };
  if (blob.statusCode !== 200 || !blob.stream) throw new Error('Blog-Daten konnten nicht gelesen werden.');
  return { data: await new Response(blob.stream).json(), etag: blob.blob.etag };
}

export async function saveJsonBlob(pathname, data, etag) {
  const options = {
    access: 'public',
    contentType: 'application/json',
    cacheControlMaxAge: 60
  };
  if (etag) {
    options.allowOverwrite = true;
    options.ifMatch = etag;
  }
  await put(pathname, JSON.stringify(data), options);
}

export async function readPosts() {
  const result = await readJsonBlob(POSTS_PATH, []);
  if (!Array.isArray(result.data)) throw new Error('Blog-Daten haben ein ungültiges Format.');
  return { posts: result.data, etag: result.etag };
}

export async function savePosts(posts, etag) {
  if (posts.length === 0) {
    if (etag) await del(POSTS_PATH, { ifMatch: etag });
    return;
  }
  await saveJsonBlob(POSTS_PATH, posts, etag);
}

export async function readResume() {
  const result = await readJsonBlob(RESUME_PATH, {});
  return { resume: result.data, etag: result.etag };
}

export async function saveResume(resume, etag) {
  await saveJsonBlob(RESUME_PATH, resume, etag);
}

export function isImageUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/i.test(url.hostname)
      && /^\/blog\/images\/[a-f0-9-]+\.(?:jpg|png|gif|webp)$/.test(url.pathname)
      && !url.search
      && !url.hash;
  } catch {
    return false;
  }
}

export function isValidPost(post) {
  if (!post || typeof post !== 'object' || Array.isArray(post)) return false;
  const validDate = typeof post.date === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(post.date)
    && !Number.isNaN(Date.parse(`${post.date}T00:00:00.000Z`))
    && new Date(`${post.date}T00:00:00.000Z`).toISOString().startsWith(post.date);
  return typeof post.title === 'string'
    && post.title.trim().length > 0
    && post.title.length <= 140
    && typeof post.content === 'string'
    && post.content.trim().length > 0
    && post.content.length <= 50000
    && validDate
    && (post.image === '' || isImageUrl(post.image));
}

export function isBlobConflict(error) {
  return error?.status === 412
    || error?.statusCode === 412
    || error?.name === 'BlobPreconditionFailedError';
}

export function makePost(post) {
  return {
    id: crypto.randomUUID(),
    title: post.title.trim(),
    content: post.content.trim(),
    date: post.date,
    image: post.image
  };
}

export { POSTS_PATH, RESUME_PATH };
