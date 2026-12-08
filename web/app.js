import { diff } from '/audit.mjs';

const field = (id) => document.getElementById(id);
const form = field('controls');
const submit = form.querySelector('button');
const download = field('export');
const status = field('status');
let captured;

function make(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function channels(value) {
  const match = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(value);
  return match ? { rgb: match.slice(1, 4).map(Number), opacity: Number(match[4] ?? 1) } : null;
}

function background(view, element) {
  for (let current = element; current; current = current.parentElement) {
    const style = view.getComputedStyle(current);
    if (style.backgroundImage !== 'none' || Number(style.opacity) !== 1) return null;
    const paint = channels(style.backgroundColor);
    if (!paint || (paint.opacity > 0 && paint.opacity < 1)) return null;
    if (paint.opacity === 1) return paint.rgb;
  }
  return [255, 255, 255];
}

function inspect(frame) {
  const view = frame.contentWindow;
  const document = frame.contentDocument;
  const targets = Array.from(document.querySelectorAll('[data-audit]'), (element) => {
    const style = view.getComputedStyle(element);
    const paint = channels(style.color);
    const focusable = element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[hidden],[inert]')
      && element.getClientRects().length > 0 && style.visibility === 'visible';
    return {
      id: element.dataset.audit, label: element.dataset.label, action: element.hasAttribute('data-action'),
      text: element.hasAttribute('data-text'), focusable, fontSize: parseFloat(style.fontSize),
      fontWeight: Number(style.fontWeight), foreground: paint?.opacity === 1 ? paint.rgb : null,
      background: background(view, element),
    };
  });
  return { width: view.innerWidth, scrollWidth: document.documentElement.scrollWidth, targets };
}

function frameReady(frame, path) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('The component fixture could not be loaded.')), 6000);
    frame.addEventListener('load', () => {
      clearTimeout(timeout);
      if (!frame.contentDocument?.querySelector('[data-audit]')) reject(new Error('The fixture has no annotated targets.'));
      else resolve();
    }, { once: true });
    frame.src = path;
  });
}

function render(result) {
  field('counts').textContent = result.before.failures.length + ' baseline findings · ' + result.after.failures.length +
    ' candidate findings · ' + result.after.skipped.length + ' candidate checks skipped.';
  field('findings').replaceChildren(...(result.added.length ? result.added.map((issue) => {
    const row = make('li');
    row.append(make('strong', issue.check + ' · ' + issue.target), make('p', issue.evidence));
    return row;
  }) : [make('li', 'No new findings at this width.')]));
  status.textContent = result.added.length + ' new findings at ' + captured.candidate.width + ' px.';
}

async function compare() {
  submit.disabled = true;
  download.disabled = true;
  status.dataset.error = 'false';
  try {
    const width = Number(field('width').value);
    for (const id of ['baseline', 'candidate']) field(id).width = width;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    captured = { baseline: inspect(field('baseline')), candidate: inspect(field('candidate')) };
    render(diff(captured.baseline, captured.candidate));
    download.disabled = false;
  } catch (error) {
    status.dataset.error = 'true';
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
}

download.addEventListener('click', () => {
  if (!captured) return;
  const link = make('a');
  const file = new Blob([JSON.stringify(captured, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = 'accesstrack-capture.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
});
form.addEventListener('submit', (event) => { event.preventDefault(); compare(); });
submit.disabled = true;
Promise.all([frameReady(field('baseline'), '/fixtures/baseline.html'), frameReady(field('candidate'), '/fixtures/candidate.html')])
  .then(compare)
  .catch((error) => { status.dataset.error = 'true'; status.textContent = error.message; });
