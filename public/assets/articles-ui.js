/* VCRT Articles: builds the menu dropdown, the home block and the Articles page from assets/articles.js.
   Nothing here needs editing when you add an article. */
(function () {
  var list = (window.VCRT_ARTICLES || []).filter(function (a) { return a && a.title && a.url; });
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fmt(d) {
    if (!d) return '';
    var t = new Date(d + 'T00:00:00'); if (isNaN(t)) return '';
    return t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function ext(a) { a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function source(a) { return a.source || 'LinkedIn'; }

  /* 1. Menu: turn <a data-articles-menu> into a dropdown (the plain link still works without JavaScript). */
  document.querySelectorAll('a[data-articles-menu]').forEach(function (link) {
    if (!list.length) return;
    var item = el('div', 'nav-item');
    link.removeAttribute('data-articles-menu');
    link.setAttribute('aria-haspopup', 'true');
    link.parentNode.insertBefore(item, link);
    item.appendChild(link);
    var ul = el('ul', 'nav-sub');
    list.slice(0, 6).forEach(function (a) {
      var li = el('li'), x = ext(el('a'));
      x.href = a.url; x.appendChild(document.createTextNode(a.title));
      x.appendChild(el('small', null, source(a) + (a.tag ? ' \u00b7 ' + a.tag : '') + ' \u2197'));
      li.appendChild(x); ul.appendChild(li);
    });
    var all = el('li', 'nav-sub-all'), ax = el('a', null, 'All articles \u2192'); ax.href = '/articles/'; all.appendChild(ax); ul.appendChild(all);
    item.appendChild(ul);
  });

  /* 2. Cards */
  function card(a) {
    var c = ext(el('a', 'art-card')); c.href = a.url;
    var meta = el('div', 'art-meta'); meta.appendChild(el('span', 'art-source', source(a)));
    if (a.tag) meta.appendChild(el('span', 'art-tag', a.tag));
    if (fmt(a.date)) meta.appendChild(el('span', 'art-date', fmt(a.date)));
    c.appendChild(meta); c.appendChild(el('h3', null, a.title));
    if (a.summary) c.appendChild(el('p', null, a.summary));
    c.appendChild(el('span', 'art-read', 'Read the article \u2197'));
    return c;
  }
  function fill(box, items) {
    box.textContent = '';
    if (!items.length) { box.appendChild(el('p', 'art-empty', 'No articles in this topic yet.')); return; }
    items.forEach(function (a) { box.appendChild(card(a)); });
  }

  /* 3. Home page: latest few */
  document.querySelectorAll('[data-articles-latest]').forEach(function (box) {
    fill(box, list.slice(0, parseInt(box.getAttribute('data-limit') || '3', 10)));
  });

  /* 4. Articles page: all, with topic filter once there are two or more topics */
  document.querySelectorAll('[data-articles-all]').forEach(function (box) {
    fill(box, list);
    var tags = []; list.forEach(function (a) { if (a.tag && tags.indexOf(a.tag) < 0) tags.push(a.tag); });
    var bar = document.querySelector('[data-articles-filters]');
    var count = document.querySelector('[data-articles-count]');
    if (count) count.textContent = list.length + (list.length === 1 ? ' article' : ' articles');
    if (!bar || tags.length < 2) return;
    ['All'].concat(tags).forEach(function (t, i) {
      var b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', function () {
        bar.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        fill(box, t === 'All' ? list : list.filter(function (a) { return a.tag === t; }));
      });
      bar.appendChild(b);
    });
  });
})();
