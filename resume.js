import { renderResume } from '/resume-render.js';

const container = document.querySelector('#resume-content');
const printButton = document.querySelector('#print-resume');
printButton.addEventListener('click', () => window.print());

try {
  const response = await fetch('/api/resume', { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Der Lebenslauf konnte nicht geladen werden.');
  renderResume(container, await response.json());
} catch {
  const message = document.createElement('p');
  message.className = 'empty';
  message.textContent = 'Der Lebenslauf ist gerade nicht erreichbar.';
  container.replaceChildren(message);
}
