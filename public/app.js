// Wallora front end: a tiny hash-router that renders every page from the API
const app = document.getElementById('app');
const api = async (u, o) => (await fetch('/api' + u, o)).json();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const mb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB';
const liked = () => JSON.parse(localStorage.liked || '[]');
const best = w => w.res[w.res.length - 1];
const heart = w => `<button class="like ${liked().includes(w.id) ? 'on' : ''}" data-id="${w.id}" aria-label="Like">♥ <span>${w.likes}</span></button>`;
const card = w => `<article class="card"><a class="img" href="#/w/${w.id}"><img loading="lazy" src="${w.thumb}" alt="${esc(w.title)}"><span class="badge">${best(w).label}</span></a>
  <div class="meta"><h3>${esc(w.title)}</h3><small>${esc(w.category)}</small><div class="acts"><a class="btn sm" href="#/w/${w.id}">Preview</a><a class="btn sm pri" href="/api/wallpapers/${w.id}/download/${best(w).key}">Download</a>${heart(w)}</div></div></article>`;
const grid = l => l.length ? `<div class="grid">${l.map(card).join('')}</div>` : '<p class="empty">No wallpapers match. Try a different search or filter.</p>';
const sec = (t, l, more) => `<section><div class="head"><h2>${t}</h2><a href="#/browse?${more}">View all</a></div>${grid(l)}</section>`;
const cats = c => `<div class="cats">${c.map(x => `<a class="cat" href="#/browse?cat=${encodeURIComponent(x.name)}"><b>${x.name}</b><small>${x.count} wallpaper${x.count == 1 ? '' : 's'}</small></a>`).join('')}</div>`;
const go = form => form.onsubmit = e => { e.preventDefault(); location.hash = '#/browse?' + new URLSearchParams([...new FormData(form)].filter(x => x[1])); };

