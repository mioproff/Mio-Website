import { adminError, isBlobConflict, json, readResume, saveResume, storageError } from '../lib/blog.js';

const TEXT_LIMITS = {
  name: 120,
  headline: 160,
  email: 254,
  phone: 50,
  location: 120,
  website: 2048,
  summary: 5000,
  skills: 3000,
  languages: 3000
};
const ENTRY_FIELDS = {
  experience: ['role', 'employer', 'location', 'start', 'end', 'details'],
  education: ['qualification', 'institution', 'location', 'start', 'end', 'details']
};
const ENTRY_LIMITS = {
  role: 160,
  employer: 160,
  qualification: 160,
  institution: 160,
  location: 120,
  start: 40,
  end: 40,
  details: 4000
};
const REQUIRED_ENTRY_FIELDS = {
  experience: ['role', 'employer'],
  education: ['qualification', 'institution']
};

function isText(value, limit) {
  return typeof value === 'string' && value.length <= limit;
}

function isValidResume(resume) {
  if (!resume || typeof resume !== 'object' || Array.isArray(resume) || !isText(resume.name, TEXT_LIMITS.name) || !resume.name.trim()) {
    return false;
  }
  if (!Object.entries(TEXT_LIMITS).every(([field, limit]) => isText(resume[field], limit))) return false;
  if (resume.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resume.email)) return false;
  if (resume.website) {
    try {
      if (!['http:', 'https:'].includes(new URL(resume.website).protocol)) return false;
    } catch {
      return false;
    }
  }
  return Object.entries(ENTRY_FIELDS).every(([section, fields]) => (
    Array.isArray(resume[section])
      && resume[section].length <= 20
      && resume[section].every(entry => entry
        && typeof entry === 'object'
        && !Array.isArray(entry)
        && REQUIRED_ENTRY_FIELDS[section].every(field => typeof entry[field] === 'string' && entry[field].trim())
        && fields.every(field => isText(entry[field], ENTRY_LIMITS[field])))
  ));
}

export async function GET() {
  const unavailable = storageError();
  if (unavailable) return unavailable;
  try {
    const { resume } = await readResume();
    return json(resume);
  } catch (error) {
    console.error(error);
    return json({ error: 'Der Lebenslauf konnte nicht geladen werden.' }, 500);
  }
}

export async function PUT(request) {
  const unauthorized = adminError(request);
  if (unauthorized) return unauthorized;
  const unavailable = storageError();
  if (unavailable) return unavailable;
  if (Number(request.headers.get('content-length') || 0) > 128 * 1024) {
    return json({ error: 'Der Lebenslauf ist zu groß.' }, 413);
  }

  let resume;
  try {
    resume = await request.json();
  } catch {
    return json({ error: 'Die Lebenslaufdaten sind ungültig.' }, 400);
  }
  if (!isValidResume(resume)) {
    return json({ error: 'Bitte Namen, Kontaktdaten und Einträge prüfen.' }, 400);
  }

  try {
    const { etag } = await readResume();
    await saveResume(resume, etag);
    return json({ saved: true });
  } catch (error) {
    if (isBlobConflict(error)) {
      return json({ error: 'Ein anderer Speichervorgang war schneller. Bitte erneut versuchen.' }, 409);
    }
    console.error(error);
    return json({ error: 'Der Lebenslauf konnte nicht gespeichert werden.' }, 500);
  }
}
