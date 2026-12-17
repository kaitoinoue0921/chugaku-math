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
          title: el.querySelector('h4') ? el.querySelector('h4').textContent.trim().replace(/^\d+\s*/, '') : '項目',
          no: el.querySelector('h4 .no') ? el.querySelector('h4 .no').textContent.trim() : String(itemIndex + 1),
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
        var noEl = document.createElement('span');
        noEl.className = 'toc-item-no';
        noEl.textContent = entry.no;
        label.appendChild(noEl);
        label.appendChild(document.createTextNode(entry.title));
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
  var wrongExamples = readSet('math-learning-wrong-examples-v1');
  var wrongReviewButton = document.getElementById('wrong-review-toggle');
  var reviewMode = false;
  // 辞書モード（既定）は解説だけ。学習モードは進捗・復習・答え入力判定つき。
  var studyMode = false;
  try { studyMode = localStorage.getItem('math-learning-mode-v1') === 'study'; } catch (error) { /* ignore */ }
  var modeButton = document.getElementById('mode-toggle');
  function applyMode() {
    document.documentElement.setAttribute('data-mode', studyMode ? 'study' : 'dict');
    modeButton.textContent = studyMode ? '辞書モードにする' : '学習モードにする';
    modeButton.setAttribute('aria-pressed', String(studyMode));
  }
  var lastNormalIndex = 0;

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

  function questionKey(item, exampleIndex) {
    return item.id + '::example-' + (exampleIndex + 1);
  }

  function updateWrongReviewButton() {
    if (!wrongReviewButton) return;
    wrongReviewButton.textContent = reviewMode
      ? '学習に戻る'
      : '間違えた問題を復習（' + wrongExamples.length + '）';
    wrongReviewButton.setAttribute('aria-pressed', String(reviewMode));
    wrongReviewButton.classList.toggle('is-active', reviewMode);
  }

  function updateQuestionFeedback(ex, key) {
    var isWrong = has(wrongExamples, key);
    var status = ex.querySelector('.question-feedback-status');
    var addButton = ex.querySelector('.question-mark-wrong');
    var solvedButton = ex.querySelector('.question-mark-solved');
    if (!status || !addButton || !solvedButton) return;
    status.textContent = isWrong ? '復習対象に登録済み' : '';
    addButton.disabled = isWrong;
    addButton.textContent = isWrong ? '復習対象 ✓' : '間違えた';
    solvedButton.hidden = !isWrong;
  }


  function normAnswer(value) {
    var t = String(value)
      .replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[−–—ー‐‑]/g, '-')
      .replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/[×x・⋅]/gi, '*')
      .replace(/\s+/g, '');
    t = t.replace(/^\+/, '').replace(/^-0$/, '0');
    if (t.indexOf('*') !== -1) t = t.split('*').sort().join('*');
    return t;
  }

  function checkAnswer(input, expected) {
    var want = expected.split('|').map(normAnswer);
    var got = String(input).replace(/[，、]/g, ',').replace(/と/g, ',').split(',').filter(function (x) { return x.trim() !== ''; }).map(normAnswer);
    if (got.length !== want.length) return false;
    return want.every(function (w, i) { return w === got[i]; });
  }

  function attachAnswerCheck(ex, item, exampleIndex, key) {
    var expected = ex.dataset.answer;
    if (!expected || ex.querySelector('.answer-check')) return;
    var parts = expected.split('|').length;
    var form = document.createElement('form');
    form.className = 'answer-check';
    form.setAttribute('autocomplete', 'off');
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'answer-check-input';
    input.setAttribute('aria-label', '答えを入力');
    input.setAttribute('inputmode', 'text');
    input.placeholder = parts > 1 ? '答えを' + parts + 'つ、「,」で区切って入力' : '答えを入力（分数は 1/2、累乗は 2^2）';
    var button = document.createElement('button');
    button.type = 'submit';
    button.className = 'answer-check-submit';
    button.textContent = '答え合わせ';
    var result = document.createElement('p');
    result.className = 'answer-check-result';
    result.setAttribute('role', 'status');
    form.appendChild(input);
    form.appendChild(button);
    var q = ex.querySelector('.q');
    if (q && q.nextSibling) ex.insertBefore(form, q.nextSibling); else ex.appendChild(form);
    ex.insertBefore(result, form.nextSibling);
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!input.value.trim()) return;
      if (checkAnswer(input.value, expected)) {
        result.textContent = '正解！';
        result.className = 'answer-check-result is-correct';
        var at = wrongExamples.indexOf(key);
        if (at !== -1) {
          wrongExamples.splice(at, 1);
          writeSet('math-learning-wrong-examples-v1', wrongExamples);
          result.textContent = '正解！ 復習対象から外しました。';
        }
        updateQuestionFeedback(ex, key);
        updateProgress();
      } else {
        result.textContent = 'おしい。もう一度考えるか、「解説を段階表示」で確認しましょう。（復習対象に登録しました）';
        result.className = 'answer-check-result is-wrong';
        if (!has(wrongExamples, key)) {
          wrongExamples.push(key);
          writeSet('math-learning-wrong-examples-v1', wrongExamples);
        }
        updateQuestionFeedback(ex, key);
        updateProgress();
      }
    });
  }

  function attachQuestionActions(ex, item, exampleIndex) {
    if (ex.dataset.questionFeedback === 'true') return;
    ex.dataset.questionFeedback = 'true';
    var key = questionKey(item, exampleIndex);
    var row = document.createElement('div');
    row.className = 'question-feedback';
    var status = document.createElement('span');
    status.className = 'question-feedback-status';
    var addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'question-mark-wrong';
    addButton.textContent = '間違えた';
    addButton.addEventListener('click', function () {
      if (!has(wrongExamples, key)) wrongExamples.push(key);
      writeSet('math-learning-wrong-examples-v1', wrongExamples);
      updateQuestionFeedback(ex, key);
      updateProgress();
    });
    var solvedButton = document.createElement('button');
    solvedButton.type = 'button';
    solvedButton.className = 'question-mark-solved';
    solvedButton.textContent = '解けたので解除';
    solvedButton.addEventListener('click', function () {
      var index = wrongExamples.indexOf(key);
      if (index !== -1) wrongExamples.splice(index, 1);
      writeSet('math-learning-wrong-examples-v1', wrongExamples);
      if (reviewMode) {
        renderWrongReviewPanel();
      } else {
        updateQuestionFeedback(ex, key);
        updateProgress();
      }
    });
    row.appendChild(status);
    row.appendChild(addButton);
    row.appendChild(solvedButton);
    ex.appendChild(row);
    updateQuestionFeedback(ex, key);
    attachAnswerCheck(ex, item, exampleIndex, key);
  }

  var validQuestionKeys = [];
  items.forEach(function (item) {
    item.el.querySelectorAll('.ex').forEach(function (example, exampleIndex) {
      validQuestionKeys.push(questionKey(item, exampleIndex));
    });
  });
  var cleanedWrongExamples = wrongExamples.filter(function (key, index) {
    return validQuestionKeys.indexOf(key) !== -1 && wrongExamples.indexOf(key) === index;
  });
  if (cleanedWrongExamples.length !== wrongExamples.length) {
    wrongExamples = cleanedWrongExamples;
    writeSet('math-learning-wrong-examples-v1', wrongExamples);
  }

  function updateProgress() {
    var count = completed.length;
    var percent = items.length ? Math.round(count / items.length * 100) : 0;
    document.getElementById('progress-count').textContent = count + ' / ' + items.length;
    document.getElementById('progress-bar').style.width = percent + '%';
    document.getElementById('progress-percent').textContent = percent + '%';
    document.getElementById('review-count').textContent = '単元復習 ' + review.length + '件 / 間違い ' + wrongExamples.length + '問';
    updateWrongReviewButton();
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


  var SVG_NS = 'http://www.w3.org/2000/svg';

  function svgNode(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  function svgLabel(svg, x, y, value, anchor, size) {
    var node = svgNode('text', {
      x: x, y: y, 'text-anchor': anchor || 'middle',
      'font-size': size || 13, fill: 'currentColor'
    }, svg);
    node.textContent = value;
    return node;
  }

  function visualShell(title, description) {
    var panel = document.createElement('section');
    panel.className = 'visual-panel';
    var header = document.createElement('div');
    header.className = 'visual-panel-header';
    var heading = document.createElement('strong');
    heading.textContent = title;
    var hint = document.createElement('span');
    hint.textContent = '図で確認';
    header.appendChild(heading);
    header.appendChild(hint);
    var copy = document.createElement('p');
    copy.className = 'visual-description';
    copy.textContent = description;
    panel.appendChild(header);
    panel.appendChild(copy);
    return panel;
  }

  function createGraphPanel(type) {
    var config = {
      proportion: { title: '比例 y = ax', description: '比例定数 a を動かすと、直線の傾きが変化します。グラフは必ず原点を通ります。' },
      inverse: { title: '反比例 y = a / x', description: '比例定数 a の符号でグラフの位置が変わります。x = 0 では定義されません。' },
      linear: { title: '一次関数 y = ax + b', description: 'a は傾き、b は y 切片です。2つの値を変えて直線の動きを確認できます。' },
      quadratic: { title: '二次関数 y = ax²', description: 'a の符号で開く向き、絶対値で開き方が変わります。' }
    }[type];
    var panel = visualShell(config.title, config.description);
    panel.classList.add('graph-visual');

    var controls = document.createElement('div');
    controls.className = 'graph-controls';
    var svg = svgNode('svg', {
      viewBox: '0 0 520 330', role: 'img',
      'aria-label': config.title + 'のグラフ。スライダーで係数を変更できます。'
    });
    svg.classList.add('visual-svg');
    var formula = document.createElement('div');
    formula.className = 'graph-formula';
    formula.setAttribute('aria-live', 'polite');
    panel.appendChild(controls);
    panel.appendChild(svg);
    panel.appendChild(formula);

    var a = type === 'inverse' ? 2 : (type === 'quadratic' ? 1 : 2);
    var b = 1;
    var sign = 1;

    function addSlider(labelText, min, max, step, value, callback) {
      var label = document.createElement('label');
      label.className = 'graph-control';
      var name = document.createElement('span');
      name.textContent = labelText;
      var output = document.createElement('output');
      output.textContent = String(value);
      var input = document.createElement('input');
      input.type = 'range';
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = value;
      input.setAttribute('aria-label', labelText);
      input.addEventListener('input', function () {
        var next = Number(input.value);
        output.textContent = String(next);
        callback(next);
        draw();
      });
      label.appendChild(name);
      label.appendChild(input);
      label.appendChild(output);
      controls.appendChild(label);
      return input;
    }

    if (type === 'inverse') {
      var signButton = document.createElement('button');
      signButton.type = 'button';
      signButton.className = 'graph-sign-toggle';
      signButton.textContent = 'a は正';
      signButton.setAttribute('aria-pressed', 'false');
      signButton.addEventListener('click', function () {
        sign *= -1;
        signButton.textContent = sign > 0 ? 'a は正' : 'a は負';
        signButton.setAttribute('aria-pressed', String(sign < 0));
        draw();
      });
      controls.appendChild(signButton);
      addSlider('比例定数 |a|', 1, 6, 1, 2, function (value) { a = value; });
    } else if (type === 'linear') {
      addSlider('傾き a', -3, 3, 0.5, 2, function (value) { a = value; });
      addSlider('切片 b', -4, 4, 0.5, 1, function (value) { b = value; });
    } else if (type === 'quadratic') {
      addSlider('係数 a', -2, 2, 0.5, 1, function (value) { a = value; });
    } else {
      addSlider('比例定数 a', -3, 3, 0.5, 2, function (value) { a = value; });
    }

    function draw() {
      svg.innerHTML = '';
      var xMin = -5, xMax = 5;
      var yMin = type === 'quadratic' ? -8 : -6;
      var yMax = type === 'quadratic' ? 8 : 6;
      var left = 48, right = 500, top = 20, bottom = 285;
      var width = right - left, height = bottom - top;
      function px(x) { return left + (x - xMin) / (xMax - xMin) * width; }
      function py(y) { return top + (yMax - y) / (yMax - yMin) * height; }

      for (var gx = xMin; gx <= xMax; gx += 1) {
        svgNode('line', {
          x1: px(gx), y1: top, x2: px(gx), y2: bottom,
          stroke: 'var(--line)', 'stroke-width': 1
        }, svg);
        if (gx !== 0) svgLabel(svg, px(gx), py(0) + 18, String(gx), 'middle', 10);
      }
      var yStep = type === 'quadratic' ? 2 : 1;
      for (var gy = yMin; gy <= yMax; gy += yStep) {
        svgNode('line', {
          x1: left, y1: py(gy), x2: right, y2: py(gy),
          stroke: 'var(--line)', 'stroke-width': 1
        }, svg);
        if (gy !== 0) svgLabel(svg, left - 10, py(gy) + 4, String(gy), 'end', 10);
      }
      svgNode('line', { x1: left, y1: py(0), x2: right, y2: py(0), stroke: 'var(--muted)', 'stroke-width': 1.8 }, svg);
      svgNode('line', { x1: px(0), y1: top, x2: px(0), y2: bottom, stroke: 'var(--muted)', 'stroke-width': 1.8 }, svg);
      svgLabel(svg, right - 4, py(0) - 9, 'x', 'end', 12);
      svgLabel(svg, px(0) + 12, top + 10, 'y', 'start', 12);
      svgLabel(svg, px(0) - 10, py(0) + 17, 'O', 'end', 11);

      var d = '';
      var drawing = false;
      for (var i = 0; i <= 500; i++) {
        var x = xMin + (xMax - xMin) * i / 500;
        var y;
        if (type === 'proportion') y = a * x;
        else if (type === 'inverse') y = (sign * a) / x;
        else if (type === 'linear') y = a * x + b;
        else y = a * x * x;
        if (!Number.isFinite(y) || y < yMin || y > yMax || (type === 'inverse' && Math.abs(x) < 0.08)) {
          drawing = false;
          continue;
        }
        d += (drawing ? 'L' : 'M') + px(x).toFixed(2) + ' ' + py(y).toFixed(2) + ' ';
        drawing = true;
      }
      svgNode('path', {
        d: d.trim(), fill: 'none', stroke: 'var(--accent)',
        'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }, svg);

      if (type === 'proportion') formula.textContent = '現在の式： y = ' + a + 'x';
      else if (type === 'inverse') formula.textContent = '現在の式： y = ' + (sign * a) + ' / x';
      else if (type === 'linear') formula.textContent = '現在の式： y = ' + a + 'x ' + (b < 0 ? '− ' + Math.abs(b) : '+ ' + b);
      else formula.textContent = '現在の式： y = ' + a + 'x²';
    }
    draw();
    return panel;
  }

  function createStaticVisual(type) {
    var descriptions = {
      similar: ['相似な三角形', '対応する角が等しく、対応する辺の比が一定になります。平行線を引くと小さな三角形と大きな三角形が相似になります。'],
      probability: ['確率の樹形図', '各段階の分かれ方を枝で表し、最後に条件に合う結果を数えます。']
    };
    var info = descriptions[type];
    var panel = visualShell(info[0], info[1]);
    var svg = svgNode('svg', {
      viewBox: '0 0 500 260', role: 'img', 'aria-label': info[0] + 'の模式図'
    });
    svg.classList.add('visual-svg');
    panel.appendChild(svg);

    function line(x1, y1, x2, y2, dashed) {
      svgNode('line', {
        x1: x1, y1: y1, x2: x2, y2: y2,
        stroke: 'var(--accent)', 'stroke-width': 2.5,
        'stroke-dasharray': dashed ? '6 5' : 'none'
      }, svg);
    }
    if (type === 'similar') {
      line(60, 220, 440, 220);
      line(60, 220, 190, 25);
      line(190, 25, 440, 220);
      line(155, 220, 92.5, 171.25, true);
      line(92.5, 171.25, 190, 25, true);
      svgLabel(svg, 48, 237, 'A', 'middle', 14);
      svgLabel(svg, 450, 237, 'B', 'middle', 14);
      svgLabel(svg, 190, 18, 'C', 'middle', 14);
      svgLabel(svg, 154, 239, 'D', 'middle', 13);
      svgLabel(svg, 82, 171, 'E', 'middle', 13);
      svgLabel(svg, 282, 204, '大きな三角形', 'middle', 12);
      svgLabel(svg, 124, 120, '小さな三角形', 'middle', 12);
    } else {
      var points = [
        [62, 128], [205, 65], [205, 195],
        [365, 30], [365, 98], [365, 162], [365, 230]
      ];
      line(points[0][0], points[0][1], points[1][0], points[1][1]);
      line(points[0][0], points[0][1], points[2][0], points[2][1]);
      line(points[1][0], points[1][1], points[3][0], points[3][1]);
      line(points[1][0], points[1][1], points[4][0], points[4][1]);
      line(points[2][0], points[2][1], points[5][0], points[5][1]);
      line(points[2][0], points[2][1], points[6][0], points[6][1]);
      points.forEach(function (point) {
        svgNode('circle', { cx: point[0], cy: point[1], r: 4, fill: 'var(--accent)' }, svg);
      });
      svgLabel(svg, 60, 151, '開始', 'middle', 12);
      svgLabel(svg, 205, 45, '表 1/2', 'middle', 12);
      svgLabel(svg, 205, 218, '裏 1/2', 'middle', 12);
      svgLabel(svg, 380, 31, '表・表', 'start', 12);
      svgLabel(svg, 380, 101, '表・裏', 'start', 12);
      svgLabel(svg, 380, 165, '裏・表', 'start', 12);
      svgLabel(svg, 380, 233, '裏・裏', 'start', 12);
    }
    return panel;
  }


  function createConstructionPanel() {
    var panel = visualShell('コンパスと定規で行う基本の作図', '作図の種類を切り替え、距離や角度を動かして、補助線と交点の関係を確認できます。');
    panel.classList.add('construction-visual');

    var tabs = document.createElement('div');
    tabs.className = 'construction-tabs';
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '作図の種類');
    var controls = document.createElement('div');
    controls.className = 'construction-controls';
    var svg = svgNode('svg', {
      viewBox: '0 0 520 320',
      role: 'img',
      'aria-label': '選択した作図の補助線と交点を示す図'
    });
    svg.classList.add('visual-svg');
    var steps = document.createElement('ol');
    steps.className = 'construction-steps';
    panel.appendChild(tabs);
    panel.appendChild(controls);
    panel.appendChild(svg);
    panel.appendChild(steps);

    var modes = [
      { id: 'bisector', label: '垂直二等分線' },
      { id: 'angle', label: '角の二等分線' },
      { id: 'perpendicular', label: '垂線' }
    ];
    var activeMode = 'bisector';
    var parameter = 200;
    var tabButtons = {};

    function drawLine(x1, y1, x2, y2, color, width, dash) {
      svgNode('line', {
        x1: x1, y1: y1, x2: x2, y2: y2,
        stroke: color || 'var(--muted)',
        'stroke-width': width || 2,
        'stroke-dasharray': dash || 'none',
        'stroke-linecap': 'round'
      }, svg);
    }
    function drawCircle(cx, cy, radius, color, dash, width) {
      svgNode('circle', {
        cx: cx, cy: cy, r: radius,
        fill: 'none',
        stroke: color || 'var(--accent)',
        'stroke-width': width || 1.8,
        'stroke-dasharray': dash || '6 5',
        opacity: .78
      }, svg);
    }
    function drawPoint(x, y, label, dx, dy) {
      svgNode('circle', { cx: x, cy: y, r: 4.5, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 1.5 }, svg);
      svgLabel(svg, x + (dx || 0), y + (dy || -11), label, 'middle', 13);
    }
    function makeSlider(labelText, min, max, step, value) {
      controls.innerHTML = '';
      var label = document.createElement('label');
      label.className = 'construction-control';
      var name = document.createElement('span');
      name.textContent = labelText;
      var input = document.createElement('input');
      input.type = 'range';
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = value;
      input.setAttribute('aria-label', labelText);
      var output = document.createElement('output');
      output.textContent = value;
      input.addEventListener('input', function () {
        parameter = Number(input.value);
        output.textContent = String(parameter) + (activeMode === 'angle' ? '°' : ' px');
        draw();
      });
      label.appendChild(name);
      label.appendChild(input);
      label.appendChild(output);
      controls.appendChild(label);
    }
    function setSteps(lines) {
      steps.innerHTML = '';
      lines.forEach(function (line) {
        var li = document.createElement('li');
        li.textContent = line;
        steps.appendChild(li);
      });
    }
    function drawBisector() {
      var distance = parameter;
      var radius = distance * .65;
      var offset = Math.sqrt(radius * radius - Math.pow(distance / 2, 2));
      var ax = 260 - distance / 2;
      var bx = 260 + distance / 2;
      var y = 174;
      svg.innerHTML = '';
      drawCircle(ax, y, radius, 'var(--accent)', '6 5', 1.7);
      drawCircle(bx, y, radius, 'var(--accent)', '6 5', 1.7);
      drawLine(ax, y, bx, y, 'var(--text)', 2.8);
      drawLine(260, 18, 260, 302, 'var(--accent)', 3);
      drawPoint(ax, y, 'A', 0, 22);
      drawPoint(bx, y, 'B', 0, 22);
      drawPoint(260, y - offset, 'P', 16, -3);
      drawPoint(260, y + offset, "P′", 17, 5);
      svgLabel(svg, 275, 26, '垂直二等分線', 'start', 12);
      setSteps([
        'A・Bを中心に、同じ半径で円弧を描く。',
        '2つの円弧の交点P・P′を確認する。',
        'PとP′を結ぶ。ABの垂直二等分線になる。'
      ]);
    }
    function drawAngleBisector() {
      var theta = parameter * Math.PI / 180;
      var ox = 100, oy = 276, rayLength = 270, arcRadius = 55, compassRadius = 78;
      var ax = ox + rayLength, ay = oy;
      var bx = ox + rayLength * Math.cos(theta), by = oy - rayLength * Math.sin(theta);
      var cx = ox + arcRadius, cy = oy;
      var dx = ox + arcRadius * Math.cos(theta), dy = oy - arcRadius * Math.sin(theta);
      var halfChord = arcRadius * Math.sin(theta / 2);
      var radial = arcRadius * Math.cos(theta / 2) + Math.sqrt(compassRadius * compassRadius - halfChord * halfChord);
      var ex = ox + radial * Math.cos(theta / 2);
      var ey = oy - radial * Math.sin(theta / 2);
      svg.innerHTML = '';
      drawLine(ox, oy, ax, ay, 'var(--text)', 2.8);
      drawLine(ox, oy, bx, by, 'var(--text)', 2.8);
      drawCircle(ox, oy, arcRadius, 'var(--muted)', '4 5', 1.4);
      drawCircle(cx, cy, compassRadius, 'var(--accent)', '6 5', 1.7);
      drawCircle(dx, dy, compassRadius, 'var(--accent)', '6 5', 1.7);
      drawLine(ox, oy, ex, ey, 'var(--accent)', 3.2);
      drawPoint(ox, oy, 'O', -12, 20);
      drawPoint(ax, ay, 'A', 0, 20);
      drawPoint(bx, by, 'B', 0, -12);
      drawPoint(cx, cy, 'C', 0, 19);
      drawPoint(dx, dy, 'D', -8, -12);
      drawPoint(ex, ey, 'P', 13, -8);
      setSteps([
        '頂点Oを中心に円弧を描き、2辺との交点C・Dをとる。',
        'C・Dを中心に同じ半径の円弧を描き、交点Pをとる。',
        'OとPを結ぶ。これが角の二等分線になる。'
      ]);
    }
    function drawPerpendicular() {
      var baseline = 238;
      var height = parameter;
      var px = 260, py = baseline - height;
      var firstRadius = height * 1.2;
      var halfDistance = Math.sqrt(firstRadius * firstRadius - height * height);
      var dx = px - halfDistance, ex = px + halfDistance;
      var secondRadius = halfDistance * 1.5;
      var verticalOffset = Math.sqrt(secondRadius * secondRadius - halfDistance * halfDistance);
      var qx = px, qy = baseline - verticalOffset;
      svg.innerHTML = '';
      drawLine(55, baseline, 465, baseline, 'var(--text)', 2.8);
      drawCircle(px, py, firstRadius, 'var(--muted)', '5 5', 1.5);
      drawCircle(dx, baseline, secondRadius, 'var(--accent)', '6 5', 1.7);
      drawCircle(ex, baseline, secondRadius, 'var(--accent)', '6 5', 1.7);
      drawLine(px, py, px, baseline, 'var(--accent)', 3.2);
      drawLine(px, baseline - 13, px + 13, baseline - 13, 'var(--accent)', 1.5);
      drawLine(px + 13, baseline - 13, px + 13, baseline, 'var(--accent)', 1.5);
      drawPoint(px, py, 'P', 0, -13);
      drawPoint(dx, baseline, 'D', 0, 20);
      drawPoint(ex, baseline, 'E', 0, 20);
      drawPoint(qx, qy, 'Q', 16, -4);
      svgLabel(svg, 274, baseline + 2, 'H', 'start', 12);
      setSteps([
        '点Pを中心に円弧を描き、直線との交点D・Eをとる。',
        'D・Eを中心に同じ半径の円弧を描き、交点Qをとる。',
        'PとQを結ぶ。直線との交点Hで垂直に交わる。'
      ]);
    }
    function draw() {
      if (activeMode === 'bisector') drawBisector();
      else if (activeMode === 'angle') drawAngleBisector();
      else drawPerpendicular();
    }
    function setMode(mode) {
      activeMode = mode;
      Object.keys(tabButtons).forEach(function (key) {
        tabButtons[key].setAttribute('aria-pressed', String(key === mode));
      });
      if (mode === 'bisector') {
        parameter = 200;
        makeSlider('線分ABの長さ', 150, 240, 10, parameter);
      } else if (mode === 'angle') {
        parameter = 70;
        makeSlider('角の大きさ', 40, 110, 1, parameter);
      } else {
        parameter = 140;
        makeSlider('点Pと直線の距離', 100, 170, 5, parameter);
      }
      var output = controls.querySelector('output');
      if (output) output.textContent = parameter + (mode === 'angle' ? '°' : ' px');
      draw();
    }
    modes.forEach(function (mode) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'construction-tab';
      button.textContent = mode.label;
      button.setAttribute('aria-pressed', String(mode.id === activeMode));
      button.addEventListener('click', function () { setMode(mode.id); });
      tabs.appendChild(button);
      tabButtons[mode.id] = button;
    });
    setMode(activeMode);
    return panel;
  }

  function buildVisualPanel(item) {
    var unit = normalize(item.unitTitle);
    var title = normalize(item.title);
    if (unit.indexOf('平面図形') !== -1 && title.indexOf('基本の作図') !== -1) return createConstructionPanel();
    if (unit.indexOf('比例と反比例') !== -1) {
      if (title.indexOf('反比例') !== -1 || title.indexOf('グラフ上の点') !== -1) return createGraphPanel('inverse');
      if (title.indexOf('比例') !== -1) return createGraphPanel('proportion');
    }
    if (unit.indexOf('一次関数') !== -1) return createGraphPanel('linear');
    if (unit.indexOf('関数') !== -1 && (title.indexOf('グラフ') !== -1 || title.indexOf('変化の割合') !== -1 || title.indexOf('変域') !== -1 || title.indexOf('放物線') !== -1)) {
      return createGraphPanel('quadratic');
    }
    if (unit.indexOf('相似') !== -1 && title.indexOf('相似条件') !== -1) return createStaticVisual('similar');
    if (unit.indexOf('確率') !== -1 && title.indexOf('求め方') !== -1) return createStaticVisual('probability');
    return null;
  }

  function enhanceAnswerStages(card) {
    card.querySelectorAll('.ex details').forEach(function (details) {
      if (details.dataset.staged === 'true') return;
      var summary = details.querySelector('summary');
      var answer = details.querySelector('div');
      if (!summary || !answer) return;

      var parts = answer.innerHTML.split(/(。)/);
      var chunks = [];
      var pending = '';
      parts.forEach(function (part) {
        if (part === '。') {
          pending += part;
          if (pending.replace(/<[^>]*>/g, '').trim()) chunks.push(pending);
          pending = '';
        } else {
          pending += part;
        }
      });
      if (pending.replace(/<[^>]*>/g, '').trim()) chunks.push(pending);
      if (!chunks.length) return;

      answer.innerHTML = '';
      answer.classList.add('answer-steps');
      var steps = document.createElement('div');
      steps.className = 'answer-step-list';
      steps.setAttribute('aria-live', 'polite');
      var status = document.createElement('span');
      status.className = 'answer-step-status';
      var controls = document.createElement('div');
      controls.className = 'answer-step-controls';
      var previous = document.createElement('button');
      previous.type = 'button';
      previous.textContent = '前のステップ';
      var next = document.createElement('button');
      next.type = 'button';
      next.textContent = '次のステップ';
      var current = 0;

      chunks.forEach(function (chunk, index) {
        var step = document.createElement('div');
        step.className = 'answer-step';
        step.innerHTML = chunk;
        step.hidden = index !== 0;
        steps.appendChild(step);
      });

      function showStep(index) {
        current = Math.max(0, Math.min(chunks.length - 1, index));
        Array.prototype.forEach.call(steps.children, function (step, stepIndex) {
          step.hidden = stepIndex !== current;
        });
        status.textContent = 'STEP ' + (current + 1) + ' / ' + chunks.length;
        previous.disabled = current === 0;
        next.disabled = current === chunks.length - 1;
        next.textContent = current === chunks.length - 1 ? '最後のステップ' : '次のステップ';
      }
      previous.addEventListener('click', function () { showStep(current - 1); });
      next.addEventListener('click', function () { showStep(current + 1); });
      controls.appendChild(status);
      if (chunks.length > 1) {
        controls.appendChild(previous);
        controls.appendChild(next);
      }
      answer.appendChild(steps);
      answer.appendChild(controls);
      summary.textContent = chunks.length > 1 ? '解説を段階表示' : '解説を見る';
      details.dataset.staged = 'true';
      showStep(0);
    });
  }


  function renderWrongReviewPanel() {
    reviewMode = true;
    currentIndex = -1;
    lessonBody.innerHTML = '';
    breadcrumb.textContent = '間違えた問題の復習';
    positionEl.textContent = '復習モード';
    prevButton.disabled = true;
    nextButton.disabled = true;
    updateLessonActions();
    updateWrongReviewButton();

    var entries = [];
    items.forEach(function (item) {
      item.el.querySelectorAll('.ex').forEach(function (sourceExample, exampleIndex) {
        var key = questionKey(item, exampleIndex);
        if (has(wrongExamples, key)) {
          entries.push({ item: item, source: sourceExample, exampleIndex: exampleIndex, key: key });
        }
      });
    });

    if (!entries.length) {
      var empty = document.createElement('div');
      empty.className = 'wrong-review-empty';
      var heading = document.createElement('strong');
      heading.textContent = 'まだ間違えた問題が登録されていません';
      var explanation = document.createElement('p');
      explanation.textContent = '各単元の例題を解いたあと、「間違えた」を押すと、ここに問題だけが集まります。解けるようになった問題は「解けたので解除」でリストから外せます。';
      empty.appendChild(heading);
      empty.appendChild(explanation);
      lessonBody.appendChild(empty);
      updateProgress();
      return;
    }

    var summary = document.createElement('p');
    summary.className = 'wrong-review-summary';
    summary.textContent = entries.length + '問を復習対象として登録しています。解答は閉じた状態で表示します。';
    lessonBody.appendChild(summary);

    entries.forEach(function (entry, index) {
      var article = document.createElement('article');
      article.className = 'wrong-review-card';
      var meta = document.createElement('p');
      meta.className = 'wrong-review-meta';
      meta.textContent = entry.item.gradeTitle + ' / ' + entry.item.unitTitle + ' / ' + (index + 1) + '問目';
      var title = document.createElement('h3');
      title.textContent = entry.item.title;
      var example = entry.source.cloneNode(true);
      article.appendChild(meta);
      article.appendChild(title);
      article.appendChild(example);
      attachQuestionActions(example, entry.item, entry.exampleIndex);
      enhanceAnswerStages(article);
      lessonBody.appendChild(article);
    });
    updateProgress();
  }

  function render(index, updateHash) {
    if (index < 0 || index >= items.length) return;
    reviewMode = false;
    currentIndex = index;
    lastNormalIndex = index;
    updateWrongReviewButton();
    var item = items[index];
    breadcrumb.textContent = item.gradeTitle + '　/　' + item.unitTitle;
    lessonBody.innerHTML = '';
    var card = item.el.cloneNode(true);
    card.removeAttribute('id');
    card.hidden = false;
    card.querySelectorAll('[id]').forEach(function (node) { node.removeAttribute('id'); });
    lessonBody.appendChild(card);
    if (studyMode) card.querySelectorAll('.ex').forEach(function (example, exampleIndex) {
      attachQuestionActions(example, item, exampleIndex);
    });
    var visual = buildVisualPanel(item);
    if (visual && !card.querySelector('figure, svg')) {
      var point = card.querySelector('.point');
      var insertionPoint = point ? point.nextSibling : (card.querySelector('.ex') || card.children[1]);
      card.insertBefore(visual, insertionPoint);
    }
    if (studyMode) enhanceAnswerStages(card);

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
    reviewMode = false;
    currentIndex = -1;
    updateWrongReviewButton();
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

  wrongReviewButton.addEventListener('click', function () {
    if (reviewMode) {
      reviewMode = false;
      render(lastNormalIndex >= 0 ? lastNormalIndex : 0);
    } else {
      if (currentIndex >= 0) lastNormalIndex = currentIndex;
      renderWrongReviewPanel();
    }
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

  function setCurrentAnswers(open) {
    lessonBody.querySelectorAll('.ex details').forEach(function (details) { details.open = open; });
  }
  document.getElementById('open-all').addEventListener('click', function () { setCurrentAnswers(true); });
  document.getElementById('close-all').addEventListener('click', function () { setCurrentAnswers(false); });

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

  modeButton.addEventListener('click', function () {
    studyMode = !studyMode;
    try { localStorage.setItem('math-learning-mode-v1', studyMode ? 'study' : 'dict'); } catch (error) { /* ignore */ }
    applyMode();
    reviewMode = false;
    render(currentIndex >= 0 ? currentIndex : lastNormalIndex, false);
  });
  applyMode();
  updateProgress();
  var hash = decodeURIComponent((location.hash || '').slice(1));
  var initialIndex = items.findIndex(function (item) { return item.id === hash; });
  if (initialIndex === -1 && hash) {
    initialIndex = items.findIndex(function (item) { return item.unit.id === hash; });
  }
  if (initialIndex === -1) initialIndex = 0;
  render(initialIndex, false);
})();