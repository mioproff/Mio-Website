import { del } from '@vercel/blob';
import { adminError, isBlobConflict, json, readPosts, savePosts, storageError } from '../../lib/blog.js';

export async function DELETE(request) {
  const unauthorized = adminError(request);
  if (unauthorized) return unauthorized;
  const unavailable = storageError();
  if (unavailable) return unavailable;

  const match = /^\/api\/posts\/([a-f0-9-]+)$/.exec(new URL(request.url).pathname);
  if (!match) return json({ error: 'Ungültige Beitrags-ID.' }, 400);

  try {
    const { posts, etag } = await readPosts();
    const index = posts.findIndex(post => post.id === match[1]);
    if (index === -1) return json({ error: 'Der Beitrag wurde nicht gefunden.' }, 404);
    const [post] = posts.splice(index, 1);
    await savePosts(posts, etag);
    if (post.image) await del(post.image);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (isBlobConflict(error)) {
      return json({ error: 'Ein anderer Speichervorgang war schneller. Bitte erneut versuchen.' }, 409);
    }
    console.error(error);
    return json({ error: 'Der Beitrag konnte nicht gelöscht werden.' }, 500);
  }
}
