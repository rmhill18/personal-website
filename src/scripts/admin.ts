// Loads admin mode only for the site owner: when this browser holds a saved key,
// or when the page is opened with ?admin. Visitors download nothing more.
let token: string | null = null;
try { token = localStorage.getItem('rh-admin-token'); } catch {}
if (token || new URLSearchParams(location.search).has('admin')) {
  import('./admin-ui').then((m) => m.start(token));
}
