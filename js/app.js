(function () {
  'use strict';

  const Engine = window.FloorPlanEngine;
  const STORAGE_KEY = 'floorplan_saved_designs_v1';
  const $ = id => document.getElementById(id);

  const PRESETS = {
    bungalow3: {
      pw: 15, pl: 30, bed: 3, bath: 2, gap: 2,
      idea: 'Family house with dining, study, store and veranda',
      twoStorey: false, topology: 'auto'
    },
    compact2: {
      pw: 12, pl: 20, bed: 2, bath: 1, gap: 1.5,
      idea: 'Compact starter home with veranda and store',
      twoStorey: false, topology: 'open'
    },
    family4: {
      pw: 18, pl: 30, bed: 4, bath: 3, gap: 2,
      idea: 'Spacious family home with garage, dining, study, pantry and veranda',
      twoStorey: false, topology: 'auto'
    },
    duplex4: {
      pw: 12, pl: 24, bed: 4, bath: 3, gap: 2,
      idea: '2-storey duplex with dining, office, laundry and veranda',
      twoStorey: true, topology: 'auto'
    }
  };

  const state = {
    selectedRoomId: null,
    swapSourceId: null,
    overrides: { swaps: [], labels: {}, areas: {} },
    zoom: 1,
    panX: 0,
    panY: 0,
    lastResult: null
  };

  function readInputState() {
    return {
      plotWidth: +$('pw').value,
      plotLength: +$('pl').value,
      bedrooms: +$('bed').value,
      bathrooms: +$('bath').value,
      setback: +$('gap').value,
      idea: $('idea').value,
      seed: +$('seed').value || 1,
      topology: $('topology').value,
      theme: $('theme').value,
      unit: $('unit').value,
      twoStorey: $('twoStorey').checked,
      openPlan: $('openPlan').checked,
      showPlot: $('showPlot').checked,
      showFurniture: $('showFurniture').checked,
      showDims: $('showDims').checked,
      selectedRoomId: state.selectedRoomId,
      overrides: state.overrides
    };
  }

  function applyTransform() {
    $('plan').style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    $('zoom-label').textContent = Math.round(state.zoom * 100) + '%';
  }

  function resetView() {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    applyTransform();
  }

  function render() {
    const input = readInputState();
    const res = Engine.generatePlan(input);
    state.lastResult = res;
    const msgEl = $('msg');

    if (res.error) {
      $('plan').innerHTML = '';
      msgEl.textContent = res.error;
      msgEl.classList.add('error');
      $('schedule-body').innerHTML = '';
      renderInspector();
      return;
    }

    msgEl.classList.remove('error');
    $('plan').innerHTML = res.svg;

    const fp = res.footprint;
    const dimsText = Engine.formatDims(fp.width, fp.length, res.unit);
    const areaText = Engine.formatArea(res.totalArea, res.unit);
    let summary = `${res.meta.storeys === 2 ? '2-Storey ' : ''}${res.topology} layout • Footprint ${dimsText} • Gross area ${areaText}`;
    if (res.tightRooms.length > 0) {
      summary += ` • Tight rooms: ${res.tightRooms.slice(0, 3).join(', ')}`;
    }
    msgEl.textContent = summary;

    renderSchedule(res);
    renderInspector();
  }

  function renderSchedule(res) {
    const tbody = $('schedule-body');
    tbody.innerHTML = '';
    res.rooms.forEach(rm => {
      if (rm.id === 'hall') return;
      const tr = document.createElement('tr');
      if (rm.id === state.selectedRoomId) tr.classList.add('selected');
      tr.dataset.roomId = rm.id;
      tr.innerHTML =
        `<td>${escapeHtml(rm.name)}</td>` +
        `<td>${escapeHtml(Engine.formatDims(rm.w, rm.d, res.unit))}</td>` +
        `<td>${escapeHtml(Engine.formatArea(rm.area, res.unit))}</td>`;
      tr.onclick = () => selectRoom(rm.id);
      tbody.appendChild(tr);
    });
  }

  function renderInspector() {
    const box = $('inspector-content');
    const res = state.lastResult;
    if (!res || res.error || !state.selectedRoomId) {
      box.innerHTML = `<p class="muted">${state.swapSourceId ? 'Click another room to swap positions with it.' : 'Click any room in the plan or schedule to inspect, rename, resize, or swap it.'}</p>`;
      return;
    }

    const room = res.rooms.find(r => r.id === state.selectedRoomId);
    if (!room) {
      state.selectedRoomId = null;
      box.innerHTML = '<p class="muted">Click any room in the plan to inspect or edit it.</p>';
      return;
    }

    const swapHint = state.swapSourceId === room.id
      ? '<p class="muted" style="color:var(--accent);margin-top:6px;">Swap active: now click a second room on the plan.</p>'
      : '';

    box.innerHTML = `
      <div class="row">
        <label>Room name
          <input id="ins-name" type="text" value="${escapeHtml(room.name)}" maxlength="28">
        </label>
        <label>Target area (m²)
          <input id="ins-area" type="number" step="0.5" min="2.5" max="80" value="${room.area.toFixed(1)}">
        </label>
      </div>
      <p class="muted" style="margin-top:6px;">Current size: ${escapeHtml(Engine.formatDims(room.w, room.d, res.unit))} (${escapeHtml(Engine.formatArea(room.area, res.unit))})</p>
      <div class="action-grid">
        <button id="ins-apply" class="btn btn-primary btn-sm" type="button">Apply changes</button>
        <button id="ins-swap" class="btn btn-sm" type="button">${state.swapSourceId === room.id ? 'Cancel swap' : 'Swap with another room'}</button>
      </div>
      ${swapHint}
    `;

    $('ins-apply').onclick = () => {
      const newName = $('ins-name').value.trim();
      const newArea = parseFloat($('ins-area').value);
      if (newName) state.overrides.labels[room.id] = newName;
      if (Number.isFinite(newArea) && newArea >= 2.5) state.overrides.areas[room.id] = newArea;
      render();
    };

    $('ins-swap').onclick = () => {
      state.swapSourceId = state.swapSourceId === room.id ? null : room.id;
      renderInspector();
    };
  }

  function selectRoom(roomId) {
    if (!roomId || roomId === 'hall') return;
    if (state.swapSourceId && state.swapSourceId !== roomId) {
      state.overrides.swaps.push([state.swapSourceId, roomId]);
      state.swapSourceId = null;
      state.selectedRoomId = roomId;
      render();
      return;
    }
    state.selectedRoomId = state.selectedRoomId === roomId ? null : roomId;
    render();
  }

  function resetOverrides() {
    state.overrides = { swaps: [], labels: {}, areas: {} };
    state.selectedRoomId = null;
    state.swapSourceId = null;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadSavedList() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch (_) {
      return [];
    }
  }

  function saveDesignsList(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
    } catch (_) {
      // Ignore quota/private-mode storage errors
    }
  }

  function renderSavedList() {
    const container = $('saved-list');
    const items = loadSavedList();
    if (!items.length) {
      container.innerHTML = '<p class="muted">No saved designs yet.</p>';
      return;
    }
    container.innerHTML = '';
    items.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'saved-item';
      row.innerHTML = `<span>${escapeHtml(item.label)}</span>`;
      const actions = document.createElement('div');
      actions.className = 'saved-item-actions';

      const loadBtn = document.createElement('button');
      loadBtn.className = 'btn btn-sm';
      loadBtn.type = 'button';
      loadBtn.textContent = 'Load';
      loadBtn.onclick = () => {
        $('pw').value = item.data.plotWidth;
        $('pl').value = item.data.plotLength;
        $('bed').value = item.data.bedrooms;
        $('bath').value = item.data.bathrooms;
        $('gap').value = item.data.setback;
        $('idea').value = item.data.idea;
        $('seed').value = item.data.seed;
        $('topology').value = item.data.topology || 'auto';
        $('theme').value = item.data.theme || 'blueprint';
        $('unit').value = item.data.unit || 'm';
        $('twoStorey').checked = Boolean(item.data.twoStorey);
        $('openPlan').checked = item.data.openPlan !== false;
        state.overrides = item.data.overrides || { swaps: [], labels: {}, areas: {} };
        state.selectedRoomId = null;
        state.swapSourceId = null;
        render();
      };

      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-sm';
      delBtn.type = 'button';
      delBtn.textContent = '×';
      delBtn.title = 'Delete';
      delBtn.onclick = () => {
        const next = loadSavedList().filter((_, i) => i !== idx);
        saveDesignsList(next);
        renderSavedList();
      };

      actions.append(loadBtn, delBtn);
      row.appendChild(actions);
      container.appendChild(row);
    });
  }

  function downloadSvg() {
    if (!state.lastResult || state.lastResult.error) return;
    const svg = $('plan').innerHTML;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `floor-plan-${$('seed').value || 1}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadPng() {
    if (!state.lastResult || state.lastResult.error) return;
    const svgEl = $('plan').querySelector('svg');
    if (!svgEl) return;
    const vb = svgEl.viewBox.baseVal;
    const scale = 70;
    const width = Math.max(800, Math.round(vb.width * scale));
    const height = Math.max(600, Math.round(vb.height * scale));
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob(pngBlob => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `floor-plan-${$('seed').value || 1}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
      }, 'image/png');
    };
    img.src = url;
  }

  function bindEvents() {
    $('go').onclick = render;
    $('next').onclick = () => {
      $('seed').value = Math.floor(Math.random() * 1e9);
      resetOverrides();
      render();
    };
    $('reset-edits').onclick = () => {
      resetOverrides();
      render();
    };

    $('save-svg').onclick = downloadSvg;
    $('save-png').onclick = downloadPng;
    $('print-btn').onclick = () => window.print();
    $('bookmark-btn').onclick = () => {
      const data = readInputState();
      const label = `${data.bedrooms}B/${data.bathrooms}B (${data.plotWidth}×${data.plotLength}m) #${data.seed}`;
      const list = loadSavedList();
      list.unshift({ label, data });
      saveDesignsList(list);
      renderSavedList();
    };

    // Auto re-render on display/layout option changes
    ['topology', 'theme', 'unit', 'twoStorey', 'openPlan', 'showPlot', 'showFurniture', 'showDims'].forEach(id => {
      $(id).addEventListener('change', render);
    });

    // Presets
    document.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = PRESETS[btn.dataset.preset];
        if (!p) return;
        $('pw').value = p.pw;
        $('pl').value = p.pl;
        $('bed').value = p.bed;
        $('bath').value = p.bath;
        $('gap').value = p.gap;
        $('idea').value = p.idea;
        $('twoStorey').checked = p.twoStorey;
        $('topology').value = p.topology;
        resetOverrides();
        render();
      });
    });

    // Zoom & pan
    $('zoom-in').onclick = () => { state.zoom = Math.min(4, state.zoom + 0.25); applyTransform(); };
    $('zoom-out').onclick = () => { state.zoom = Math.max(0.5, state.zoom - 0.25); applyTransform(); };
    $('zoom-reset').onclick = resetView;

    const vp = $('viewport');
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;

    vp.addEventListener('pointerdown', e => {
      dragging = true;
      moved = false;
      startX = e.clientX - state.panX;
      startY = e.clientY - state.panY;
    });

    window.addEventListener('pointermove', e => {
      if (!dragging) return;
      const nx = e.clientX - startX;
      const ny = e.clientY - startY;
      if (Math.hypot(nx - state.panX, ny - state.panY) > 4) moved = true;
      state.panX = nx;
      state.panY = ny;
      applyTransform();
    });

    window.addEventListener('pointerup', e => {
      if (!dragging) return;
      dragging = false;
      if (!moved) {
        const roomEl = e.target.closest && e.target.closest('.fp-room');
        if (roomEl) selectRoom(roomEl.getAttribute('data-room-id'));
      }
    });

    vp.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      state.zoom = Math.min(4, Math.max(0.5, state.zoom + delta));
      applyTransform();
    }, { passive: false });
  }

  bindEvents();
  renderSavedList();
  applyTransform();
  render();
})();
