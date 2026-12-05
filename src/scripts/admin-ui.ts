// Admin mode: add, edit and delete content from the site itself.
// Saves go straight to the GitHub repo through its API, using a key that only this browser keeps.
import { parse, stringify } from 'yaml';

const REPO = 'rmhill18/personal-website';
const BRANCH = 'main';
const KEY = 'rh-admin-token';
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?name=Personal%20site%20admin&description=Admin%20mode%20on%20my%20personal%20site&target_name=rmhill18&expires_in=365&contents=write';

let token: string | null = null;

// ---------- small helpers ----------
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'untitled';
const dateStr = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').slice(0, 10));
const b64 = (s: string) => {
  let bin = '';
  new TextEncoder().encode(s).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
};
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
const blobB64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(b);
  });

// ---------- GitHub API ----------
async function gh(path: string, init: RequestInit = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (r.status === 401) {
    signOut();
    throw new Error('Your key was rejected or has expired. Sign in again with a new key.');
  }
  return r;
}
const contentsPath = (p: string) => `/contents/${p.split('/').map(encodeURIComponent).join('/')}`;
async function getFile(path: string): Promise<{ sha: string; text: string } | null> {
  const r = await gh(`${contentsPath(path)}?ref=${BRANCH}&t=${Date.now()}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Couldn't read ${path} (${r.status}).`);
  const j = await r.json();
  return { sha: j.sha, text: unb64(j.content) };
}
async function failMsg(r: Response) {
  if (r.status === 403 || r.status === 404)
    return 'GitHub refused the save. Check that your key has access to the personal-website repo with "Contents: Read and write".';
  if (r.status === 409 || r.status === 422) return 'This file changed somewhere else. Reload the page and try again.';
  return `GitHub returned an error (${r.status}).`;
}
async function putFile(path: string, contentB64: string, message: string, sha?: string): Promise<string> {
  const r = await gh(contentsPath(path), {
    method: 'PUT',
    body: JSON.stringify({ message, content: contentB64, branch: BRANCH, ...(sha ? { sha } : {}) }),
  });
  if (!r.ok) throw new Error(await failMsg(r));
  return (await r.json()).commit.sha;
}
async function deleteFile(path: string, sha: string, message: string): Promise<string> {
  const r = await gh(contentsPath(path), { method: 'DELETE', body: JSON.stringify({ message, sha, branch: BRANCH }) });
  if (!r.ok) throw new Error(await failMsg(r));
  return (await r.json()).commit.sha;
}
async function freePath(folder: string, slug: string, ext: string) {
  for (let n = 1; n < 50; n++) {
    const p = `${folder}/${slug}${n > 1 ? `-${n}` : ''}.${ext}`;
    if (!(await getFile(p))) return p;
  }
  throw new Error('Too many entries with this name. Try a different title.');
}

// ---------- file formats ----------
const toMarkdown = (data: Record<string, unknown>, body: string) =>
  `---\n${stringify(data).trimEnd()}\n---\n${body.trim() ? `\n${body.trim()}\n` : ''}`;
function fromMarkdown(text: string) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  return m ? { data: (parse(m[1]) ?? {}) as Record<string, any>, body: m[2].trim() } : { data: {}, body: text };
}
async function shrinkImage(file: File) {
  try {
    const img = await createImageBitmap(file);
    const s = Math.min(1, 2000 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej()), 'image/jpeg', 0.85));
    return { data: await blobB64(blob), ext: 'jpg' };
  } catch {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) throw new Error('Please choose a JPG, PNG or WebP photo.');
    return { data: await blobB64(file), ext };
  }
}

