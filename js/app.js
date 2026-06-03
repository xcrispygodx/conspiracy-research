(function () {
  'use strict';

  const DOCS_BASE = '/docs';
  const IMAGES_BASE = '/images';

  // Lightweight markdown renderer (no external libs)
  function parseMarkdown(md) {
    let html = md
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

    html = html.replace(/!\[(.*?)\]\((.+?)\)/g, function (_, alt, src) {
      return '<img src="' + src + '" alt="' + alt + '" style="max-width:100%;margin:0.5rem 0;" />';
    });

    html = html.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');

    html = html.replace(/\n\n/g, '</p><p>');
    html = '<p>' + html + '</p>';

    html = html.replace(/<\/p><p><h([123])>/g, function (_, n) { return '</p><h' + n + '>'; });
    html = html.replace(/<\/(h[123])><p>/g, function (_, n) { return '</' + n + '><p>'; });

    html = html.replace(/<p><li>/g, '<ul><li>').replace(/<\/li><\/p>/g, '</li></ul>');
    html = html.replace(/<\/li><p>(?!<li>)/g, '</li></ul><p>');
    html = html.replace(/<p>(?!<li>|<ul>|<h)/g, '<p>').replace(/<\/li><\/ul><p>/g, '</ul><p>');

    html = html.replace(/<p>\s*<\/p>/g, '');
    html = html.replace(/(<li>.*?<\/li>)/gs, '');

    return html;
  }

  async function loadJSON(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error('Could not load ' + path);
    return res.json();
  }

  async function loadText(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error('Could not load ' + path);
    return res.text();
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('research-theme', theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }

  function renderDocList(docs) {
    const list = document.getElementById('doc-list');
    list.innerHTML = '';

    docs.forEach((doc, idx) => {
      const li = document.createElement('li');
      li.textContent = doc.title || ('Document ' + (idx + 1));
      li.dataset.id = doc.id || ('doc-' + idx);
      li.addEventListener('click', () => loadDocument(doc, li));
      list.appendChild(li);
    });
  }

  function highlightListItem(activeLi) {
    document.querySelectorAll('#doc-list li').forEach(li => li.classList.remove('active'));
    if (activeLi) activeLi.classList.add('active');
  }

  async function loadDocument(doc, activeLi) {
    highlightListItem(activeLi);

    try {
      const content = await loadText(DOCS_BASE + '/' + doc.file);
      const rendered = parseMarkdown(content);

      const mdContainer = document.getElementById('rendered-markdown');
      mdContainer.innerHTML = rendered;

      let proofs = [];
      if (doc.images) {
        proofs = Array.isArray(doc.images) ? doc.images : [doc.images];
      }

      const proofContainer = document.getElementById('image-proofing');
      proofContainer.innerHTML = '';

      proofs.forEach(img => {
        const item = document.createElement('div');
        item.className = 'proof-item';
        item.innerHTML =
          '<img src="' + IMAGES_BASE + '/' + img.file + '" alt="' + (img.caption || '') + '" />' +
          '<div class="proof-caption">' + (img.caption || '') + '</div>';
        proofContainer.appendChild(item);
      });
    } catch (err) {
      document.getElementById('rendered-markdown').textContent = 'Error loading document: ' + err.message;
      document.getElementById('image-proofing').innerHTML = '';
    }
  }

  function filterDocs(query) {
    query = query.toLowerCase().trim();
    document.querySelectorAll('#doc-list li').forEach(li => {
      const text = li.textContent.toLowerCase();
      li.style.display = text.includes(query) ? '' : 'none';
    });
  }

  async function init() {
    const saved = localStorage.getItem('research-theme');
    setTheme(saved === 'dark' ? 'dark' : 'light');

    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    document.getElementById('search-box').addEventListener('input', (e) => {
      filterDocs(e.target.value);
    });

    let docs = [];
    try {
      docs = await loadJSON(DOCS_BASE + '/index.json');
    } catch (err) {
      docs = [
        { id: 'welcome', title: 'Welcome', file: 'welcome.md', images: [] }
      ];
      await loadText(DOCS_BASE + '/welcome.md').catch(() => {});
    }

    renderDocList(docs);

    const firstLi = document.querySelector('#doc-list li');
    if (firstLi && docs[0]) {
      loadDocument(docs[0], firstLi);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
