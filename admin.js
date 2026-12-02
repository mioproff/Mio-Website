import { renderResume } from '/resume-render.js';

const API = '/api';
const loginScreen = document.querySelector('#login-screen');
const workspace = document.querySelector('#admin-workspace');
const loginForm = document.querySelector('#login-form');
const loginPassword = document.querySelector('#login-password');
const loginButton = document.querySelector('#login-button');
const loginStatus = document.querySelector('#login-status');
const logoutButton = document.querySelector('#logout-button');
const tabButtons = [...document.querySelectorAll('.admin-tab')];
const panels = [...document.querySelectorAll('.admin-panel')];
const postForm = document.querySelector('#post-form');
const postList = document.querySelector('#posts-list');
const postStatus = document.querySelector('#form-status');
const postSubmit = document.querySelector('#submit-button');
const imageInput = document.querySelector('#image');
const imagePreview = document.querySelector('#preview');
const postDate = document.querySelector('#date');
const resumeForm = document.querySelector('#resume-form');
const resumeStatus = document.querySelector('#resume-status');
const resumeSaveButton = document.querySelector('#save-resume');
const resumePreview = document.querySelector('#resume-preview');
const ENTRY_FIELDS = {
  experience: ['role', 'employer', 'location', 'start', 'end', 'details'],
  education: ['qualification', 'institution', 'location', 'start', 'end', 'details']
};
const RESUME_FIELDS = ['name', 'headline', 'email', 'phone', 'location', 'website', 'summary', 'skills', 'languages'];
let previewUrl = '';
let entryId = 0;

function localDate() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

postDate.value = localDate();

function setStatus(element, message, type = '') {
  element.textContent = message;
  element.className = `status ${type}`;
}

function readableError(error, fallback) {
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) {
    return 'Backend nicht erreichbar. Öffne die Vercel-Adresse oder starte lokal mit „npx vercel dev“.';
  }
  return error.message || fallback;
}

async function requireSuccess(response, fallback) {
  if (response.ok) return;
  let message = fallback;
  try {
    const data = await response.json();
    if (data.error) message = data.error;
  } catch {}
  if (response.status === 401) showLogin(message);
  throw new Error(message);
}

function showLogin(message = '') {
  workspace.hidden = true;
  loginScreen.hidden = false;
  loginPassword.value = '';
  setStatus(loginStatus, message, message ? 'error' : '');
  loginPassword.focus();
}

async function showWorkspace() {
  loginScreen.hidden = true;
  workspace.hidden = false;
  await Promise.all([loadPosts(), loadResume()]);
}

function activatePanel(panelId, focusButton = false) {
  tabButtons.forEach(button => {
    const selected = button.getAttribute('aria-controls') === panelId;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    if (selected && focusButton) button.focus();
  });
  panels.forEach(panel => { panel.hidden = panel.id !== panelId; });
}