// ---------- what each kind of content looks like ----------
type Field = {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'select' | 'number' | 'rating' | 'checkbox' | 'list' | 'lines' | 'url' | 'email' | 'image' | 'file' | 'group';
  options?: [string, string][];
  required?: boolean;
  hint?: string;
  fields?: Field[]; // for groups
  item?: string; // for groups: name of one item
};
const F = {
  title: (label = 'Title'): Field => ({ name: 'title', label, type: 'text', required: true }),
  date: (): Field => ({ name: 'date', label: 'Date', type: 'date', required: true }),
  draft: (): Field => ({ name: 'draft', label: 'Hide from the site for now (draft)', type: 'checkbox' }),
  body: (label: string, hint = 'Plain text works. Leave a blank line between paragraphs.'): Field => ({ name: 'body', label, type: 'textarea', hint }),
};
type Kind = {
  noun: string;
  file?: string; // single-file settings
  folder?: string;
  fields: Field[];
  slug?: (d: Record<string, any>) => string;
  page: (id: string, d: Record<string, any>) => string;
  list?: string;
};
const catSlug: Record<string, string> = { movie: 'movies', music: 'music', clothes: 'clothes' };
const kinds: Record<string, Kind> = {
  diary: {
    noun: 'diary entry',
    folder: 'src/content/diary',
    fields: [F.title(), F.date(), { name: 'mood', label: 'Mood', type: 'text', hint: 'Optional, one or two words' }, F.body('Entry'), F.draft()],
    slug: (d) => `${d.date}-${slugify(d.title)}`,
    page: (id) => `life/diary/${id}/`,
    list: 'life/diary/',
  },
  reviews: {
    noun: 'review',
    folder: 'src/content/reviews',
    fields: [
      F.title("What you're reviewing"),
      { name: 'category', label: 'Category', type: 'select', required: true, options: [['movie', 'Movie'], ['music', 'Music'], ['clothes', 'Clothes']] },
      { name: 'creator', label: 'Made by', type: 'text', hint: 'Optional: director, artist or brand' },
      { name: 'rating', label: 'Rating', type: 'rating', required: true },
      F.date(),
      F.body('Your review'),
      F.draft(),
    ],
    slug: (d) => slugify(d.title),
    page: (id, d) => `life/reviews/${catSlug[d.category] ?? 'movies'}/${id}/`,
    list: 'life/reviews/',
  },
  photos: {
    noun: 'photo',
    folder: 'src/content/photos',
    fields: [
      { name: 'image', label: 'Photo', type: 'image', required: true },
      { name: 'caption', label: 'Caption', type: 'text' },
      F.date(),
      F.draft(),
    ],
    slug: (d) => `${d.date}-${slugify(d.caption || 'photo')}`,
    page: () => 'life/photos/',
    list: 'life/photos/',
  },
  projects: {
    noun: 'project',
    folder: 'src/content/projects',
    fields: [
      F.title('Project name'),
      { name: 'summary', label: 'One-sentence summary', type: 'text', required: true, hint: 'What it does and who it helps' },
      { name: 'tech', label: 'Tech used', type: 'list', hint: 'Separate with commas, e.g. Python, FastAPI, React' },
      F.date(),
      { name: 'url', label: 'Live site link', type: 'url' },
      { name: 'repo', label: 'Code link (GitHub)', type: 'url' },
      { name: 'featured', label: 'Show on the home page', type: 'checkbox' },
      F.body('Write-up', 'The problem, how you built it, and the result.'),
      F.draft(),
    ],
    slug: (d) => slugify(d.title),
    page: (id) => `projects/${id}/`,
    list: 'projects/',
  },
  site: {
    noun: 'site info',
    file: 'src/data/site.json',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'role', label: 'Role', type: 'text', required: true },
      { name: 'location', label: 'Location', type: 'text', required: true },
      { name: 'tagline', label: 'Tagline (home page)', type: 'text', required: true },
      { name: 'now', label: "What I'm doing now", type: 'lines', hint: 'One item per line' },
      { name: 'links.github', label: 'GitHub link', type: 'url' },
      { name: 'links.linkedin', label: 'LinkedIn link', type: 'url' },
      { name: 'links.email', label: 'Email', type: 'email' },
      { name: 'life_intro', label: 'Intro on the personal side', type: 'textarea' },
    ],
    page: () => '',
  },
  resume: {
    noun: 'resume',
    file: 'src/data/resume.json',
    fields: [
      { name: 'summary', label: 'Summary', type: 'textarea' },
      {
        name: 'experience', label: 'Experience', type: 'group', item: 'job',
        fields: [
          { name: 'role', label: 'Job title', type: 'text', required: true },
          { name: 'org', label: 'Company', type: 'text', required: true },
          { name: 'when', label: 'Dates', type: 'text', hint: 'e.g. May 2024 – Present' },
          { name: 'points', label: 'What you did', type: 'lines', hint: 'One point per line' },
        ],
      },
      {
        name: 'education', label: 'Education', type: 'group', item: 'school',
        fields: [
          { name: 'degree', label: 'Degree', type: 'text', required: true },
          { name: 'school', label: 'School', type: 'text', required: true },
          { name: 'when', label: 'Dates', type: 'text' },
          { name: 'notes', label: 'Notes', type: 'text', hint: 'Optional: GPA, honors, courses' },
        ],
      },
      {
        name: 'skills', label: 'Skills', type: 'group', item: 'skill group',
        fields: [
          { name: 'group', label: 'Group', type: 'text', required: true, hint: 'e.g. Languages' },
          { name: 'items', label: 'Skills', type: 'list', hint: 'Separate with commas' },
        ],
      },
      { name: 'pdf', label: 'Resume PDF', type: 'file', hint: 'Optional. Upload a PDF to show a download button.' },
    ],
    page: () => 'resume/',
  },
};

