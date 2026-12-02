function textElement(tag, value, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  return element;
}

function addContact(list, label, value, href) {
  if (!value) return;
  const item = document.createElement('li');
  if (href) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = value;
    item.append(link);
  } else {
    item.textContent = value;
  }
  item.setAttribute('aria-label', `${label}: ${value}`);
  list.append(item);
}

function makeSection(title) {
  const section = document.createElement('section');
  section.className = 'resume-section';
  section.append(textElement('h2', title));
  return section;
}

function period(start, end) {
  return [start, end].filter(Boolean).join(' – ');
}

function addEntries(target, entries, primaryKey, secondaryKey) {
  entries.forEach(entry => {
    const item = document.createElement('article');
    item.className = 'resume-entry';
    const heading = document.createElement('div');
    heading.className = 'resume-entry-heading';
    const title = document.createElement('h3');
    title.textContent = entry[primaryKey] || '';
    const dates = textElement('p', period(entry.start, entry.end), 'resume-period');
    heading.append(title, dates);
    item.append(heading);

    const subheading = [entry[secondaryKey], entry.location].filter(Boolean).join(' · ');
    if (subheading) item.append(textElement('p', subheading, 'resume-subheading'));
    if (entry.details) item.append(textElement('p', entry.details, 'resume-details'));
    target.append(item);
  });
}

function addTags(values, title) {
  const tags = values.split(/[\n,;]+/).map(value => value.trim()).filter(Boolean);
  if (!tags.length) return;
  const section = makeSection(title);
  const list = document.createElement('ul');
  list.className = 'resume-tags';
  tags.forEach(value => list.append(textElement('li', value)));
  section.append(list);
  return section;
}

export function renderResume(target, resume) {
  target.replaceChildren();
  if (!resume || !resume.name) {
    target.append(textElement('p', 'Der Lebenslauf wurde noch nicht erstellt.', 'empty'));
    return;
  }

  const sheet = document.createElement('article');
  sheet.className = 'resume-sheet';
  const header = document.createElement('header');
  header.className = 'resume-heading';
  header.append(textElement('p', 'Lebenslauf', 'eyebrow'));
  header.append(textElement('h1', resume.name));
  if (resume.headline) header.append(textElement('p', resume.headline, 'resume-headline'));
  const contact = document.createElement('ul');
  contact.className = 'resume-contact';
  addContact(contact, 'Ort', resume.location);
  addContact(contact, 'E-Mail', resume.email, resume.email ? `mailto:${resume.email}` : '');
  addContact(contact, 'Telefon', resume.phone, resume.phone ? `tel:${resume.phone}` : '');
  if (resume.website) {
    try {
      const website = new URL(resume.website);
      if (['http:', 'https:'].includes(website.protocol)) addContact(contact, 'Website', website.hostname, website.href);
    } catch {}
  }
  if (contact.children.length) header.append(contact);
  sheet.append(header);

  if (resume.summary) {
    const section = makeSection('Profil');
    section.append(textElement('p', resume.summary, 'resume-details'));
    sheet.append(section);
  }
  if (resume.experience?.length) {
    const section = makeSection('Berufserfahrung');
    addEntries(section, resume.experience, 'role', 'employer');
    sheet.append(section);
  }
  if (resume.education?.length) {
    const section = makeSection('Ausbildung');
    addEntries(section, resume.education, 'qualification', 'institution');
    sheet.append(section);
  }
  const skills = addTags(resume.skills || '', 'Fähigkeiten');
  if (skills) sheet.append(skills);
  const languages = addTags(resume.languages || '', 'Sprachen');
  if (languages) sheet.append(languages);
  target.append(sheet);
}