tabButtons.forEach(button => {
  button.addEventListener('click', () => activatePanel(button.getAttribute('aria-controls')));
  button.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = tabButtons.indexOf(button);
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? tabButtons.length - 1
        : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length;
    activatePanel(tabButtons[next].getAttribute('aria-controls'), true);
  });
});

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  loginButton.disabled = true;
  loginButton.textContent = 'Wird geprüft …';
  setStatus(loginStatus, '');
  try {
    const response = await fetch(`${API}/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password: loginPassword.value })
    });
    await requireSuccess(response, 'Anmeldung fehlgeschlagen.');
    loginPassword.value = '';
    await showWorkspace();
  } catch (error) {
    loginPassword.value = '';
    setStatus(loginStatus, readableError(error, 'Anmeldung fehlgeschlagen.'), 'error');
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = 'Anmelden';
  }
});

logoutButton.addEventListener('click', async () => {
  try {
    const response = await fetch(`${API}/auth`, { method: 'DELETE' });
    await requireSuccess(response, 'Abmelden fehlgeschlagen.');
    showLogin('Du wurdest abgemeldet.');
  } catch (error) {
    showLogin(readableError(error, 'Abmelden fehlgeschlagen. Bitte die Seite neu laden.'));
  }
});

async function checkSession() {
  try {
    const response = await fetch(`${API}/auth`, { headers: { Accept: 'application/json' } });
    if (response.ok) {
      await showWorkspace();
      return;
    }
    if (response.status === 401) {
      showLogin();
      return;
    }
    await requireSuccess(response, 'Die Anmeldung ist gerade nicht erreichbar.');
  } catch (error) {
    setStatus(loginStatus, readableError(error, 'Verbindung zum Server fehlgeschlagen.'), 'error');
  }
}

function clearImagePreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
  imagePreview.removeAttribute('src');
  imagePreview.style.display = 'none';
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function showPosts(posts) {
  postList.replaceChildren();
  if (!Array.isArray(posts) || posts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Noch keine Beiträge veröffentlicht.';
    postList.append(empty);
    return;
  }

  [...posts]
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .forEach(post => {
      const row = document.createElement('article');
      row.className = 'post-row';
      const thumb = document.createElement('div');
      thumb.className = 'thumb';
      if (post.image) {
        const image = document.createElement('img');
        image.src = post.image;
        image.alt = '';
        thumb.append(image);
      } else {
        thumb.textContent = '✳';
      }

      const info = document.createElement('div');
      const title = document.createElement('h3');
      title.textContent = post.title || 'Ohne Titel';
      const date = document.createElement('time');
      date.textContent = formatDate(post.date || '');
      info.append(title, date);
      row.append(thumb, info);

      const button = document.createElement('button');
      button.className = 'delete';
      button.type = 'button';
      button.textContent = 'Löschen';
      button.setAttribute('aria-label', `Beitrag ${post.title || ''} löschen`);
      button.addEventListener('click', () => removePost(post.id, button));
      row.append(button);
      postList.append(row);
    });
}

async function loadPosts() {
  try {
    const response = await fetch(`${API}/posts`, { headers: { Accept: 'application/json' } });
    await requireSuccess(response, 'Beiträge konnten nicht geladen werden.');
    const data = await response.json();
    showPosts(Array.isArray(data) ? data : data.posts);
  } catch (error) {
    const message = document.createElement('p');
    message.className = 'empty';
    message.textContent = readableError(error, 'Beiträge nicht erreichbar. Vercel-Blob-Verbindung prüfen.');
    postList.replaceChildren(message);
  }
}

async function removePost(id, button) {
  if (!confirm('Diesen Beitrag und sein Bild dauerhaft löschen?')) return;
  button.disabled = true;
  try {
    const response = await fetch(`${API}/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await requireSuccess(response, 'Der Beitrag konnte nicht gelöscht werden.');
    await loadPosts();
  } catch (error) {
    button.disabled = false;
    alert(readableError(error, 'Der Beitrag konnte nicht gelöscht werden.'));
  }
}

imageInput.addEventListener('change', () => {
  clearImagePreview();
  const file = imageInput.files[0];
  if (!file) return;
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    imageInput.value = '';
    setStatus(postStatus, 'Bitte ein JPEG-, PNG-, GIF- oder WebP-Bild auswählen.', 'error');
    return;
  }
  if (file.size > 4 * 1024 * 1024) {
    imageInput.value = '';
    setStatus(postStatus, 'Das Bild darf höchstens 4 MB groß sein.', 'error');
    return;
  }
  previewUrl = URL.createObjectURL(file);
  imagePreview.src = previewUrl;
  imagePreview.style.display = 'block';
});

postForm.addEventListener('reset', () => {
  setStatus(postStatus, '');
  clearImagePreview();
  setTimeout(() => { postDate.value = localDate(); }, 0);
});