const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setPath = (o: any, p: string, v: unknown) => {
  const ks = p.split('.');
  let a = o;
  ks.slice(0, -1).forEach((k) => (a = a[k] ??= {}));
  a[ks[ks.length - 1]] = v;
};

// ---------- form rendering ----------
let uid = 0;
function fieldHtml(f: Field, v: any): string {
  const id = `adm-${++uid}`;
  const req = f.required ? ' required' : '';
  const hint = f.hint ? `<small>${esc(f.hint)}</small>` : '';
  const label = `<label for="${id}">${esc(f.label)}</label>`;
  const attrs = `id="${id}" data-f="${esc(f.name)}" data-t="${f.type}"${req}`;
  switch (f.type) {
    case 'checkbox':
      return `<div class="adm-check"><input type="checkbox" ${attrs}${v ? ' checked' : ''}><label for="${id}">${esc(f.label)}</label></div>`;
    case 'textarea':
      return `<div class="adm-field">${label}<textarea ${attrs} rows="${f.name === 'body' ? 10 : 4}">${esc(v)}</textarea>${hint}</div>`;
    case 'lines':
      return `<div class="adm-field">${label}<textarea ${attrs} rows="4">${esc((v ?? []).join('\n'))}</textarea>${hint}</div>`;
    case 'list':
      return `<div class="adm-field">${label}<input type="text" ${attrs} value="${esc((v ?? []).join(', '))}">${hint}</div>`;
    case 'select':
      return `<div class="adm-field">${label}<select ${attrs}>${f.options!.map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}>${l}</option>`).join('')}</select>${hint}</div>`;
    case 'rating': {
      const cur = v == null || v === '' ? 3 : Number(v);
      const opts = Array.from({ length: 11 }, (_, i) => 5 - i / 2)
        .map((r) => `<option value="${r}"${r === cur ? ' selected' : ''}>${'★'.repeat(Math.floor(r))}${r % 1 ? '½' : ''}${'☆'.repeat(5 - Math.ceil(r))}  ${r} / 5</option>`)
        .join('');
      return `<div class="adm-field">${label}<select ${attrs}>${opts}</select>${hint}</div>`;
    }
    case 'number':
      return `<div class="adm-field">${label}<input type="number" inputmode="decimal" min="0" max="5" step="0.5" ${attrs} value="${esc(v ?? 3)}">${hint}</div>`;
    case 'date':
      return `<div class="adm-field">${label}<input type="date" ${attrs} value="${esc(dateStr(v) || today())}">${hint}</div>`;
    case 'image':
      return `<div class="adm-field">${label}${v ? `<small>Current file: ${esc(v)}. Choose a new photo only to replace it.</small>` : ''}<input type="file" accept="image/*" ${attrs.replace(req, v ? '' : req)}>${hint}</div>`;
    case 'file':
      return `<div class="adm-field">${label}${v ? `<small>Current file: ${esc(v)}.</small>` : ''}<input type="file" accept="application/pdf" ${attrs}>${hint}${v ? `<div class="adm-check"><input type="checkbox" id="${id}-rm" data-remove="${esc(f.name)}"><label for="${id}-rm">Remove the PDF</label></div>` : ''}</div>`;
    case 'group': {
      const items: any[] = v ?? [];
      return `<fieldset class="adm-group" data-f="${esc(f.name)}" data-t="group"><legend>${esc(f.label)}</legend>
        <div class="adm-items">${items.map((it) => groupItem(f, it)).join('')}</div>
        <button type="button" class="adm-btn ghost" data-add="${esc(f.name)}">+ Add ${esc(f.item ?? 'item')}</button></fieldset>`;
    }
    default:
      return `<div class="adm-field">${label}<input type="${f.type}" ${attrs} value="${esc(v)}">${hint}</div>`;
  }
}
const groupItem = (f: Field, it: any) =>
  `<div class="adm-item">${f.fields!.map((sf) => fieldHtml(sf, it?.[sf.name])).join('')}<button type="button" class="adm-link danger" data-remove-item>Remove this ${esc(f.item ?? 'item')}</button></div>`;

function readField(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): unknown {
  const t = el.dataset.t;
  const v = (el as HTMLInputElement).value;
  if (t === 'checkbox') return (el as HTMLInputElement).checked;
  if (t === 'number' || t === 'rating') return Number(v);
  if (t === 'list') return v.split(',').map((s) => s.trim()).filter(Boolean);
  if (t === 'lines') return v.split('\n').map((s) => s.trim()).filter(Boolean);
  if (t === 'image' || t === 'file') return (el as HTMLInputElement).files?.[0] ?? null;
  return v.trim();
}
function readForm(root: Element, fields: Field[]) {
  const out: Record<string, any> = {};
  for (const f of fields) {
    if (f.type === 'group') {
      const g = root.querySelector(`:scope [data-t="group"][data-f="${f.name}"]`)!;
      out[f.name] = [...g.querySelectorAll(':scope > .adm-items > .adm-item')].map((item) => {
        const o = readForm(item, f.fields!);
        for (const k of Object.keys(o)) if (o[k] === '') delete o[k];
        return o;
      });
    } else {
      const own = root.classList.contains('adm-item') ? root : null;
      const el = [...root.querySelectorAll<HTMLInputElement>(`[data-f="${f.name}"]:not(fieldset)`)].find((x) => x.closest('.adm-item') === own);
      out[f.name] = el ? readField(el) : undefined;
    }
  }
  return out;
}

// ---------- UI shell ----------
let dlg: HTMLDialogElement;
let toastEl: HTMLDivElement;
function shell() {
  dlg = document.createElement('dialog');
  dlg.className = 'adm-dialog';
  document.body.append(dlg);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  toastEl = document.createElement('div');
  toastEl.className = 'adm-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.hidden = true;
  document.body.append(toastEl);
}
function toast(html: string, stay = false) {
  toastEl.innerHTML = `${html}<button type="button" class="adm-x" aria-label="Close">×</button>`;
  toastEl.hidden = false;
  toastEl.querySelector('.adm-x')!.addEventListener('click', () => (toastEl.hidden = true));
  if (!stay) setTimeout(() => (toastEl.hidden = true), 6000);
}

function showBar() {
  document.querySelectorAll<HTMLElement>('[data-admin]').forEach((el) => (el.hidden = false));
  if (document.querySelector('.adm-bar')) return;
  const bar = document.createElement('div');
  bar.className = 'adm-bar';
  bar.innerHTML = `<strong>Admin</strong>
    <button type="button" data-new="diary">+ Diary</button>
    <button type="button" data-new="reviews">+ Review</button>
    <button type="button" data-new="photos">+ Photo</button>
    <button type="button" data-new="projects">+ Project</button>
    <button type="button" data-edit="site" data-path="src/data/site.json">Site info</button>
    <button type="button" data-edit="resume" data-path="src/data/resume.json">Resume</button>
    <button type="button" data-signout>Sign out</button>`;
  document.body.append(bar);
  document.body.classList.add('adm-on');
}

function signOut() {
  try { localStorage.removeItem(KEY); } catch {}
  token = null;
  document.querySelectorAll<HTMLElement>('[data-admin]').forEach((el) => (el.hidden = true));
  document.querySelector('.adm-bar')?.remove();
  document.body.classList.remove('adm-on');
}

function signInDialog() {
  dlg.innerHTML = `<form method="dialog" class="adm-form">
    <h2>Admin sign-in</h2>
    <p>Paste your GitHub key to add and edit content on this site. It's saved only in this browser.</p>
    <details><summary>How to get a key (once per device, about 2 minutes)</summary>
      <ol>
        <li>Open <a href="${TOKEN_URL}" target="_blank" rel="noopener">GitHub's new key page</a>.</li>
        <li>Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick <b>personal-website</b>.</li>
        <li>Under <b>Permissions → Repository permissions</b>, set <b>Contents</b> to <b>Read and write</b>.</li>
        <li>Click <b>Generate token</b>, copy it, and paste it below.</li>
      </ol>
    </details>
    <div class="adm-field"><label for="adm-token">GitHub key</label><input id="adm-token" type="password" autocomplete="off" spellcheck="false" required placeholder="github_pat_…"></div>
    <p class="adm-err" hidden></p>
    <div class="adm-actions"><button type="button" class="adm-btn ghost" data-close>Cancel</button><button class="adm-btn">Sign in</button></div>
  </form>`;
  const form = dlg.querySelector('form')!;
  const err = form.querySelector<HTMLElement>('.adm-err')!;
  form.querySelector('[data-close]')!.addEventListener('click', () => dlg.close());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector<HTMLButtonElement>('button:not([data-close])')!;
    btn.disabled = true;
    btn.textContent = 'Checking…';
    token = (form.querySelector('#adm-token') as HTMLInputElement).value.trim();
    try {
      const r = await gh('');
      if (!r.ok) throw new Error("That key can't see the personal-website repo. Check its repository access.");
      try { localStorage.setItem(KEY, token); } catch {}
      dlg.close();
      showBar();
      toast('Admin mode is on. Use the bar at the bottom or the buttons on each page.');
    } catch (x) {
      token = null;
      err.textContent = (x as Error).message;
      err.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign in';
    }
  });
  dlg.showModal();
}

// ---------- editing ----------
async function openEditor(kindName: string, path?: string, preset?: Record<string, any>) {
  const kind = kinds[kindName];
  if (!kind) return;
  let data: Record<string, any> = { ...preset };
  let body = '';
  let sha: string | undefined;
  dlg.innerHTML = `<div class="adm-form"><p>Loading…</p></div>`;
  dlg.showModal();
  try {
    if (path) {
      const f = await getFile(path);
      if (!f) throw new Error('This item could not be found. It may have just been deleted.');
      sha = f.sha;
      if (kind.file) data = JSON.parse(f.text);
      else ({ data, body } = fromMarkdown(f.text));
    }
  } catch (x) {
    dlg.innerHTML = `<div class="adm-form"><p class="adm-err">${esc((x as Error).message)}</p><div class="adm-actions"><button class="adm-btn" data-close>Close</button></div></div>`;
    dlg.querySelector('[data-close]')!.addEventListener('click', () => dlg.close());
    return;
  }
  const values = { ...data, body };
  const title = `${path ? 'Edit' : 'New'} ${kind.noun}`;
  dlg.innerHTML = `<form class="adm-form" novalidate>
    <h2>${esc(title.charAt(0).toUpperCase() + title.slice(1))}</h2>
    ${kind.fields.map((f) => fieldHtml(f, getPath(values, f.name))).join('')}
    <p class="adm-err" hidden></p>
    <div class="adm-actions">
      ${path && !kind.file ? `<button type="button" class="adm-link danger" data-delete>Delete</button>` : ''}
      <span class="adm-spacer"></span>
      <button type="button" class="adm-btn ghost" data-close>Cancel</button>
      <button class="adm-btn">Save</button>
    </div>
  </form>`;
  const form = dlg.querySelector('form')!;
  const err = form.querySelector<HTMLElement>('.adm-err')!;
  const fail = (m: string) => {
    err.textContent = m;
    err.hidden = false;
    err.scrollIntoView({ block: 'nearest' });
  };
  form.querySelector('[data-close]')!.addEventListener('click', () => dlg.close());
  form.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const add = t.closest<HTMLElement>('[data-add]');
    if (add) {
      const f = kind.fields.find((x) => x.name === add.dataset.add)!;
      add.previousElementSibling!.insertAdjacentHTML('beforeend', groupItem(f, {}));
    }
    if (t.closest('[data-remove-item]')) t.closest('.adm-item')!.remove();
  });
  form.querySelector('[data-delete]')?.addEventListener('click', async () => {
    if (!confirm(`Delete this ${kind.noun}? This can't be undone from here.`)) return;
    try {
      busy(form, true);
      const commit = await deleteFile(path!, sha!, `Delete ${kind.noun}: ${data.title ?? data.caption ?? path}`);
      dlg.close();
      published(commit, kind.list ?? '');
    } catch (x) {
      fail((x as Error).message);
      busy(form, false);
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;
    // required fields
    for (const el of form.querySelectorAll<HTMLInputElement>('[required]')) {
      if (!el.value.trim()) return fail(`Please fill in "${el.labels?.[0]?.textContent ?? el.dataset.f}".`);
    }
    const out = readForm(form, kind.fields);
    if ('rating' in out && !(out.rating >= 0 && out.rating <= 5 && (out.rating * 2) % 1 === 0))
      return fail('The rating must be between 0 and 5, in steps of 0.5.');
    for (const k of ['url', 'repo', 'links.github', 'links.linkedin']) {
      const v = k in out ? out[k] : undefined;
      if (v && !/^https?:\/\/\S+$/.test(v)) return fail('Links must start with https://');
    }
    busy(form, true);
    try {
      let commit: string;
      let page: string;
      if (kind.file) {
        // Settings file: merge the form into the existing JSON.
        const json = { ...data };
        for (const f of kind.fields) {
          if (f.type === 'file') continue;
          setPath(json, f.name, out[f.name] ?? '');
        }
        const pdfField = kind.fields.find((f) => f.type === 'file');
        if (pdfField) {
          const file = out[pdfField.name] as File | null;
          const remove = form.querySelector<HTMLInputElement>(`[data-remove="${pdfField.name}"]`)?.checked;
          if (file) {
            if (file.type !== 'application/pdf') throw new Error('The resume must be a PDF file.');
            const existing = await getFile('public/resume.pdf');
            await putFile('public/resume.pdf', await blobB64(file), 'Upload resume PDF', existing?.sha);
            json.pdf = 'resume.pdf';
          } else if (remove) json.pdf = '';
        }
        commit = await putFile(kind.file, b64(JSON.stringify(json, null, 2) + '\n'), `Update ${kind.noun}`, sha);
        page = kind.page('', json);
      } else {
        const fm: Record<string, any> = {};
        let newBody = '';
        for (const f of kind.fields) {
          const v = out[f.name];
          if (f.name === 'body') newBody = String(v ?? '');
          else if (f.type === 'image') continue;
          else if (f.type === 'checkbox') { if (v || f.name === 'draft') fm[f.name] = !!v; }
          else if (v === '' || v == null || (Array.isArray(v) && !v.length && f.name !== 'tech')) continue;
          else fm[f.name] = v;
        }
        let filePath = path;
        if (!filePath) filePath = await freePath(kind.folder!, kind.slug!(fm), 'md');
        const id = filePath.split('/').pop()!.replace(/\.md$/, '');
        const imgField = kind.fields.find((f) => f.type === 'image');
        if (imgField) {
          const file = out[imgField.name] as File | null;
          if (file) {
            const img = await shrinkImage(file);
            const imgPath = await freePath(kind.folder!, id, img.ext);
            await putFile(imgPath, img.data, `Upload photo ${imgPath.split('/').pop()}`);
            fm.image = imgPath.split('/').pop();
          } else if (data.image) fm.image = data.image;
          else throw new Error('Please choose a photo.');
        }
        commit = await putFile(filePath, b64(toMarkdown(fm, newBody)), `${path ? 'Update' : 'Add'} ${kind.noun}: ${fm.title ?? fm.caption ?? id}`, sha);
        page = fm.draft ? '' : kind.page(id, fm);
      }
      dlg.close();
      published(commit, page);
    } catch (x) {
      fail((x as Error).message);
      busy(form, false);
    }
  });
  (form.querySelector('input:not([type=checkbox]),textarea,select') as HTMLElement | null)?.focus();
}
function busy(form: HTMLFormElement, on: boolean) {
  form.querySelectorAll('button').forEach((b) => (b.disabled = on));
  const save = form.querySelector<HTMLButtonElement>('.adm-actions .adm-btn:not(.ghost)');
  if (save) save.textContent = on ? 'Saving…' : 'Save';
}

