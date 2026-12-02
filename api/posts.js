import { adminError, isBlobConflict, isValidPost, json, makePost, readPosts, savePosts, storageError } from '../lib/blog.js';

export async function GET() {
  const unavailable = storageError();
  if (unavailable) return unavailable;
  try {
    const { posts } = await readPosts();
    return json(posts);
  } catch (error) {
    console.error(error);
    return json({ error: 'Beiträge konnten nicht geladen werden.' }, 500);
  }
}

export async function POST(request) {
  const unauthorized = adminError(request);
  if (unauthorized) return unauthorized;
  const unavailable = storageError();
  if (unavailable) return unavailable;
  if (Number(request.headers.get('content-length') || 0) > 128 * 1024) {
    return json({ error: 'Der Beitrag ist zu groß.' }, 413);
  }

  let post;
  try {
    post = await request.json();
  } catch {
    return json({ error: 'Die Beitragsdaten sind ungültig.' }, 400);
  }
  if (!isValidPost(post)) {
    return json({ error: 'Bitte Titel, Text, Datum und Bild prüfen.' }, 400);
  }

  try {
    const { posts, etag } = await readPosts();
    const created = makePost(post);
    posts.push(created);
    await savePosts(posts, etag);
    return json(created, 201);
  } catch (error) {
    if (isBlobConflict(error)) {
      return json({ error: 'Ein anderer Speichervorgang war schneller. Bitte erneut versuchen.' }, 409);
    }
    console.error(error);
    return json({ error: 'Der Beitrag konnte nicht gespeichert werden.' }, 500);
  }
}