const routes = {
  async home() {
    const [f, t, n, c] = await Promise.all([api('/wallpapers?featured=1&limit=4'), api('/wallpapers?sort=trending&limit=8'), api('/wallpapers?sort=latest&limit=8'), api('/categories')]);
    app.innerHTML = `<section class="hero"><h1>Discover Your Perfect Wallpaper</h1><p>Free wallpapers in Full HD, 2K, 4K and 8K. Pick one, download it, done.</p>
      <form class="search" id="sf"><input name="q" placeholder="Search by name or category" aria-label="Search"><button class="btn pri">Search</button></form></section>`
      + sec('Featured wallpapers', f, 'sort=popular') + sec('Trending now', t, 'sort=trending') + sec('Latest wallpapers', n, 'sort=latest')
      + `<section><div class="head"><h2>Popular categories</h2><a href="#/categories">All categories</a></div>${cats(c.filter(x => x.count).sort((a, b) => b.count - a.count).slice(0, 8))}</section>`;
    go(document.getElementById('sf'));
  },
  async categories() { app.innerHTML = `<section><h1 class="title">Categories</h1><br>${cats(await api('/categories'))}</section>`; },
  async browse(p) {
    const [c, l] = await Promise.all([api('/categories'), api('/wallpapers?' + p)]);
    const sel = (name, opts) => `<select name="${name}" aria-label="${name}">${opts.map(([v, t]) => `<option value="${v}" ${p.get(name) == v || (!p.get(name) && !v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    app.innerHTML = `<section><h1 class="title">${esc(p.get('cat') || (p.get('q') ? 'Results for “' + p.get('q') + '”' : 'Browse wallpapers'))}</h1>
      <form class="filters" id="ff"><input name="q" value="${esc(p.get('q'))}" placeholder="Search by name or category">
      ${sel('cat', [['', 'All categories'], ...c.map(x => [x.name, x.name])])}${sel('res', [['', 'Any resolution'], ['fhd', 'Full HD'], ['2k', '2K'], ['4k', '4K'], ['8k', '8K']])}
      ${sel('sort', [['latest', 'Latest'], ['popular', 'Most popular'], ['trending', 'Most downloaded']])}</form>${grid(l)}</section>`;
    const ff = document.getElementById('ff'); go(ff); ff.onchange = () => ff.requestSubmit();
  },
  async w(id) {
    const w = await api('/wallpapers/' + id); if (w.error) return notFound();
    const rel = (await api('/wallpapers?cat=' + encodeURIComponent(w.category) + '&limit=5')).filter(x => x.id !== id).slice(0, 4);
    document.title = w.title + ' · Wallora';
    app.innerHTML = `<section class="detail" style="margin-top:36px"><img class="big" src="${w.thumb}" alt="${esc(w.title)}">
      <div class="panel"><a href="#/browse?cat=${encodeURIComponent(w.category)}" style="color:var(--b)">${esc(w.category)}</a><h1>${esc(w.title)}</h1><p>${esc(w.description)}</p>
      <div class="chips"><span>${w.downloads} downloads</span><span>Added ${new Date(w.created).toLocaleDateString()}</span>${heart(w)}</div>
      <h3 style="margin-bottom:12px">Free download</h3>${w.res.slice().reverse().map(r => `<a class="dl" href="/api/wallpapers/${w.id}/download/${r.key}"><b>${r.label}</b><span>${r.w} × ${r.h} px · ${mb(r.size)}</span><i>Download</i></a>`).join('')}</div></section>
      ${rel.length ? `<section><div class="head"><h2>More in ${esc(w.category)}</h2></div>${grid(rel)}</section>` : ''}`;
  },
  about() { app.innerHTML = `<div class="page"><h1>About Wallora</h1><p>Wallora is a free wallpaper library. Every wallpaper can be downloaded in each resolution we have, from Full HD up to 8K, with the exact pixel size and file size shown before you download.</p><p>Browse by category, search by name, or sort by what other people are downloading and liking.</p></div>`; },
  contact() {
    app.innerHTML = `<div class="page"><h1>Contact us</h1><p>Questions, requests or removal notices? Send us a message.</p><form id="cf"><input name="name" placeholder="Your name" required><input name="email" type="email" placeholder="Your email" required><textarea name="message" placeholder="Your message" required></textarea><button class="btn pri">Send message</button><p id="cm"></p></form></div>`;
    document.getElementById('cf').onsubmit = async e => {
      e.preventDefault(); const r = await api('/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      document.getElementById('cm').textContent = r.ok ? 'Message sent. Thank you!' : r.error; if (r.ok) e.target.reset();
    };
  }
};
const notFound = () => app.innerHTML = '<p class="empty">That page does not exist. <a href="#/" style="color:var(--b)">Back to home</a></p>';

async function render() {
  const [path, query] = location.hash.slice(2).split('?'), [page, id] = path.split('/');
  document.title = 'Wallora Wallpapers'; scrollTo(0, 0); app.innerHTML = '<div class="loader"></div>';
  document.querySelectorAll('#links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === location.hash || (!location.hash && a.getAttribute('href') === '#/')));
  try { const r = routes[page || 'home']; r ? await r(page === 'browse' ? new URLSearchParams(query) : id) : notFound(); }
  catch (e) { app.innerHTML = '<p class="empty">Could not load wallpapers. Make sure the server is running.</p>'; }
}
addEventListener('hashchange', render); render();

document.addEventListener('click', async e => {
  const b = e.target.closest('.like'); if (!b) return;
  const id = b.dataset.id, l = liked(), on = !l.includes(id);
  localStorage.liked = JSON.stringify(on ? [...l, id] : l.filter(x => x !== id));
  const r = await api(`/wallpapers/${id}/like`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on }) });
  document.querySelectorAll(`.like[data-id="${id}"]`).forEach(x => { x.classList.toggle('on', on); x.querySelector('span').textContent = r.likes; });
});
