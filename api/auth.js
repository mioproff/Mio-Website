import { adminError, clearSessionCookie, createSessionCookie, json, passwordMatches } from '../lib/blog.js';

export async function GET(request) {
  const unauthorized = adminError(request);
  if (unauthorized) return unauthorized;
  return json({ authenticated: true });
}

export async function POST(request) {
  if (!process.env.ADMIN_PASSWORD) {
    return json({ error: 'ADMIN_PASSWORD ist in den Vercel-Umgebungsvariablen nicht gesetzt.' }, 503);
  }
  if (Number(request.headers.get('content-length') || 0) > 2048) {
    return json({ error: 'Ungültige Anmeldedaten.' }, 400);
  }

  let credentials;
  try {
    credentials = await request.json();
  } catch {
    return json({ error: 'Bitte das Admin-Passwort eingeben.' }, 400);
  }
  if (!credentials || typeof credentials.password !== 'string' || !passwordMatches(credentials.password)) {
    return json({ error: 'Das Passwort ist falsch.' }, 401);
  }
  return json({ authenticated: true }, 200, { 'Set-Cookie': createSessionCookie(request) });
}

export async function DELETE(request) {
  return new Response(null, {
    status: 204,
    headers: {
      'Cache-Control': 'no-store',
      'Set-Cookie': clearSessionCookie(request)
    }
  });
}
