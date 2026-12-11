(function () {
  'use strict';

  var source = document.getElementById('content-source');
  var toc = document.getElementById('toc');
  var tocBody = document.createElement('div');
  tocBody.className = 'toc-body';
  toc.appendChild(tocBody);

  var items = [];
  var grades = Array.prototype.slice.call(source.querySelectorAll('.grade'));

  // 学年・単元・各項目から、左側のナビゲーションを生成する。
  grades.forEach(function (grade) {
    var gradeGroup = document.createElement('section');
    gradeGroup.className = 'toc-grade';
    var gradeTitle = document.createElement('h3');
    gradeTitle.className = 'toc-grade-title';
    gradeTitle.textContent = grade.querySelector('h2').textContent;
    gradeGroup.appendChild(gradeTitle);

    grade.querySelectorAll('.unit').forEach(function (unit) {
      var unitGroup = document.createElement('section');
      unitGroup.className = 'toc-unit';
      var unitButton = document.createElement('button');
      unitButton.type = 'button';
      unitButton.className = 'toc-unit-toggle';
      unitButton.setAttribute('aria-expanded', 'true');
      unitButton.innerHTML = '<span></span><span class="unit-chevron" aria-hidden="true">⌄</span>';
      unitButton.querySelector('span').textContent = unit.querySelector('h3').textContent;

      var list = document.createElement('ol');
      unit.querySelectorAll('.item').forEach(function (el, itemIndex) {
        var id = 'lesson-' + grade.id + '-' + unit.id + '-' + (itemIndex + 1);
        el.id = id;
        var entry = {
          id: id,
          el: el,
          grade: grade,
          unit: unit,
          gradeTitle: grade.querySelector('h2').textContent,
          unitTitle: unit.querySelector('h3').textContent,
          title: el.querySelector('h4') ? el.querySelector('h4').textContent.trim() : '項目',
          text: ''
        };
        entry.text = normalize(entry.gradeTitle + ' ' + entry.unitTitle + ' ' + entry.title + ' ' + el.textContent);
        items.push(entry);

        var li = document.createElement('li');
        li.className = 'toc-item';
        li.dataset.itemId = id;
        var link = document.createElement('a');
        link.href = '#' + id;
        link.setAttribute('data-item-id', id);
        var label = document.createElement('span');
        label.className = 'toc-item-label';
        label.textContent = entry.title;
        var status = document.createElement('span');
        status.className = 'toc-item-status';
        status.setAttribute('aria-hidden', 'true');
        link.appendChild(label);
        link.appendChild(status);
        li.appendChild(link);
        list.appendChild(li);
        entry.link = link;
        entry.li = li;
      });

      unitButton.addEventListener('click', function () {
        var expanded = unitButton.getAttribute('aria-expanded') === 'true';
        unitButton.setAttribute('aria-expanded', String(!expanded));
        list.hidden = expanded;
      });
      unitGroup.appendChild(unitButton);
      unitGroup.appendChild(list);
      gradeGroup.appendChild(unitGroup);
    });
    tocBody.appendChild(gradeGroup);
  });

  function normalize(value) {
    return String(value).normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x60);
    });
  }

  var lessonView = document.getElementById('lesson-view');
  var lessonBody = document.createElement('div');
  lessonBody.id = 'lesson-body';
  var breadcrumb = document.createElement('div');
  breadcrumb.className = 'lesson-breadcrumb';
  var lessonActions = document.createElement('div');
  lessonActions.className = 'lesson-actions';
  lessonActions.innerHTML = '<button type="button" id="mark-understood" aria-pressed="false">理解した</button><button type="button" id="mark-review" aria-pressed="false">復習に追加</button>';
  lessonView.innerHTML = '';
  lessonView.appendChild(breadcrumb);
  lessonView.appendChild(lessonBody);
  lessonView.appendChild(lessonActions);

  // 選択項目で開いた解答状態を元データにも保存し、項目を移動して戻っても維持する。
  lessonBody.addEventListener('toggle', function (event) {
    var details = event.target;
    if (!details || details.tagName !== 'DETAILS' || currentIndex < 0) return;
    var sourceDetails = items[currentIndex].el.querySelectorAll('.ex details');
    var visibleDetails = lessonBody.querySelectorAll('.ex details');
    var detailIndex = Array.prototype.indexOf.call(visibleDetails, details);
    if (detailIndex >= 0 && sourceDetails[detailIndex]) sourceDetails[detailIndex].open = details.open;
  }, true);

  var currentIndex = -1;
  var visibleItems = items.slice();
  var qEl = document.getElementById('q');
  var countEl = document.getElementById('q-count');
  var positionEl = document.getElementById('lesson-position');
  var prevButton = document.getElementById('prev-item');
  var nextButton = document.getElementById('next-item');
  var completed = readSet('math-learning-completed-v1');
  var review = readSet('math-learning-review-v1');

  function readSet(key) {
    try {
      var parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }
  function writeSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* storage unavailable */ }
  }
  function has(list, id) { return list.indexOf(id) !== -1; }
  function toggleSet(list, id) {
    var index = list.indexOf(id);
    if (index === -1) list.push(id);
    else list.splice(index, 1);
  }

  function updateProgress() {
    var count = completed.length;
    var percent = items.length ? Math.round(count / items.length * 100) : 0;
    document.getElementById('progress-count').textContent = count + ' / ' + items.length;
    document.getElementById('progress-bar').style.width = percent + '%';
    document.getElementById('progress-percent').textContent = percent + '%';
    document.getElementById('review-count').textContent = '復習リスト ' + review.length + '件';
    items.forEach(function (item) {
      var status = item.link.querySelector('.toc-item-status');
      status.textContent = has(completed, item.id) ? '✓' : (has(review, item.id) ? '↻' : '');
      item.li.classList.toggle('is-completed', has(completed, item.id));
      item.li.classList.toggle('is-review', has(review, item.id));
    });
  }

  function updateLessonActions() {
    var item = items[currentIndex];
    var understood = document.getElementById('mark-understood');
    var reviewButton = document.getElementById('mark-review');
    if (!item) {
      understood.disabled = true;
      reviewButton.disabled = true;
      return;
    }
    var done = has(completed, item.id);
    var needsReview = has(review, item.id);
    understood.disabled = false;
    reviewButton.disabled = false;
    understood.setAttribute('aria-pressed', String(done));
    reviewButton.setAttribute('aria-pressed', String(needsReview));
    understood.classList.toggle('is-active', done);
    reviewButton.classList.toggle('is-active', needsReview);
    understood.textContent = done ? '理解済み ✓' : '理解した';
    reviewButton.textContent = needsReview ? '復習リストから外す' : '復習に追加';
  }

  function render(index, updateHash) {
    if (index < 0 || index >= items.length) return;
    currentIndex = index;
    var item = items[index];
    breadcrumb.textContent = item.gradeTitle + '　/　' + item.unitTitle;
    lessonBody.innerHTML = '';
    var card = item.el.cloneNode(true);
    card.removeAttribute('id');
    card.hidden = false;
    card.querySelectorAll('[id]').forEach(function (node) { node.removeAttribute('id'); });
    lessonBody.appendChild(card);

    items.forEach(function (entry) {
      entry.link.classList.toggle('is-active', entry.id === item.id);
      if (entry.id === item.id) entry.link.setAttribute('aria-current', 'page');
      else entry.link.removeAttribute('aria-current');
    });
    var visiblePosition = visibleItems.indexOf(item);
    positionEl.textContent = (visiblePosition + 1) + ' / ' + visibleItems.length;
    prevButton.disabled = visiblePosition <= 0;
    nextButton.disabled = visiblePosition < 0 || visiblePosition >= visibleItems.length - 1;
    updateLessonActions();
    if (updateHash !== false) {
      try { history.replaceState(null, '', '#' + item.id); } catch (error) { /* ignore */ }
    }
  }

  function showNoResults() {
    currentIndex = -1;
    lessonBody.innerHTML = '<div class="lesson-empty"><strong>該当する項目がありません</strong><p>検索語を短くするか、別のキーワードを入力してください。</p></div>';
    breadcrumb.textContent = '検索結果';
    positionEl.textContent = '0 / 0';
    prevButton.disabled = true;
    nextButton.disabled = true;
    updateLessonActions();
  }

  function filter() {
    var words = normalize(qEl.value).split(/\s+/).filter(Boolean);
    visibleItems = items.filter(function (item) {
      return words.every(function (word) { return item.text.indexOf(word) !== -1; });
    });
    items.forEach(function (item) { item.li.hidden = visibleItems.indexOf(item) === -1; });
    tocBody.querySelectorAll('.toc-unit').forEach(function (group) {
      var hasMatch = !!group.querySelector('.toc-item:not([hidden])');
      group.hidden = !hasMatch;
      if (words.length) {
        var list = group.querySelector('ol');
        var toggle = group.querySelector('.toc-unit-toggle');
        list.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
      }
    });
    tocBody.querySelectorAll('.toc-grade').forEach(function (group) {
      group.hidden = !group.querySelector('.toc-unit:not([hidden])');
    });
    countEl.hidden = words.length === 0;
    countEl.textContent = visibleItems.length ? visibleItems.length + '項目が見つかりました。' : '見つかりませんでした。';
    if (!visibleItems.length) {
      showNoResults();
      return;
    }
    if (visibleItems.indexOf(items[currentIndex]) === -1) render(items.indexOf(visibleItems[0]));
    else {
      var pos = visibleItems.indexOf(items[currentIndex]);
      positionEl.textContent = (pos + 1) + ' / ' + visibleItems.length;
      prevButton.disabled = pos <= 0;
      nextButton.disabled = pos >= visibleItems.length - 1;
    }
  }

  toc.addEventListener('click', function (event) {
    var link = event.target.closest('a[data-item-id]');
    if (!link) return;
    event.preventDefault();
    var index = items.findIndex(function (item) { return item.id === link.dataset.itemId; });
    if (index !== -1) render(index);
  });
  qEl.addEventListener('input', filter);
  prevButton.addEventListener('click', function () {
    var pos = visibleItems.indexOf(items[currentIndex]);
    if (pos > 0) render(items.indexOf(visibleItems[pos - 1]));
  });
  nextButton.addEventListener('click', function () {
    var pos = visibleItems.indexOf(items[currentIndex]);
    if (pos >= 0 && pos < visibleItems.length - 1) render(items.indexOf(visibleItems[pos + 1]));
  });

  document.getElementById('mark-understood').addEventListener('click', function () {
    if (currentIndex < 0) return;
    toggleSet(completed, items[currentIndex].id);
    writeSet('math-learning-completed-v1', completed);
    updateProgress();
    updateLessonActions();
  });
  document.getElementById('mark-review').addEventListener('click', function () {
    if (currentIndex < 0) return;
    toggleSet(review, items[currentIndex].id);
    writeSet('math-learning-review-v1', review);
    updateProgress();
    updateLessonActions();
  });

  document.getElementById('toggle-toc').addEventListener('click', function () {
    var button = this;
    var expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    tocBody.hidden = expanded;
    button.textContent = expanded ? '目次を表示' : '目次を閉じる';
    toc.classList.toggle('is-collapsed', expanded);
  });

  var main = document.querySelector('main.page-layout');
  var sidebarButton = document.getElementById('toggle-sidebar');
  sidebarButton.addEventListener('click', function () {
    var collapsed = main.classList.toggle('sidebar-collapsed');
    sidebarButton.setAttribute('aria-expanded', String(!collapsed));
    sidebarButton.textContent = collapsed ? '一覧を表示' : '一覧を隠す';
  });

  // 学年ボタンは、その学年の最初の項目を開く。
  document.querySelectorAll('.grade-nav a').forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var gradeId = link.getAttribute('href').slice(1);
      var index = items.findIndex(function (item) { return item.grade.id === gradeId; });
      if (index !== -1) {
        if (main.classList.contains('sidebar-collapsed')) {
          main.classList.remove('sidebar-collapsed');
          sidebarButton.setAttribute('aria-expanded', 'true');
          sidebarButton.textContent = '一覧を隠す';
        }
        qEl.value = '';
        filter();
        render(index);
      }
    });
  });

  function setAll(open) {
    source.querySelectorAll('.ex details').forEach(function (details) { details.open = open; });
    lessonBody.querySelectorAll('.ex details').forEach(function (details) { details.open = open; });
  }
  document.getElementById('open-all').addEventListener('click', function () { setAll(true); });
  document.getElementById('close-all').addEventListener('click', function () { setAll(false); });

  // ダークモード。初回はOS設定に合わせ、その後は本人の選択を保持する。
  var themeButton = document.getElementById('theme-toggle');
  var savedTheme = null;
  try { savedTheme = localStorage.getItem('math-learning-theme-v1'); } catch (error) { /* ignore */ }
  var darkPreferred = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var theme = savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : (darkPreferred ? 'dark' : 'light');
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', theme);
    themeButton.textContent = theme === 'dark' ? '明るい表示にする' : '暗い表示にする';
    themeButton.setAttribute('aria-label', themeButton.textContent);
  }
  themeButton.addEventListener('click', function () {
    theme = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('math-learning-theme-v1', theme); } catch (error) { /* ignore */ }
    applyTheme();
  });
  applyTheme();

  // 数式は元データ側で一度だけ描画し、選択時の複製にも描画済みの数式を使う。
  if (window.renderMathInElement) {
    renderMathInElement(source, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }

  updateProgress();
  var hash = decodeURIComponent((location.hash || '').slice(1));
  var initialIndex = items.findIndex(function (item) { return item.id === hash; });
  if (initialIndex === -1 && hash) {
    initialIndex = items.findIndex(function (item) { return item.unit.id === hash; });
  }
  if (initialIndex === -1) initialIndex = 0;
  render(initialIndex, false);
})();