// After a save, watch the live site until the build with this commit is published.
async function published(commit: string, page: string) {
  toast('<b>Saved.</b> Publishing to the site… this usually takes about a minute.', true);
  const started = Date.now();
  while (Date.now() - started < 5 * 60_000) {
    await new Promise((r) => setTimeout(r, 6000));
    try {
      const html = await (await fetch(`${BASE}/?v=${Date.now()}`, { cache: 'no-store' })).text();
      if (html.includes(`content="${commit}"`)) {
        // Open the saved item (or reload this page for drafts and settings).
        toast('<b>Live now.</b> Opening…', true);
        setTimeout(() => {
          const href = `${BASE}/${page}`;
          if (!page || href === location.pathname) location.reload();
          else location.href = href;
        }, 700);
        return;
      }
    } catch {}
  }
  toast('<b>Saved.</b> It is taking longer than usual to publish; refresh in a few minutes.', true);
}

// ---------- start ----------
export function start(saved: string | null) {
  token = saved;
  shell();
  document.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-new],[data-edit],[data-signout]');
    if (!t || !token) return;
    e.preventDefault();
    if (t.hasAttribute('data-signout')) {
      signOut();
      toast('Signed out. Your key was removed from this browser.');
    } else if (t.dataset.new) openEditor(t.dataset.new, undefined, t.dataset.preset ? JSON.parse(t.dataset.preset) : undefined);
    else if (t.dataset.edit) openEditor(t.dataset.edit, t.dataset.path);
  });
  if (token) showBar();
  else signInDialog();
  // Drop ?admin from the address so links shared from this page stay clean.
  if (location.search.includes('admin')) history.replaceState(null, '', location.pathname + location.hash);
}
