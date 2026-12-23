/* 站内交互脚本（原生 JS，无依赖）：
   1. /demos/ 工具搜索 + 分类筛选（含 #category 深链）
   2. /search/ 站内搜索（读取 /index.json，支持 ?q=）
   3. 文章页右侧「本文目录」滚动高亮
   全部渐进增强：没有 JS 时页面内容与链接都可用。 */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  /* ---------------------------------------------------------------- demos */
  function initDemos() {
    var page = document.querySelector('.tools-toolbar');
    if (!page) return;
    var input = document.getElementById('tools-q');
    var chips = Array.prototype.slice.call(document.querySelectorAll('.tools-chips .chip'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('#content .demo-card'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('#content .demo-section'));
    var status = document.getElementById('tools-status');
    var empty = document.getElementById('tools-empty');
    if (!cards.length) return;
    var items = cards.map(function (card) {
      return { el: card, cat: card.getAttribute('data-category') || '', text: (card.getAttribute('data-keywords') || '') + ' ' + card.textContent };
    });
    var activeCat = 'all';

    function apply() {
      var q = (input && input.value || '').trim().toLowerCase();
      var terms = q ? q.split(/\s+/) : [];
      var shown = 0;
      items.forEach(function (it) {
        var okCat = activeCat === 'all' || it.cat === activeCat;
        var okQ = terms.every(function (t) { return it.text.indexOf(t) !== -1; });
        var visible = okCat && okQ;
        it.el.hidden = !visible;
        if (visible) shown++;
      });
      sections.forEach(function (sec) {
        var any = sec.querySelector('.demo-card:not([hidden])');
        sec.hidden = !any;
      });
      if (empty) empty.hidden = shown !== 0;
      if (status) {
        if (activeCat === 'all' && !terms.length) {
          status.textContent = '';
        } else {
          var parts = [];
          if (activeCat !== 'all') {
            var activeChip = chips.filter(function (c) { return c.getAttribute('data-cat') === activeCat; })[0];
            if (activeChip) parts.push('分类：' + activeChip.textContent.trim());
          }
          if (terms.length && input) parts.push('关键词：' + input.value.trim());
          status.textContent = '已筛选 · ' + parts.join(' · ');
        }
      }
    }

    function setCat(cat, updateHash) {
      activeCat = cat || 'all';
      chips.forEach(function (chip) {
        var on = chip.getAttribute('data-cat') === activeCat;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (updateHash) {
        var hash = activeCat === 'all' ? '' : '#' + activeCat;
        if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + hash);
      }
      apply();
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () { setCat(chip.getAttribute('data-cat'), true); });
    });
    if (input) {
      input.addEventListener('input', apply);
      input.addEventListener('search', apply);
    }
    var initial = (location.hash || '').replace(/^#/, '');
    if (initial && chips.some(function (c) { return c.getAttribute('data-cat') === initial; })) {
      setCat(initial, false);
    } else {
      setCat('all', false);
    }
  }

  /* --------------------------------------------------------------- search */
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function highlight(text, terms) {
    var html = escapeHtml(text);
    terms.forEach(function (t) {
      if (!t) return;
      var re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      html = html.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
    });
    return html;
  }

  function initSearch() {
    var form = document.querySelector('.search-form');
    var results = document.getElementById('search-results');
    if (!form || !results) return;
    var input = document.getElementById('search-q');
    var hint = document.getElementById('search-hint');
    var indexData = null;

    function getQuery() {
      var m = location.search.match(/[?&]q=([^&]*)/);
      return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
    }

    function score(text, terms) {
      var s = 0;
      var low = text.toLowerCase();
      terms.forEach(function (t) {
        var i = low.indexOf(t);
        if (i === 0) s += 4;
        else if (i > 0) s += 2;
        else s -= 100;
      });
      return s;
    }

    function render(q) {
      q = q.trim();
      results.innerHTML = '';
      if (hint) hint.hidden = !!q;
      if (!q) return;
      if (!indexData) return;
      var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      var posts = indexData.posts.map(function (p) {
        var hay = [p.title, p.description, p.category, (p.tags || []).join(' '), p.text].join(' ');
        var titleScore = score(p.title, terms);
        return { p: p, s: score(hay, terms) + titleScore * 2 };
      }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 20);
      var demos = indexData.demos.map(function (d) {
        var hay = [d.title, d.description, (d.capabilities || []).join(' ')].join(' ');
        return { d: d, s: score(hay, terms) + score(d.title, terms) * 2 };
      }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 12);

      if (!posts.length && !demos.length) {
        results.innerHTML = '<p class="search-empty">没有找到与「' + escapeHtml(q) + '」相关的内容。换个关键词试试，比如「条码」「MRZ」「PDF 表单」。</p>';
        return;
      }
      if (demos.length) {
        var dh = '<h2 class="search-group-title">在线演示工具（' + demos.length + '）</h2>';
        demos.forEach(function (x) {
          dh += '<a class="search-result" href="' + escapeHtml(x.d.url) + '" target="_blank" rel="noopener">' +
            '<h3>' + highlight(x.d.title, terms) + '</h3>' +
            '<p>' + highlight(x.d.description, terms) + '</p></a>';
        });
        var dwrap = document.createElement('div');
        dwrap.innerHTML = dh;
        results.appendChild(dwrap);
      }
      if (posts.length) {
        var ph = '<h2 class="search-group-title">教程文章（' + posts.length + '）</h2>';
        posts.forEach(function (x) {
          var meta = [x.p.date, x.p.category].filter(Boolean).join(' · ');
          ph += '<a class="search-result" href="' + escapeHtml(x.p.url) + '">' +
            '<h3>' + highlight(x.p.title, terms) + '</h3>' +
            '<p class="search-result-meta">' + escapeHtml(meta) + '</p>' +
            '<p>' + highlight(x.p.description, terms) + '</p></a>';
        });
        var pwrap = document.createElement('div');
        pwrap.innerHTML = ph;
        results.appendChild(pwrap);
      }
      var info = document.createElement('p');
      info.className = 'search-hint';
      info.textContent = '共找到 ' + (posts.length + demos.length) + ' 条与「' + q + '」相关的结果。';
      results.appendChild(info);
    }

    function run(q) {
      if (indexData) { render(q); return; }
      if (!window.fetch) return;
      fetch('/index.json')
        .then(function (r) { return r.json(); })
        .then(function (data) { indexData = data; render(q); })
        .catch(function () {
          results.innerHTML = '<p class="search-empty">搜索索引加载失败，请刷新页面重试。</p>';
        });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = input.value.trim();
      var url = location.pathname + (q ? '?q=' + encodeURIComponent(q) : '');
      if (history.pushState) history.pushState(null, '', url);
      run(q);
    });
    input.addEventListener('input', function () {
      var q = input.value;
      if (input._timer) clearTimeout(input._timer);
      input._timer = setTimeout(function () {
        var url = location.pathname + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : '');
        if (history.replaceState) history.replaceState(null, '', url);
        run(q);
      }, 180);
    });
    var initial = getQuery();
    if (initial) { input.value = initial; }
    run(initial);
  }

  /* ----------------------------------------------------- TOC scrollspy */
  function initToc() {
    var toc = document.querySelector('.rail-toc');
    if (!toc) return;
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    if (!links.length) return;
    var headings = links.map(function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      return document.getElementById(id);
    }).filter(Boolean);
    if (!headings.length) return;

    function setActive(id) {
      links.forEach(function (a) {
        var on = decodeURIComponent(a.getAttribute('href').slice(1)) === id;
        a.classList.toggle('is-active', on);
      });
    }
    function onScroll() {
      var current = headings[0].id;
      var y = window.scrollY + 120;
      for (var i = 0; i < headings.length; i++) {
        if (headings[i].offsetTop <= y) current = headings[i].id;
        else break;
      }
      setActive(current);
    }
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () { onScroll(); ticking = false; });
    }, { passive: true });
    onScroll();
  }

  ready(function () {
    initDemos();
    initSearch();
    initToc();
  });
})();