postForm.addEventListener('submit', async event => {
  event.preventDefault();
  setStatus(postStatus, '');
  postSubmit.disabled = true;
  postSubmit.textContent = 'Wird veröffentlicht …';
  try {
    let imageUrl = '';
    const file = imageInput.files[0];
    if (file) {
      const upload = await fetch(`${API}/uploads`, {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file
      });
      await requireSuccess(upload, 'Das Bild konnte nicht hochgeladen werden.');
      const result = await upload.json();
      if (!result.url) throw new Error('Der Server hat keine Bildadresse zurückgegeben.');
      imageUrl = result.url;
    }

    const payload = {
      title: postForm.elements.title.value.trim(),
      content: postForm.elements.content.value.trim(),
      date: postForm.elements.date.value,
      image: imageUrl
    };
    const response = await fetch(`${API}/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    await requireSuccess(response, 'Der Beitrag konnte nicht gespeichert werden.');
    postForm.reset();
    setStatus(postStatus, 'Beitrag wurde veröffentlicht.', 'success');
    await loadPosts();
  } catch (error) {
    setStatus(postStatus, readableError(error, 'Veröffentlichung fehlgeschlagen.'), 'error');
  } finally {
    postSubmit.disabled = false;
    postSubmit.textContent = 'Veröffentlichen';
  }
});

function createField(labelText, name, value = '', options = {}) {
  const field = document.createElement('div');
  field.className = `field${options.wide ? ' field-wide' : ''}`;
  const id = `resume-entry-${++entryId}`;
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = labelText;
  const input = document.createElement(options.multiline ? 'textarea' : 'input');
  input.id = id;
  input.name = name;
  input.dataset.entryField = name;
  input.maxLength = options.maxLength || 4000;
  if (options.multiline) {
    input.rows = 3;
  } else {
    input.type = 'text';
    if (options.required) input.required = true;
    if (options.placeholder) input.placeholder = options.placeholder;
  }
  input.value = value || '';
  field.append(label, input);
  return field;
}

function addResumeEntry(section, data = {}) {
  const container = document.querySelector(`#${section}-entries`);
  if (container.children.length >= 20) {
    setStatus(resumeStatus, 'Pro Bereich sind höchstens 20 Stationen möglich.', 'error');
    return;
  }
  const item = document.createElement('fieldset');
  item.className = 'resume-entry-editor';
  const legend = document.createElement('legend');
  legend.textContent = section === 'experience' ? 'Berufliche Station' : 'Ausbildungsstation';
  item.append(legend);

  const grid = document.createElement('div');
  grid.className = 'field-grid entry-grid';
  if (section === 'experience') {
    grid.append(createField('Position / Tätigkeit', 'role', data.role, { required: true }));
    grid.append(createField('Arbeitgeber', 'employer', data.employer, { required: true }));
  } else {
    grid.append(createField('Abschluss / Ausbildung', 'qualification', data.qualification, { required: true }));
    grid.append(createField('Schule / Institution', 'institution', data.institution, { required: true }));
  }
  grid.append(createField('Ort (optional)', 'location', data.location));
  grid.append(createField('Von', 'start', data.start, { placeholder: 'MM/JJJJ' }));
  grid.append(createField('Bis', 'end', data.end, { placeholder: 'Heute oder MM/JJJJ' }));
  grid.append(createField('Aufgaben / Details', 'details', data.details, { multiline: true, wide: true }));

  const remove = document.createElement('button');
  remove.className = 'secondary remove-entry';
  remove.type = 'button';
  remove.textContent = 'Station entfernen';
  remove.addEventListener('click', () => {
    item.remove();
    refreshResumePreview();
  });
  item.append(grid, remove);
  container.append(item);
}

document.querySelector('#add-experience').addEventListener('click', () => addResumeEntry('experience'));
document.querySelector('#add-education').addEventListener('click', () => addResumeEntry('education'));

function collectEntries(section) {
  return [...document.querySelectorAll(`#${section}-entries .resume-entry-editor`)]
    .map(item => Object.fromEntries([...item.querySelectorAll('[data-entry-field]')].map(field => [field.name, field.value.trim()])))
    .filter(entry => Object.values(entry).some(Boolean));
}

function collectResume() {
  const resume = Object.fromEntries(RESUME_FIELDS.map(field => [field, resumeForm.elements.namedItem(field).value.trim()]));
  resume.experience = collectEntries('experience');
  resume.education = collectEntries('education');
  return resume;
}

function refreshResumePreview() {
  renderResume(resumePreview, collectResume());
}

function populateResume(resume) {
  RESUME_FIELDS.forEach(field => { resumeForm.elements.namedItem(field).value = resume[field] || ''; });
  document.querySelector('#experience-entries').replaceChildren();
  document.querySelector('#education-entries').replaceChildren();
  (resume.experience || []).forEach(entry => addResumeEntry('experience', entry));
  (resume.education || []).forEach(entry => addResumeEntry('education', entry));
  refreshResumePreview();
}

async function loadResume() {
  try {
    const response = await fetch(`${API}/resume`, { headers: { Accept: 'application/json' } });
    await requireSuccess(response, 'Der Lebenslauf konnte nicht geladen werden.');
    populateResume(await response.json());
  } catch (error) {
    setStatus(resumeStatus, readableError(error, 'Lebenslauf nicht erreichbar.'), 'error');
  }
}

resumeForm.addEventListener('input', refreshResumePreview);

resumeForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!resumeForm.reportValidity()) return;
  resumeSaveButton.disabled = true;
  resumeSaveButton.textContent = 'Wird gespeichert …';
  setStatus(resumeStatus, '');
  try {
    const response = await fetch(`${API}/resume`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(collectResume())
    });
    await requireSuccess(response, 'Der Lebenslauf konnte nicht gespeichert werden.');
    setStatus(resumeStatus, 'Lebenslauf gespeichert.', 'success');
  } catch (error) {
    setStatus(resumeStatus, readableError(error, 'Speichern fehlgeschlagen.'), 'error');
  } finally {
    resumeSaveButton.disabled = false;
    resumeSaveButton.textContent = 'Lebenslauf speichern';
  }
});

checkSession();
