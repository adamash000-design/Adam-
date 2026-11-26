/* Adam Glass — behaviours for the CSS components. No dependencies. Exposes window.AdamGlass. */
window.AdamGlass = (function () {
  var MATERIAL = '.ag-glass,.ag-btn,.ag-toolbar-group,.ag-globalnav,.ag-tabbar,.ag-seg,.ag-search,.ag-sheet,.ag-menu,.ag-alert';
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var lit = null;

  // Sheen follows the pointer across glass.
  function onPointerMove(e) {
    if (reduceMotion || e.pointerType === 'touch' || !e.target.closest) return;
    var el = e.target.closest(MATERIAL);
    if (lit && lit !== el) { lit.style.removeProperty('--ag-x'); lit.style.removeProperty('--ag-y'); }
    lit = el;
    if (!el) return;
    var r = el.getBoundingClientRect();
    el.style.setProperty('--ag-x', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
    el.style.setProperty('--ag-y', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
  }

  // Droplet: one glass shape marks the selection in a tab bar, global nav or segmented control.
  // It stretches toward where it's going, lifts into clear glass while it moves, and can be dragged between items.
  var GROUPS = '.ag-seg,.ag-tabbar,.ag-globalnav-links';
  var ITEMS = '.ag-seg > button,.ag-tabbar > .ag-tab,.ag-globalnav-links > li > a';
  var groupResize = window.ResizeObserver ? new ResizeObserver(function (entries) {
    entries.forEach(function (e) { placeDroplet(e.target, false); });
  }) : null;
  var drag = null, swallowClick = false;

  function groupItems(group) {
    return Array.prototype.filter.call(group.querySelectorAll('button,a'), function (el) { return el.matches(ITEMS); });
  }

  function isSelected(item) {
    return item.getAttribute('aria-pressed') === 'true' || item.getAttribute('aria-selected') === 'true' ||
      (item.hasAttribute('aria-current') && item.getAttribute('aria-current') !== 'false');
  }

  function markSelected(group, item) {
    groupItems(group).forEach(function (el) {
      var on = el === item;
      if (el.matches('.ag-seg > button')) el.setAttribute('aria-pressed', on ? 'true' : 'false');
      else if (el.tagName === 'A') { if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); }
      else el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function dropletOf(group) {
    var d = Array.prototype.find.call(group.children, function (c) { return c.classList.contains('ag-droplet'); });
    if (!d) {
      d = document.createElement(group.tagName === 'UL' ? 'li' : 'span');
      d.className = 'ag-droplet';
      d.setAttribute('aria-hidden', 'true');
      group.insertBefore(d, group.firstChild);
      group.classList.add('ag-has-droplet');
      groupItems(group).forEach(function (el) { if (el.tagName === 'A') el.setAttribute('draggable', 'false'); });
      if (groupResize) groupResize.observe(group);
    }
    return d;
  }

  function placeDroplet(group, animate) {
    var d = dropletOf(group);
    var item = groupItems(group).filter(isSelected)[0];
    if (!item || !item.offsetWidth) { d.style.display = 'none'; return; }
    if (drag && drag.group === group) return;
    var x = item.offsetLeft, w = item.offsetWidth;
    var running = d.getAnimations ? d.getAnimations().filter(function (a) { return a.id === 'ag-droplet'; }) : [];
    if (!animate && running.length) return;
    var cs = getComputedStyle(d), x0 = parseFloat(cs.left), w0 = parseFloat(cs.width);
    var wasShown = d.style.display !== 'none' && d.style.width;
    running.forEach(function (a) { a.cancel(); });
    d.style.display = '';
    d.style.top = item.offsetTop + 'px';
    d.style.height = item.offsetHeight + 'px';
    d.style.left = x + 'px';
    d.style.width = w + 'px';
    if (!animate || !wasShown || reduceMotion || !d.animate || (x0 === x && w0 === w)) return;
    // The leading edge moves first and the trailing edge catches up, then a small overshoot settles.
    var dir = x > x0 ? 1 : -1, r0 = x0 + w0, r1 = x + w;
    var midLeft = x0 + (x - x0) * (dir > 0 ? 0.22 : 0.78), midRight = r0 + (r1 - r0) * (dir > 0 ? 0.78 : 0.22);
    var over = Math.min(6, Math.abs(x - x0) * 0.05) * dir;
    d.classList.add('is-moving');
    var anim = d.animate([
      { left: x0 + 'px', width: w0 + 'px', scale: '1 1', easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
      { left: midLeft + 'px', width: (midRight - midLeft) + 'px', scale: '1 1.16', offset: 0.45, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
      { left: (x + over) + 'px', width: w + 'px', scale: '1 1.04', offset: 0.8, easing: 'ease-out' },
      { left: x + 'px', width: w + 'px', scale: '1 1' }
    ], { duration: 520 });
    anim.id = 'ag-droplet';
    anim.onfinish = anim.oncancel = function () { if (!d.getAnimations().some(function (a) { return a.id === 'ag-droplet' && a !== anim && a.playState === 'running'; })) d.classList.remove('is-moving'); };
  }

  function select(item, animate) {
    var group = item.closest(GROUPS);
    if (isSelected(item)) return;
    markSelected(group, item);
    placeDroplet(group, animate !== false);
    if (group.matches('.ag-seg')) {
      group.dispatchEvent(new CustomEvent('ag-change', { bubbles: true, detail: { value: item.value || item.textContent.trim() } }));
    }
  }

  function nearestItem(group, center) {
    var best = null, dist = Infinity;
    groupItems(group).forEach(function (el) {
      var diff = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center);
      if (diff < dist) { dist = diff; best = el; }
    });
    return best;
  }

  function onPointerDown(e) {
    if (e.button || !e.target.closest) return;
    var item = e.target.closest(ITEMS);
    if (!item) return;
    var group = item.closest(GROUPS), d = dropletOf(group);
    d.classList.add('is-held');
    drag = { group: group, droplet: d, item: item, id: e.pointerId, startX: e.clientX, startLeft: d.offsetLeft, moved: false, canDrag: isSelected(item) };
  }

  function onDragMove(e) {
    if (!drag || e.pointerId !== drag.id || !drag.canDrag) return;
    var dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    var d = drag.droplet, items = groupItems(drag.group), first = items[0], last = items[items.length - 1];
    var min = first.offsetLeft, max = last.offsetLeft + last.offsetWidth - d.offsetWidth;
    var left = Math.max(min - 6, Math.min(max + 6, drag.startLeft + dx));
    d.style.left = left + 'px';
    drag.group.classList.add('ag-is-dragging');
    var near = nearestItem(drag.group, left + d.offsetWidth / 2);
    items.forEach(function (el) { if (el === near) el.setAttribute('data-ag-near', ''); else el.removeAttribute('data-ag-near'); });
    d.style.width = near.offsetWidth + 'px';
  }

  function endDrag(e) {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    var cur = drag;
    cur.droplet.classList.remove('is-held');
    cur.group.classList.remove('ag-is-dragging');
    groupItems(cur.group).forEach(function (el) { el.removeAttribute('data-ag-near'); });
    drag = null;
    if (!cur.moved) return;
    var near = nearestItem(cur.group, cur.droplet.offsetLeft + cur.droplet.offsetWidth / 2);
    if (e.type === 'pointerup' && near) {
      // The drag lands as a click on the item under the droplet; the browser's own click after pointerup is dropped.
      if (!isSelected(near)) near.click();
      else placeDroplet(cur.group, true);
      swallowClick = true;
      setTimeout(function () { swallowClick = false; }, 60);
    } else {
      placeDroplet(cur.group, true);
    }
  }

  function onClickCapture(e) {
    if (swallowClick) { swallowClick = false; e.preventDefault(); e.stopPropagation(); }
  }

  // Scroll spy: tabs and nav links that point at sections on this page follow the reader. Opt out with data-ag-spy="off" on the group.
  var spyLockUntil = 0, spyFrame = 0;

  function spyLinks(group) {
    if (group.getAttribute('data-ag-spy') === 'off') return [];
    return groupItems(group).map(function (el) {
      var href = el.tagName === 'A' ? el.getAttribute('href') : '';
      var target = href && href.charAt(0) === '#' && href.length > 1 ? document.getElementById(href.slice(1)) : null;
      return target ? { item: el, target: target } : null;
    }).filter(Boolean);
  }

  function runSpy() {
    spyFrame = 0;
    if (Date.now() < spyLockUntil) return;
    document.querySelectorAll('.ag-tabbar,.ag-globalnav-links').forEach(function (group) {
      if (drag && drag.group === group) return;
      var links = spyLinks(group);
      if (!links.length) return;
      var line = window.innerHeight * 0.4, current = links[0];
      links.forEach(function (l) { if (l.target.getBoundingClientRect().top <= line) current = l; });
      select(current.item);
    });
  }

  function onScroll() { if (!spyFrame) spyFrame = requestAnimationFrame(runSpy); }

  // Morph: a sheet or menu grows out of the control that opened it, and returns to it when closed.
  function morph(el, from, closing, done) {
    if (el.getAnimations) el.getAnimations().forEach(function (a) { if (a.id === 'ag-morph') a.cancel(); });
    if (reduceMotion || !from || !el.animate || !from.getClientRects().length) { if (done) done(); return; }
    var a = from.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (!b.width || !b.height) { if (done) done(); return; }
    var dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    var frames = [
      { translate: dx + 'px ' + dy + 'px', scale: (a.width / b.width) + ' ' + (a.height / b.height), opacity: 0.2 },
      { translate: '0 0', scale: '1 1', opacity: 1 }
    ];
    var anim = el.animate(closing ? frames.reverse() : frames, {
      duration: closing ? 280 : 480,
      easing: closing ? 'cubic-bezier(0.32, 0.72, 0, 1)' : 'cubic-bezier(0.34, 1.3, 0.64, 1)',
      fill: closing ? 'forwards' : 'none'
    });
    anim.id = 'ag-morph';
    anim.onfinish = function () { if (done) done(); if (closing) anim.cancel(); };
  }

  function syncSlider(input) {
    var min = parseFloat(input.min || 0), max = parseFloat(input.max || 100);
    var pct = max > min ? (parseFloat(input.value) - min) / (max - min) * 100 : 0;
    input.style.setProperty('--ag-fill', pct + '%');
  }

  function onClick(e) {
    if (!e.target.closest) return;
    var item = e.target.closest(ITEMS);
    if (!item) return;
    // Selecting a link holds the scroll spy still while the page scrolls there, and keeps other groups in step.
    var href = item.tagName === 'A' ? item.getAttribute('href') : '';
    if (href && href.charAt(0) === '#') {
      spyLockUntil = Date.now() + 1600;
      setTimeout(onScroll, 1620);
      document.querySelectorAll('.ag-tabbar,.ag-globalnav-links').forEach(function (group) {
        groupItems(group).forEach(function (el) { if (el !== item && el.getAttribute('href') === href) select(el); });
      });
    }
    select(item);
  }

  function onInput(e) {
    if (e.target.classList && e.target.classList.contains('ag-slider')) syncSlider(e.target);
  }

  // Lens: Apple's Liquid Glass bends what's behind it at the edges, like the rim of a lens, and leaves the middle flat.
  // Each glass shape gets an SVG displacement map drawn for its own size and corner radius; backdrop-filter references it.
  // Only Chromium renders url() in backdrop-filter, so other engines keep the plain blur. Opt out with <html data-ag-lens="off">.
  var SVGNS = 'http://www.w3.org/2000/svg';
  var LENS_SKIP = '.ag-sheet,.ag-menu,.ag-alert,.ag-glass--thick,.ag-list.ag-glass,.ag-btn--filled,.ag-btn--plain,.ag-btn--bare,.ag-toolbar-group > .ag-btn,.ag-sheet .ag-btn,.ag-alert .ag-btn';
  var lens = false, lensDefs = null, lensMaps = {}, lensSeq = 0, lensResize = null;

  function lensMap(w, h, r, bezel) {
    var canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    var hw = w / 2, hh = h / 2;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var px = x + 0.5 - hw, py = y + 0.5 - hh;
        var qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
        var nx = 0, ny = 0, dist;
        if (qx > 0 && qy > 0) { var l = Math.sqrt(qx * qx + qy * qy); dist = r - l; nx = qx / l; ny = qy / l; }
        else if (qx > qy) { dist = r - qx; nx = 1; } else { dist = r - qy; ny = 1; }
        if (px < 0) nx = -nx;
        if (py < 0) ny = -ny;
        var t = Math.min(1, Math.max(0, dist / bezel)), m = (1 - t) * (1 - t);
        var i = (y * w + x) * 4;
        // Sample inward from the edge, so the rim magnifies and bends the content just inside it.
        d[i] = 128 - nx * m * 127; d[i + 1] = 128 - ny * m * 127; d[i + 2] = 128; d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }

  function lensFilter(w, h, r) {
    var key = w + 'x' + h + 'x' + r;
    var entry = lensMaps[key];
    if (!entry) {
      var bezel = Math.min(Math.max(r, 16), w / 2, h / 2, 32);
      var f = document.createElementNS(SVGNS, 'filter');
      f.id = 'ag-lens-' + (++lensSeq);
      [['x', 0], ['y', 0], ['width', w], ['height', h], ['filterUnits', 'userSpaceOnUse'], ['color-interpolation-filters', 'sRGB']].forEach(function (a) { f.setAttribute(a[0], a[1]); });
      var image = document.createElementNS(SVGNS, 'feImage');
      [['href', lensMap(w, h, r, bezel)], ['x', 0], ['y', 0], ['width', w], ['height', h], ['preserveAspectRatio', 'none'], ['result', 'map']].forEach(function (a) { image.setAttribute(a[0], a[1]); });
      var disp = document.createElementNS(SVGNS, 'feDisplacementMap');
      [['in', 'SourceGraphic'], ['in2', 'map'], ['scale', Math.round(bezel * 1.2)], ['xChannelSelector', 'R'], ['yChannelSelector', 'G']].forEach(function (a) { disp.setAttribute(a[0], a[1]); });
      f.appendChild(image); f.appendChild(disp);
      lensDefs.appendChild(f);
      entry = lensMaps[key] = { id: f.id, node: f, uses: 0 };
    }
    entry.uses++;
    return entry;
  }

  function release(el) {
    var entry = el._agLens;
    if (!entry) return;
    el._agLens = null;
    if (--entry.uses <= 0) {
      entry.node.remove();
      for (var k in lensMaps) if (lensMaps[k] === entry) delete lensMaps[k];
    }
  }

  function lensify(el) {
    if (el.matches(LENS_SKIP)) return;
    var w = el.offsetWidth, h = el.offsetHeight;
    if (w < 8 || h < 8) return;
    var r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    r = Math.round(r);
    var key = w + 'x' + h + 'x' + r;
    if (el._agLensKey === key) return;
    release(el);
    var entry = lensFilter(w, h, r);
    el._agLens = entry;
    el._agLensKey = key;
    el.style.setProperty('--ag-lens-map', 'url(#' + entry.id + ')');
    el.setAttribute('data-ag-lens', '');
  }

  function watchLens(root) {
    if (!lens) return;
    if (root.matches && root.matches(MATERIAL)) lensResize.observe(root);
    if (root.querySelectorAll) root.querySelectorAll(MATERIAL).forEach(function (el) { lensResize.observe(el); });
  }

  function setupLens() {
    if (lens) return;
    var html = document.documentElement, ua = navigator.userAgentData;
    var chromium = !!(ua && ua.brands && ua.brands.some(function (b) { return /Chromium/.test(b.brand); }));
    if (!chromium || html.getAttribute('data-ag-lens') === 'off' || !document.body || !window.ResizeObserver) return;
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    lensDefs = document.createElementNS(SVGNS, 'defs');
    svg.appendChild(lensDefs);
    document.body.appendChild(svg);
    lensResize = new ResizeObserver(function (entries) { entries.forEach(function (e) { lensify(e.target); }); });
    new MutationObserver(function (records) {
      records.forEach(function (rec) { rec.addedNodes.forEach(function (n) { if (n.nodeType === 1) watchLens(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
    html.classList.add('ag-lens');
    lens = true;
  }

  function init(root) {
    setupLens();
    root = root || document;
    watchLens(root);
    if (root.matches && root.matches(GROUPS)) placeDroplet(root, false);
    root.querySelectorAll(GROUPS).forEach(function (group) { placeDroplet(group, false); });
    root.querySelectorAll('.ag-slider').forEach(syncSlider);
  }

  // Theme override: AdamGlass.setTheme('dark' | 'light' | 'system').
  function setTheme(mode) {
    if (mode === 'light' || mode === 'dark') document.documentElement.setAttribute('data-theme', mode);
    else document.documentElement.removeAttribute('data-theme');
  }

  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('click', onClickCapture, true);
  document.addEventListener('click', onClick);
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('pointermove', onDragMove, { passive: true });
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scrollend', function () { spyLockUntil = 0; onScroll(); });
  document.addEventListener('input', onInput);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();

  return { init: init, setTheme: setTheme, morph: morph, get lens() { return lens; }, version: '1.3.0' };
})();
