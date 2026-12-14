(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FloorPlanEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FT_PER_M = 3.28084;
  const SQFT_PER_SQM = 10.7639;

  const THEMES = {
    blueprint: {
      name: 'Blueprint',
      bg: '#0e3a66',
      plotBg: '#0b2d50',
      plotStroke: '#6eb2f7',
      setbackStroke: '#3c78b5',
      roomFill: '#12467a',
      socialFill: '#144d86',
      wetFill: '#103e6d',
      porchFill: '#0d365f',
      courtyardFill: '#0b3348',
      wall: '#ffffff',
      innerWall: '#d6ebff',
      door: '#ffd166',
      window: '#6ee7ff',
      furniture: 'rgba(205, 231, 255, 0.42)',
      text: '#ffffff',
      subText: '#b8dcff',
      accent: '#ffd166',
      dim: '#90c7ff',
      openLine: 'rgba(255, 209, 102, 0.55)'
    },
    light: {
      name: 'Architectural Print',
      bg: '#f8fafc',
      plotBg: '#f1f5f9',
      plotStroke: '#64748b',
      setbackStroke: '#94a3b8',
      roomFill: '#ffffff',
      socialFill: '#fefce8',
      wetFill: '#f0f9ff',
      porchFill: '#f1f5f9',
      courtyardFill: '#ecfdf5',
      wall: '#0f172a',
      innerWall: '#334155',
      door: '#b45309',
      window: '#0284c7',
      furniture: 'rgba(51, 65, 85, 0.35)',
      text: '#0f172a',
      subText: '#475569',
      accent: '#b45309',
      dim: '#334155',
      openLine: 'rgba(180, 83, 9, 0.45)'
    },
    dark: {
      name: 'Dark CAD',
      bg: '#111827',
      plotBg: '#0b0f19',
      plotStroke: '#4b5563',
      setbackStroke: '#374151',
      roomFill: '#1f2937',
      socialFill: '#243042',
      wetFill: '#182436',
      porchFill: '#161e2b',
      courtyardFill: '#122620',
      wall: '#f9fafb',
      innerWall: '#d1d5db',
      door: '#fbbf24',
      window: '#38bdf8',
      furniture: 'rgba(209, 213, 219, 0.38)',
      text: '#f9fafb',
      subText: '#9ca3af',
      accent: '#fbbf24',
      dim: '#9ca3af',
      openLine: 'rgba(251, 191, 36, 0.5)'
    }
  };

  function createRng(seed) {
    let a = (Number(seed) || 1) | 0;
    return function next() {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function formatLen(meters, unit) {
    if (unit === 'ft') return (meters * FT_PER_M).toFixed(1) + ' ft';
    return meters.toFixed(1) + ' m';
  }

  function formatDims(w, d, unit) {
    if (unit === 'ft') {
      return `${(w * FT_PER_M).toFixed(1)} × ${(d * FT_PER_M).toFixed(1)} ft`;
    }
    return `${w.toFixed(1)} × ${d.toFixed(1)} m`;
  }

  function formatArea(sqm, unit) {
    if (unit === 'ft') return Math.round(sqm * SQFT_PER_SQM) + ' sq ft';
    return sqm.toFixed(1) + ' m²';
  }

  const EXTRA_DEFS = [
    { keys: ['veranda', 'verandah', 'porch', 'patio', 'terrace'], id: 'veranda', name: 'Veranda', area: 9, zone: -1, kind: 'porch', floor: 0, maxCount: 2 },
    { keys: ['garage', 'carport'], id: 'garage', name: 'Garage', area: 18, zone: -1, kind: 'garage', floor: 0, maxCount: 2 },
    { keys: ['shop', 'storefront'], id: 'shop', name: 'Shop', area: 14, zone: -0.5, kind: 'social', floor: 0, maxCount: 2 },
    { keys: ['foyer', 'lobby', 'ante'], id: 'foyer', name: 'Foyer', area: 6, zone: 0, kind: 'social', floor: 0, maxCount: 1 },
    { keys: ['dining'], id: 'dining', name: 'Dining', area: 12, zone: 0.3, kind: 'social', floor: 0, maxCount: 1 },
    { keys: ['guest', 'visitor'], id: 'guest', name: 'Guest room', area: 12, zone: 0.6, kind: 'private', floor: 0, maxCount: 2 },
    { keys: ['office'], id: 'office', name: 'Office', area: 10, zone: 0.4, kind: 'private', floor: 0, maxCount: 2 },
    { keys: ['study', 'library'], id: 'study', name: 'Study', area: 9, zone: 0.9, kind: 'private', floor: 1, maxCount: 2 },
    { keys: ['prayer', 'mosque', 'chapel'], id: 'prayer', name: 'Prayer room', area: 7, zone: 1.0, kind: 'private', floor: 0, maxCount: 1 },
    { keys: ['pantry'], id: 'pantry', name: 'Pantry', area: 4.5, zone: 0.8, kind: 'utility', floor: 0, maxCount: 1 },
    { keys: ['store', 'storage'], id: 'store', name: 'Store', area: 5, zone: 1.1, kind: 'utility', floor: 0, maxCount: 2 },
    { keys: ['laundry', 'utility'], id: 'laundry', name: 'Laundry', area: 5, zone: 1.3, kind: 'utility', floor: 0, maxCount: 1 },
    { keys: ['closet', 'wardrobe', 'dressing'], id: 'closet', name: 'Walk-in closet', area: 5.5, zone: 1.9, kind: 'utility', floor: 1, maxCount: 1 },
    { keys: ['gym', 'fitness'], id: 'gym', name: 'Gym', area: 12, zone: 1.4, kind: 'private', floor: 1, maxCount: 1 },
    { keys: ['balcony'], id: 'balcony', name: 'Balcony', area: 7, zone: -0.8, kind: 'porch', floor: 1, maxCount: 2 }
  ];

  function extractCount(text, keyword) {
    const re = new RegExp('(\\d+)\\s+' + keyword + 's?\\b', 'i');
    const m = text.match(re);
    if (m) return parseInt(m[1], 10);
    return 1;
  }

  function parseIdeaAndRooms(input) {
    const idea = String(input.idea || '').toLowerCase();
    const beds = clamp(Math.round(Number(input.bedrooms) || 3), 1, 8);
    const baths = clamp(Math.round(Number(input.bathrooms) || 2), 1, 6);

    const wantsTwoStorey = Boolean(input.twoStorey) ||
      /\b(2[\s-]?storey|two[\s-]?storey|2[\s-]?story|two[\s-]?story|duplex|upstairs)\b/.test(idea);
    const wantsOpenPlan = input.openPlan !== false && !/\b(closed[\s-]?plan|separate kitchen)\b/.test(idea);

    const list = [
      { id: 'living', name: 'Living room', baseArea: 21, zone: 0, kind: 'social', floor: 0 },
      { id: 'kitchen', name: 'Kitchen', baseArea: 10.5, zone: 0.5, kind: 'social', floor: 0 }
    ];

    for (let i = 1; i <= beds; i++) {
      list.push({
        id: 'bed-' + i,
        name: i === 1 ? 'Main bedroom' : 'Bedroom ' + i,
        baseArea: i === 1 ? 16.5 : 12,
        zone: i === 1 ? 2.1 : 1.7 + i * 0.05,
        kind: 'private',
        floor: 1
      });
    }

    for (let i = 1; i <= baths; i++) {
      const isEnsuite = i === 1 && (baths >= 2 || /\bensuite\b/.test(idea));
      list.push({
        id: 'bath-' + i,
        name: isEnsuite ? 'Ensuite' : (i === baths && baths >= 3 ? 'Guest WC' : 'Bath ' + i),
        baseArea: isEnsuite ? 5.2 : 4.8,
        zone: isEnsuite ? 2.15 : 1.5,
        kind: 'wet',
        floor: (i === baths && baths >= 2 && wantsTwoStorey) ? 0 : 1,
        attachTo: isEnsuite ? 'bed-1' : null
      });
    }

    for (const def of EXTRA_DEFS) {
      let matchedKey = null;
      for (const k of def.keys) {
        if (new RegExp('\\b' + k + 's?\\b', 'i').test(idea)) {
          matchedKey = k;
          break;
        }
      }
      if (!matchedKey) continue;
      const count = clamp(extractCount(idea, matchedKey), 1, def.maxCount);
      for (let i = 1; i <= count; i++) {
        list.push({
          id: count > 1 ? `${def.id}-${i}` : def.id,
          name: count > 1 ? `${def.name} ${i}` : def.name,
          baseArea: def.area,
          zone: def.zone,
          kind: def.kind,
          floor: def.floor,
          attachTo: def.id === 'closet' ? 'bed-1' : (def.id === 'pantry' ? 'kitchen' : null)
        });
      }
    }

    // Apply user overrides (area adjustments and custom names)
    const overrides = input.overrides || {};
    const labels = overrides.labels || {};
    const areas = overrides.areas || {};
    list.forEach(r => {
      if (labels[r.id]) r.name = String(labels[r.id]).slice(0, 28);
      if (areas[r.id] && Number(areas[r.id]) >= 2.5) {
        r.baseArea = clamp(Number(areas[r.id]), 2.5, 80);
        r.areaLocked = true;
      }
    });

    return {
      rooms: list,
      wantsTwoStorey,
      wantsOpenPlan
    };
  }

  function applySwaps(list, swaps) {
    if (!Array.isArray(swaps) || swaps.length === 0) return list;
    const arr = list.slice();
    for (const pair of swaps) {
      if (!Array.isArray(pair) || pair.length !== 2) continue;
      const i = arr.findIndex(r => r.id === pair[0]);
      const j = arr.findIndex(r => r.id === pair[1]);
      if (i !== -1 && j !== -1 && i !== j) {
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    }
    return arr;
  }

  function chooseTopology(requested, r, maxW, maxL, roomCount, wantsOpenPlan) {
    if (requested && requested !== 'auto') return requested;
    if (maxW >= 10 && maxL >= 11 && roomCount >= 6 && r() < 0.35) return 'courtyard';
    if (wantsOpenPlan && r() < 0.65) return 'open';
    return 'corridor';
  }

  /**
   * Place a single floor's rooms into a clean geometric rectangle [0, W] x [0, L].
   * Front of house is at y = L; back is at y = 0.
   */
  function layoutFloor(floorRooms, opts) {
    const { maxW, maxL, r, topology, overrides, floorIndex, totalFloors, openPlan } = opts;
    const hall = 1.2;

    // Separate front-edge outdoor/vehicle attachments (veranda, garage, balcony)
    const veranda = floorRooms.find(rm => rm.kind === 'porch');
    const garage = floorRooms.find(rm => rm.kind === 'garage');
    const interior = floorRooms.filter(rm => rm !== veranda && rm !== garage);

    // Randomize target area slightly unless locked
    interior.forEach(rm => {
      rm.targetA = rm.areaLocked ? rm.baseArea : rm.baseArea * (0.9 + r() * 0.22);
      rm.orderKey = rm.zone + r() * 0.45;
    });

    // Keep attached rooms adjacent to their parent by matching orderKey
    interior.forEach(rm => {
      if (rm.attachTo) {
        const parent = interior.find(p => p.id === rm.attachTo);
        if (parent) rm.orderKey = parent.orderKey - 0.02;
      }
    });

    const totalInteriorArea = interior.reduce((s, rm) => s + rm.targetA, 0);
    const garageArea = garage ? garage.baseArea : 0;
    const verandaDepth = veranda ? clamp(veranda.baseArea / 4.2, 1.6, 2.5) : 0;

    // Choose building width W and length L within plot constraints
    let W = clamp(Math.sqrt((totalInteriorArea + garageArea) * 0.72) + hall, 6.4, maxW);
    if (topology === 'courtyard') W = clamp(Math.max(W, 10.2), 6.8, maxW);
    W = Math.min(maxW, Math.max(6.2, W * (0.94 + r() * 0.1)));

    const availL = maxL - verandaDepth;
    let L;
    const placed = [];
    const openLinks = []; // dashed lines for open-plan zones
    let courtyardBox = null;

    if (topology === 'courtyard' && W >= 9.6 && availL >= 9.5 && interior.length >= 5) {
      L = clamp((totalInteriorArea + garageArea) / (W - 2.2) * 1.12, 8.5, availL);
      layoutCourtyard({
        W, L, hall, interior, garage, r, overrides, placed, openLinks,
        outCourtyard: box => { courtyardBox = box; }
      });
    } else if (topology === 'open' && interior.length >= 4) {
      L = clamp((totalInteriorArea + garageArea) / (W - hall * 0.65) * 1.04, 6.5, availL);
      layoutOpenFront({ W, L, hall, interior, garage, r, overrides, placed, openLinks, openPlan });
    } else {
      L = clamp((totalInteriorArea + garageArea) / Math.max(4.5, W - hall) * 1.04, 6.5, availL);
      layoutCorridor({ W, L, hall, interior, garage, r, overrides, placed });
    }

    // Add front veranda strip if present (extending forward from y = L to L + verandaDepth)
    let frontY = L;
    if (veranda) {
      const vw = garage ? Math.max(3.0, W * 0.54) : Math.min(W, Math.max(3.6, W * 0.65));
      const vx = garage && placed.find(p => p.id === garage.id && p.x < W / 2)
        ? W - vw
        : (W - vw) / 2;
      placed.push({
        id: veranda.id,
        name: veranda.name,
        kind: 'porch',
        x: vx,
        y: L,
        w: vw,
        d: verandaDepth,
        area: vw * verandaDepth,
        isPorch: true
      });
      frontY = L + verandaDepth;
    }

    // Compute tightness / fit warnings
    let tightCount = 0;
    const minDimWarnings = [];
    placed.forEach(rm => {
      if (rm.isPorch || rm.isHall) return;
      const minSide = Math.min(rm.w, rm.d);
      const reqMin = rm.kind === 'wet' || rm.kind === 'utility' ? 1.25 : 2.15;
      if (minSide < reqMin || rm.w * rm.d < 3.0) {
        tightCount++;
        minDimWarnings.push(rm.name);
      }
    });

    // Compute doors and windows based on real geometry
    const openings = buildOpenings({
      placed, W, L, hall, topology, courtyardBox, floorIndex, totalFloors
    });

    return {
      floorIndex,
      label: totalFloors === 2 ? (floorIndex === 0 ? 'Ground Floor' : 'First Floor') : 'Floor Plan',
      W,
      L,
      totalH: frontY,
      hall,
      topology,
      rooms: placed,
      openLinks,
      courtyardBox,
      openings,
      tightCount,
      minDimWarnings
    };
  }

  function packColumnRooms(col, x, w, yBottom, yTop) {
    const totalH = yTop - yBottom;
    const sumA = col.reduce((s, rm) => s + rm.targetA, 0) || 1;
    let y = yTop;
    const out = [];
    col.forEach((rm, idx) => {
      const d = idx === col.length - 1 ? (y - yBottom) : (rm.targetA / sumA) * totalH;
      y -= d;
      out.push({
        id: rm.id,
        name: rm.name,
        kind: rm.kind,
        attachTo: rm.attachTo || null,
        x,
        y,
        w,
        d,
        area: w * d
      });
    });
    return out;
  }

  function layoutCorridor({ W, L, hall, interior, garage, r, overrides, placed }) {
    const share = 0.44 + r() * 0.12;
    const widths = [(W - hall) * share, (W - hall) * (1 - share)];
    const sorted = interior.slice().sort((a, b) => a.orderKey - b.orderKey);

    const cols = [[], []];
    const sums = [0, 0];

    // Assign Living/Kitchen/Garage side thoughtfully
    sorted.forEach(rm => {
      let side = sums[0] / widths[0] <= sums[1] / widths[1] ? 0 : 1;
      if (rm.attachTo) {
        const pIdx = cols[0].some(c => c.id === rm.attachTo) ? 0 : (cols[1].some(c => c.id === rm.attachTo) ? 1 : side);
        side = pIdx;
      }
      cols[side].push(rm);
      sums[side] += rm.targetA;
    });

    if (garage) {
      const gSide = sums[0] <= sums[1] ? 0 : 1;
      cols[gSide].unshift({ ...garage, targetA: garage.baseArea });
      sums[gSide] += garage.baseArea;
    }

    if (r() < 0.5) {
      cols.reverse();
      widths.reverse();
    }

    // Apply any user room swaps across columns
    if (overrides && Array.isArray(overrides.swaps) && overrides.swaps.length) {
      const flat = cols[0].concat(cols[1]);
      const swapped = applySwaps(flat, overrides.swaps);
      cols[0] = swapped.slice(0, cols[0].length);
      cols[1] = swapped.slice(cols[0].length);
    }

    // Central hall strip
    placed.push({
      id: 'hall',
      name: 'Hall',
      kind: 'hall',
      isHall: true,
      x: widths[0],
      y: 0,
      w: hall,
      d: L,
      area: hall * L
    });

    packColumnRooms(cols[0], 0, widths[0], 0, L).forEach(p => placed.push(p));
    packColumnRooms(cols[1], widths[0] + hall, widths[1], 0, L).forEach(p => placed.push(p));
  }

  function layoutOpenFront({ W, L, hall, interior, garage, r, overrides, placed, openLinks, openPlan }) {
    // Front social rooms: living, dining, kitchen, foyer, shop
    const socialIds = new Set(['living', 'dining', 'kitchen', 'foyer']);
    const frontRooms = interior.filter(rm => socialIds.has(rm.id));
    const rearRooms = interior.filter(rm => !socialIds.has(rm.id));

    if (rearRooms.length < 2 || frontRooms.length === 0) {
      return layoutOpenFront({ W, L, hall, interior, garage, r, overrides, placed, openLinks });
    }

    if (rearRooms.length < 2) {
      return layoutCorridor({ W, L, hall, interior, garage, r, overrides, placed });
    }

    const frontTargetA = frontRooms.reduce((s, rm) => s + rm.targetA, 0) + (garage ? garage.baseArea : 0);
    const rearTargetA = rearRooms.reduce((s, rm) => s + rm.targetA, 0);
    const totalA = frontTargetA + rearTargetA || 1;

    const frontD = clamp((frontTargetA / totalA) * L, 3.2, Math.max(3.4, L - 3.0));
    const rearD = L - frontD;
    const splitY = rearD; // front zone is [splitY, L], rear zone is [0, splitY]

    // Place front zone
    let fx = 0;
    let fw = W;
    if (garage) {
      const gw = clamp(garage.baseArea / frontD, 2.8, Math.min(4.0, W * 0.44));
      const gOnLeft = r() < 0.5;
      placed.push({
        id: garage.id,
        name: garage.name,
        kind: 'garage',
        x: gOnLeft ? 0 : W - gw,
        y: splitY,
        w: gw,
        d: frontD,
        area: gw * frontD
      });
      if (gOnLeft) fx = gw;
      fw = W - gw;
    }

    // Order social rooms nicely left-to-right: Living, Dining, Kitchen (or reversed)
    const orderedFront = frontRooms.slice().sort((a, b) => a.zone - b.zone);
    if (r() < 0.5) orderedFront.reverse();
    const fSum = orderedFront.reduce((s, rm) => s + rm.targetA, 0) || 1;
    let curX = fx;
    orderedFront.forEach((rm, idx) => {
      const rw = idx === orderedFront.length - 1 ? (fx + fw - curX) : (rm.targetA / fSum) * fw;
      placed.push({
        id: rm.id,
        name: rm.name,
        kind: rm.kind,
        x: curX,
        y: splitY,
        w: rw,
        d: frontD,
        area: rw * frontD,
        openPlan: openPlan !== false
      });
      if (idx > 0 && openPlan !== false) {
        openLinks.push({ x1: curX, y1: splitY + 0.35, x2: curX, y2: L - 0.35 });
      }
      curX += rw;
    });

    // Place rear private wing with central corridor
    const share = 0.45 + r() * 0.1;
    const widths = [(W - hall) * share, (W - hall) * (1 - share)];
    const cols = [[], []];
    const sums = [0, 0];
    rearRooms.sort((a, b) => a.orderKey - b.orderKey).forEach(rm => {
      let side = sums[0] / widths[0] <= sums[1] / widths[1] ? 0 : 1;
      if (rm.attachTo) {
        if (cols[0].some(c => c.id === rm.attachTo)) side = 0;
        else if (cols[1].some(c => c.id === rm.attachTo)) side = 1;
      }
      cols[side].push(rm);
      sums[side] += rm.targetA;
    });

    if (overrides && Array.isArray(overrides.swaps) && overrides.swaps.length) {
      const allRear = cols[0].concat(cols[1]);
      const swapped = applySwaps(allRear, overrides.swaps);
      cols[0] = swapped.slice(0, cols[0].length);
      cols[1] = swapped.slice(cols[0].length);
    }

    placed.push({
      id: 'hall',
      name: 'Hallway',
      kind: 'hall',
      isHall: true,
      x: widths[0],
      y: 0,
      w: hall,
      d: rearD,
      area: hall * rearD
    });

    // Open arch from social front into rear hallway
    openLinks.push({ x1: widths[0] + 0.1, y1: splitY, x2: widths[0] + hall - 0.1, y2: splitY });

    packColumnRooms(cols[0], 0, widths[0], 0, splitY).forEach(p => placed.push(p));
    packColumnRooms(cols[1], widths[0] + hall, widths[1], 0, splitY).forEach(p => placed.push(p));
  }

  function layoutCourtyard({ W, L, hall, interior, garage, r, overrides, placed, openLinks, outCourtyard }) {
    const socialIds = new Set(['living', 'dining', 'kitchen', 'foyer']);
    const frontRooms = interior.filter(rm => socialIds.has(rm.id));
    const rearRooms = interior.filter(rm => !socialIds.has(rm.id));

    if (rearRooms.length < 2 || frontRooms.length === 0) {
      return layoutOpenFront({ W, L, hall, interior, garage, r, overrides, placed, openLinks });
    }

    const frontD = clamp(L * 0.34, 3.2, L * 0.45);
    const splitY = L - frontD;
    const courtW = clamp(W * 0.24, 2.4, 3.6);
    const wingW = (W - courtW) / 2;

    // Front social strip (plus optional garage on one end)
    let fx = 0;
    let fw = W;
    if (garage) {
      const gw = clamp(garage.baseArea / frontD, 2.8, Math.min(3.8, W * 0.38));
      placed.push({
        id: garage.id,
        name: garage.name,
        kind: 'garage',
        x: 0,
        y: splitY,
        w: gw,
        d: frontD,
        area: gw * frontD
      });
      fx = gw;
      fw = W - gw;
    }

    const orderedFront = frontRooms.slice().sort((a, b) => a.zone - b.zone);
    const fSum = orderedFront.reduce((s, rm) => s + rm.targetA, 0) || 1;
    let curX = fx;
    orderedFront.forEach((rm, idx) => {
      const rw = idx === orderedFront.length - 1 ? (fx + fw - curX) : (rm.targetA / fSum) * fw;
      placed.push({
        id: rm.id,
        name: rm.name,
        kind: rm.kind,
        x: curX,
        y: splitY,
        w: rw,
        d: frontD,
        area: rw * frontD,
        openPlan: true
      });
      if (idx > 0) openLinks.push({ x1: curX, y1: splitY + 0.3, x2: curX, y2: L - 0.3 });
      curX += rw;
    });

    // Gallery hall running across the top of the courtyard
    const galleryD = hall;
    const wingsTopY = splitY - galleryD;
    placed.push({
      id: 'hall',
      name: 'Gallery Hall',
      kind: 'hall',
      isHall: true,
      x: wingW,
      y: wingsTopY,
      w: courtW,
      d: galleryD,
      area: courtW * galleryD
    });
    openLinks.push({ x1: wingW + 0.1, y1: splitY, x2: wingW + courtW - 0.1, y2: splitY });

    // Courtyard open space in center-rear
    const cBox = {
      id: 'courtyard',
      name: 'Courtyard',
      x: wingW,
      y: 0,
      w: courtW,
      d: wingsTopY
    };
    outCourtyard(cBox);

    // Split rear rooms between left and right wings
    const cols = [[], []];
    const sums = [0, 0];
    rearRooms.sort((a, b) => a.orderKey - b.orderKey).forEach(rm => {
      let side = sums[0] <= sums[1] ? 0 : 1;
      if (rm.attachTo) {
        if (cols[0].some(c => c.id === rm.attachTo)) side = 0;
        else if (cols[1].some(c => c.id === rm.attachTo)) side = 1;
      }
      cols[side].push(rm);
      sums[side] += rm.targetA;
    });

    if (overrides && Array.isArray(overrides.swaps) && overrides.swaps.length) {
      const swapped = applySwaps(cols[0].concat(cols[1]), overrides.swaps);
      cols[0] = swapped.slice(0, cols[0].length);
      cols[1] = swapped.slice(cols[0].length);
    }

    // Note: in courtyard mode, each wing has a small internal 1.0m passage along the courtyard edge if >2 rooms
    if (cols[0].length > 0) packColumnRooms(cols[0], 0, wingW, 0, splitY).forEach(p => placed.push(p));
    if (cols[1].length > 0) packColumnRooms(cols[1], wingW + courtW, wingW, 0, splitY).forEach(p => placed.push(p));
  }

  function approxEq(a, b) {
    return Math.abs(a - b) < 0.06;
  }

  function overlapRange(a1, a2, b1, b2) {
    const lo = Math.max(a1, b1);
    const hi = Math.min(a2, b2);
    return hi - lo > 0.45 ? [lo, hi] : null;
  }

  function buildOpenings({ placed, W, L, courtyardBox, floorIndex }) {
    const doors = [];
    const windows = [];
    const hall = placed.find(r => r.isHall);
    const porch = placed.find(r => r.isPorch);

    // 1. Main Entrance Door (Ground Floor only)
    if (floorIndex === 0) {
      let entryX = W / 2;
      if (hall && approxEq(hall.y + hall.d, L)) {
        entryX = hall.x + hall.w / 2;
      } else {
        const frontRoom = placed.find(r => !r.isHall && !r.isPorch && r.kind !== 'garage' && approxEq(r.y + r.d, L));
        if (frontRoom) entryX = frontRoom.x + frontRoom.w * 0.5;
      }
      doors.push({ x: entryX, y: L, side: 'bottom', width: 1.0, isMain: true, swingDir: -1 });
    }

    // 2. Interior Doors
    const enclosed = placed.filter(r => !r.isHall && !r.isPorch);
    enclosed.forEach(rm => {
      if (rm.kind === 'garage') {
        // Wide garage shutter on front wall
        const gw = Math.min(2.8, rm.w * 0.72);
        doors.push({ x: rm.x + rm.w / 2, y: rm.y + rm.d, side: 'bottom', width: gw, isGarage: true });
      }

      // Open-plan social rooms don't need hallway doors if they already share open archways
      if (rm.openPlan) return;

      // Try connecting attached room (Ensuite / Closet / Pantry) directly to its parent
      if (rm.attachTo) {
        const parent = enclosed.find(p => p.id === rm.attachTo);
        if (parent) {
          const d = findSharedWallDoor(rm, parent, 0.78);
          if (d) { doors.push(d); return; }
        }
      }

      // Try connecting to hall first
      if (hall) {
        const d = findSharedWallDoor(rm, hall, rm.kind === 'wet' ? 0.75 : 0.85);
        if (d) { doors.push(d); return; }
      }

      // Fallback: connect to any adjacent non-garage room (useful in courtyard wings)
      for (const other of enclosed) {
        if (other === rm || other.kind === 'garage') continue;
        const d = findSharedWallDoor(rm, other, 0.8);
        if (d) { doors.push(d); return; }
      }
    });

    // 3. Exterior Windows
    enclosed.forEach(rm => {
      if (rm.id === 'closet' || rm.id === 'pantry') return; // interior utility
      const isWet = rm.kind === 'wet' || rm.kind === 'utility';
      const candidates = [];

      if (approxEq(rm.x, 0)) {
        candidates.push({ side: 'left', len: rm.d, x: 0, y: rm.y + rm.d / 2 });
      }
      if (approxEq(rm.x + rm.w, W)) {
        candidates.push({ side: 'right', len: rm.d, x: W, y: rm.y + rm.d / 2 });
      }
      if (approxEq(rm.y, 0)) {
        candidates.push({ side: 'top', len: rm.w, x: rm.x + rm.w / 2, y: 0 });
      }
      if (approxEq(rm.y + rm.d, L) && rm.kind !== 'garage') {
        const touchesPorch = porch && overlapRange(rm.x, rm.x + rm.w, porch.x, porch.x + porch.w);
        if (!touchesPorch) {
          candidates.push({ side: 'bottom', len: rm.w, x: rm.x + rm.w / 2, y: L });
        }
      }
      if (courtyardBox) {
        if (approxEq(rm.x + rm.w, courtyardBox.x) && overlapRange(rm.y, rm.y + rm.d, courtyardBox.y, courtyardBox.y + courtyardBox.d)) {
          candidates.push({ side: 'right', len: rm.d, x: rm.x + rm.w, y: rm.y + rm.d / 2 });
        }
        if (approxEq(rm.x, courtyardBox.x + courtyardBox.w) && overlapRange(rm.y, rm.y + rm.d, courtyardBox.y, courtyardBox.y + courtyardBox.d)) {
          candidates.push({ side: 'left', len: rm.d, x: rm.x, y: rm.y + rm.d / 2 });
        }
      }

      if (candidates.length === 0) return;
      candidates.sort((a, b) => b.len - a.len);
      const best = candidates[0];
      const maxWin = isWet ? 0.75 : 1.65;
      const winLen = clamp(best.len * (isWet ? 0.38 : 0.52), 0.55, Math.min(maxWin, best.len - 0.35));
      if (winLen >= 0.45) {
        windows.push({ ...best, width: winLen, isWet });
      }
    });

    return { doors, windows };
  }

  function findSharedWallDoor(a, b, doorW) {
    // Vertical shared wall
    if (approxEq(a.x + a.w, b.x) || approxEq(b.x + b.w, a.x)) {
      const ov = overlapRange(a.y, a.y + a.d, b.y, b.y + b.d);
      if (ov) {
        const wallX = approxEq(a.x + a.w, b.x) ? b.x : a.x;
        const span = ov[1] - ov[0];
        const w = Math.min(doorW, span * 0.72);
        return { x: wallX, y: (ov[0] + ov[1]) / 2, side: 'vertical', width: w, swingDir: wallX === a.x ? 1 : -1 };
      }
    }
    // Horizontal shared wall
    if (approxEq(a.y + a.d, b.y) || approxEq(b.y + b.d, a.y)) {
      const ov = overlapRange(a.x, a.x + a.w, b.x, b.x + b.w);
      if (ov) {
        const wallY = approxEq(a.y + a.d, b.y) ? b.y : a.y;
        const span = ov[1] - ov[0];
        const w = Math.min(doorW, span * 0.72);
        return { x: (ov[0] + ov[1]) / 2, y: wallY, side: 'horizontal', width: w, swingDir: wallY === a.y ? 1 : -1 };
      }
    }
    return null;
  }

  function renderFurniture(rm, theme) {
    const cx = rm.x + rm.w / 2;
    const cy = rm.y + rm.d / 2;
    const f = theme.furniture;
    const sw = 0.05;
    let out = '';

    if (rm.id.startsWith('bed-') || rm.id.startsWith('guest')) {
      const bw = clamp(rm.w * 0.52, 1.35, 1.85);
      const bd = clamp(rm.d * 0.55, 1.75, 2.05);
      const bx = cx - bw / 2;
      const by = rm.y + 0.18;
      if (rm.w > bw + 0.4 && rm.d > bd + 0.5) {
        out += `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${bw.toFixed(2)}" height="${bd.toFixed(2)}" rx="0.08" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
        // Pillows
        const pw = (bw - 0.24) / 2;
        out += `<rect x="${(bx + 0.08).toFixed(2)}" y="${(by + 0.08).toFixed(2)}" width="${pw.toFixed(2)}" height="0.34" rx="0.06" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
        out += `<rect x="${(bx + 0.16 + pw).toFixed(2)}" y="${(by + 0.08).toFixed(2)}" width="${pw.toFixed(2)}" height="0.34" rx="0.06" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
      }
    } else if (rm.id === 'living') {
      const swa = clamp(rm.w * 0.55, 1.6, 2.5);
      const sd = 0.78;
      if (rm.w > swa + 0.5 && rm.d > 2.2) {
        const sx = cx - swa / 2;
        const sy = rm.y + 0.22;
        out += `<rect x="${sx.toFixed(2)}" y="${sy.toFixed(2)}" width="${swa.toFixed(2)}" height="${sd}" rx="0.1" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
        out += `<rect x="${(cx - swa * 0.28).toFixed(2)}" y="${(sy + sd + 0.28).toFixed(2)}" width="${(swa * 0.56).toFixed(2)}" height="0.55" rx="0.06" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
      }
    } else if (rm.id === 'dining') {
      const tw = clamp(rm.w * 0.48, 1.0, 1.8);
      const td = clamp(rm.d * 0.42, 0.85, 1.3);
      if (rm.w > tw + 0.6 && rm.d > td + 0.6) {
        out += `<rect x="${(cx - tw / 2).toFixed(2)}" y="${(cy - td / 2).toFixed(2)}" width="${tw.toFixed(2)}" height="${td.toFixed(2)}" rx="0.06" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
      }
    } else if (rm.id === 'kitchen') {
      const cd = 0.6;
      if (rm.w > 1.8 && rm.d > 1.8) {
        out += `<rect x="${(rm.x + 0.1).toFixed(2)}" y="${(rm.y + 0.1).toFixed(2)}" width="${(rm.w - 0.2).toFixed(2)}" height="${cd}" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
        // Sink & burner circles
        out += `<circle cx="${(rm.x + rm.w * 0.3).toFixed(2)}" cy="${(rm.y + 0.4).toFixed(2)}" r="0.15" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
        out += `<circle cx="${(rm.x + rm.w * 0.7).toFixed(2)}" cy="${(rm.y + 0.35).toFixed(2)}" r="0.1" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
        out += `<circle cx="${(rm.x + rm.w * 0.8).toFixed(2)}" cy="${(rm.y + 0.35).toFixed(2)}" r="0.1" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
      }
    } else if (rm.kind === 'wet') {
      if (rm.w > 1.3 && rm.d > 1.3) {
        // Toilet & shower box
        out += `<ellipse cx="${(rm.x + 0.38).toFixed(2)}" cy="${(rm.y + 0.42).toFixed(2)}" rx="0.18" ry="0.24" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
        out += `<rect x="${(rm.x + rm.w - 0.85).toFixed(2)}" y="${(rm.y + 0.12).toFixed(2)}" width="0.72" height="0.72" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
      }
    } else if (rm.kind === 'garage') {
      const cw = clamp(rm.w * 0.62, 1.7, 2.0);
      const cd = clamp(rm.d * 0.72, 3.2, 4.4);
      if (rm.w > cw + 0.3 && rm.d > cd + 0.3) {
        out += `<rect x="${(cx - cw / 2).toFixed(2)}" y="${(cy - cd / 2).toFixed(2)}" width="${cw.toFixed(2)}" height="${cd.toFixed(2)}" rx="0.28" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
      }
    } else if (rm.id === 'stairs') {
      const steps = 8;
      for (let i = 1; i < steps; i++) {
        const sy = rm.y + (rm.d * i) / steps;
        out += `<line x1="${rm.x.toFixed(2)}" y1="${sy.toFixed(2)}" x2="${(rm.x + rm.w).toFixed(2)}" y2="${sy.toFixed(2)}" stroke="${f}" stroke-width="${sw}"/>`;
      }
      out += `<line x1="${cx.toFixed(2)}" y1="${(rm.y + rm.d - 0.25).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(rm.y + 0.25).toFixed(2)}" stroke="${theme.accent}" stroke-width="0.06"/>`;
    } else if (rm.id === 'study' || rm.id === 'office') {
      if (rm.w > 1.8 && rm.d > 1.8) {
        const dw = Math.min(1.4, rm.w * 0.55);
        out += `<rect x="${(cx - dw / 2).toFixed(2)}" y="${(rm.y + 0.15).toFixed(2)}" width="${dw.toFixed(2)}" height="0.6" fill="none" stroke="${f}" stroke-width="${sw}"/>`;
      }
    }
    return out;
  }

  function renderDoor(door, theme) {
    const w = door.width;
    if (door.isGarage) {
      const x1 = door.x - w / 2;
      const x2 = door.x + w / 2;
      return `<line x1="${x1.toFixed(2)}" y1="${door.y.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${door.y.toFixed(2)}" stroke="${theme.bg}" stroke-width="0.24"/>` +
        `<line x1="${x1.toFixed(2)}" y1="${door.y.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${door.y.toFixed(2)}" stroke="${theme.door}" stroke-width="0.14" stroke-dasharray="0.22 0.12"/>`;
    }

    const r = Math.min(0.85, w);
    if (door.side === 'vertical') {
      const y1 = door.y - w / 2;
      const y2 = door.y + w / 2;
      const dir = door.swingDir || 1;
      const hx = door.x;
      const lx = hx + dir * r;
      const sweep = dir > 0 ? 1 : 0;
      return `<line x1="${hx.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${hx.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${theme.bg}" stroke-width="0.2"/>` +
        `<line x1="${hx.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${lx.toFixed(2)}" y2="${y1.toFixed(2)}" stroke="${theme.door}" stroke-width="0.07"/>` +
        `<path d="M ${lx.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 ${sweep} ${hx.toFixed(2)} ${(y1 + r).toFixed(2)}" fill="none" stroke="${theme.door}" stroke-width="0.05" stroke-dasharray="0.12 0.08"/>`;
    }

    // Horizontal or bottom main door
    const x1 = door.x - w / 2;
    const x2 = door.x + w / 2;
    const dir = door.swingDir || -1;
    const hy = door.y;
    const ly = hy + dir * r;
    const sweep = dir > 0 ? 0 : 1;
    return `<line x1="${x1.toFixed(2)}" y1="${hy.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${hy.toFixed(2)}" stroke="${theme.bg}" stroke-width="${door.isMain ? 0.26 : 0.2}"/>` +
      `<line x1="${x1.toFixed(2)}" y1="${hy.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${ly.toFixed(2)}" stroke="${theme.door}" stroke-width="0.08"/>` +
      `<path d="M ${x1.toFixed(2)} ${ly.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 ${sweep} ${(x1 + r).toFixed(2)} ${hy.toFixed(2)}" fill="none" stroke="${theme.door}" stroke-width="0.05" stroke-dasharray="0.12 0.08"/>`;
  }

  function renderWindow(win, theme) {
    const hw = win.width / 2;
    const horiz = win.side === 'top' || win.side === 'bottom';
    if (horiz) {
      const x1 = win.x - hw;
      const x2 = win.x + hw;
      return `<line x1="${x1.toFixed(2)}" y1="${win.y.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${win.y.toFixed(2)}" stroke="${theme.bg}" stroke-width="0.22"/>` +
        `<line x1="${x1.toFixed(2)}" y1="${(win.y - 0.05).toFixed(2)}" x2="${x2.toFixed(2)}" y2="${(win.y - 0.05).toFixed(2)}" stroke="${theme.window}" stroke-width="0.06"/>` +
        `<line x1="${x1.toFixed(2)}" y1="${(win.y + 0.05).toFixed(2)}" x2="${x2.toFixed(2)}" y2="${(win.y + 0.05).toFixed(2)}" stroke="${theme.window}" stroke-width="0.06"/>`;
    }
    const y1 = win.y - hw;
    const y2 = win.y + hw;
    return `<line x1="${win.x.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${win.x.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${theme.bg}" stroke-width="0.22"/>` +
      `<line x1="${(win.x - 0.05).toFixed(2)}" y1="${y1.toFixed(2)}" x2="${(win.x - 0.05).toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${theme.window}" stroke-width="0.06"/>` +
      `<line x1="${(win.x + 0.05).toFixed(2)}" y1="${y1.toFixed(2)}" x2="${(win.x + 0.05).toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${theme.window}" stroke-width="0.06"/>`;
  }

  function renderDimensionLine(x1, y1, x2, y2, label, theme, offsetSide) {
    const horiz = approxEq(y1, y2);
    const tx = (x1 + x2) / 2;
    const ty = (y1 + y2) / 2;
    let out = `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${theme.dim}" stroke-width="0.05"/>`;
    if (horiz) {
      out += `<line x1="${x1.toFixed(2)}" y1="${(y1 - 0.2).toFixed(2)}" x2="${x1.toFixed(2)}" y2="${(y1 + 0.2).toFixed(2)}" stroke="${theme.dim}" stroke-width="0.05"/>`;
      out += `<line x1="${x2.toFixed(2)}" y1="${(y2 - 0.2).toFixed(2)}" x2="${x2.toFixed(2)}" y2="${(y2 + 0.2).toFixed(2)}" stroke="${theme.dim}" stroke-width="0.05"/>`;
      out += `<text x="${tx.toFixed(2)}" y="${(ty + (offsetSide === 'bottom' ? 0.55 : -0.25)).toFixed(2)}" fill="${theme.dim}" font-size="0.45" text-anchor="middle">${escapeXml(label)}</text>`;
    } else {
      out += `<line x1="${(x1 - 0.2).toFixed(2)}" y1="${y1.toFixed(2)}" x2="${(x1 + 0.2).toFixed(2)}" y2="${y1.toFixed(2)}" stroke="${theme.dim}" stroke-width="0.05"/>`;
      out += `<line x1="${(x2 - 0.2).toFixed(2)}" y1="${y2.toFixed(2)}" x2="${(x2 + 0.2).toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${theme.dim}" stroke-width="0.05"/>`;
      const lx = tx + (offsetSide === 'left' ? -0.35 : 0.35);
      out += `<text x="${lx.toFixed(2)}" y="${ty.toFixed(2)}" fill="${theme.dim}" font-size="0.45" text-anchor="middle" transform="rotate(-90 ${lx.toFixed(2)} ${ty.toFixed(2)})">${escapeXml(label)}</text>`;
    }
    return out;
  }

  function renderFloorGroup(floor, opts) {
    const { ox, oy, pw, pl, gap, theme, unit, showPlot, showFurniture, showDims, selectedRoomId } = opts;
    let g = `<g transform="translate(${ox.toFixed(2)}, ${oy.toFixed(2)})">`;

    const houseOx = Math.max(0, (pw - floor.W) / 2);
    const houseOy = Math.max(0, (pl - floor.totalH) / 2);

    if (showPlot && floor.floorIndex === 0) {
      g += `<rect x="0" y="0" width="${pw.toFixed(2)}" height="${pl.toFixed(2)}" fill="${theme.plotBg}" stroke="${theme.plotStroke}" stroke-width="0.1" stroke-dasharray="0.4 0.25"/>`;
      if (gap > 0) {
        g += `<rect x="${gap.toFixed(2)}" y="${gap.toFixed(2)}" width="${Math.max(0, pw - 2 * gap).toFixed(2)}" height="${Math.max(0, pl - 2 * gap).toFixed(2)}" fill="none" stroke="${theme.setbackStroke}" stroke-width="0.06" stroke-dasharray="0.2 0.2"/>`;
      }
      if (showDims) {
        g += renderDimensionLine(0, -0.55, pw, -0.55, `Plot ${formatLen(pw, unit)}`, theme, 'top');
        g += renderDimensionLine(-0.55, 0, -0.55, pl, `Plot ${formatLen(pl, unit)}`, theme, 'left');
      }
    }

    // Floor title above building
    const titleX = (showPlot && floor.floorIndex === 0) ? pw / 2 : floor.W / 2;
    const titleY = (showPlot && floor.floorIndex === 0) ? -1.15 : -0.75;
    if (opts.totalFloors > 1) {
      g += `<text x="${titleX.toFixed(2)}" y="${titleY.toFixed(2)}" fill="${theme.accent}" font-size="0.62" font-weight="700" text-anchor="middle">${escapeXml(floor.label)}</text>`;
    }

    const bx = (showPlot && floor.floorIndex === 0) ? houseOx : 0;
    const by = (showPlot && floor.floorIndex === 0) ? houseOy : 0;
    g += `<g transform="translate(${bx.toFixed(2)}, ${by.toFixed(2)})">`;

    // Courtyard fill if present
    if (floor.courtyardBox) {
      const c = floor.courtyardBox;
      g += `<rect x="${c.x.toFixed(2)}" y="${c.y.toFixed(2)}" width="${c.w.toFixed(2)}" height="${c.d.toFixed(2)}" fill="${theme.courtyardFill}" stroke="${theme.innerWall}" stroke-width="0.1"/>`;
      g += `<text x="${(c.x + c.w / 2).toFixed(2)}" y="${(c.y + c.d / 2).toFixed(2)}" fill="${theme.subText}" font-size="0.38" text-anchor="middle">${escapeXml(c.name)}</text>`;
    }

    // Rooms
    floor.rooms.forEach(rm => {
      let fill = theme.roomFill;
      if (rm.kind === 'social') fill = theme.socialFill;
      else if (rm.kind === 'wet') fill = theme.wetFill;
      else if (rm.isPorch) fill = theme.porchFill;
      else if (rm.isHall) fill = theme.roomFill;

      const isSelected = selectedRoomId && selectedRoomId === rm.id;
      const stroke = isSelected ? theme.accent : (rm.isPorch ? theme.innerWall : theme.innerWall);
      const dash = rm.isPorch ? ' stroke-dasharray="0.28 0.16"' : '';
      const sw = isSelected ? 0.22 : (rm.isHall ? 0.08 : 0.12);

      g += `<g class="fp-room" data-room-id="${escapeXml(rm.id)}" data-floor="${floor.floorIndex}" style="cursor:pointer">`;
      g += `<rect x="${rm.x.toFixed(2)}" y="${rm.y.toFixed(2)}" width="${rm.w.toFixed(2)}" height="${rm.d.toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash}/>`;

      if (showFurniture && !rm.isHall && !rm.isPorch) {
        g += renderFurniture(rm, theme);
      }

      if (!rm.isHall) {
        const fs = clamp(Math.min(0.46, rm.w / 7.5, rm.d / 3.4), 0.24, 0.46);
        const cx = rm.x + rm.w / 2;
        const cy = rm.y + rm.d / 2;
        g += `<text x="${cx.toFixed(2)}" y="${(cy - fs * 0.15).toFixed(2)}" fill="${theme.text}" font-size="${fs.toFixed(2)}" font-weight="600" text-anchor="middle">${escapeXml(rm.name)}</text>`;
        g += `<text x="${cx.toFixed(2)}" y="${(cy + fs * 1.05).toFixed(2)}" fill="${theme.subText}" font-size="${(fs * 0.82).toFixed(2)}" text-anchor="middle">${escapeXml(formatDims(rm.w, rm.d, unit))}</text>`;
      }
      g += `</g>`;
    });

    // Open-plan archway dashed dividers
    floor.openLinks.forEach(ln => {
      g += `<line x1="${ln.x1.toFixed(2)}" y1="${ln.y1.toFixed(2)}" x2="${ln.x2.toFixed(2)}" y2="${ln.y2.toFixed(2)}" stroke="${theme.bg}" stroke-width="0.16"/>`;
      g += `<line x1="${ln.x1.toFixed(2)}" y1="${ln.y1.toFixed(2)}" x2="${ln.x2.toFixed(2)}" y2="${ln.y2.toFixed(2)}" stroke="${theme.openLine}" stroke-width="0.06" stroke-dasharray="0.2 0.16"/>`;
    });

    // Thick exterior perimeter walls (around main enclosed footprint)
    g += `<rect x="0" y="0" width="${floor.W.toFixed(2)}" height="${floor.L.toFixed(2)}" fill="none" stroke="${theme.wall}" stroke-width="0.22"/>`;

    // Doors and windows
    floor.openings.windows.forEach(w => { g += renderWindow(w, theme); });
    floor.openings.doors.forEach(d => { g += renderDoor(d, theme); });

    // Entrance label on ground floor
    if (floor.floorIndex === 0) {
      const mainDoor = floor.openings.doors.find(d => d.isMain);
      const ex = mainDoor ? mainDoor.x : floor.W / 2;
      g += `<text x="${ex.toFixed(2)}" y="${(floor.totalH + 0.68).toFixed(2)}" fill="${theme.accent}" font-size="0.45" font-weight="700" text-anchor="middle">ENTRANCE</text>`;
    }

    // House exterior dimension lines
    if (showDims) {
      g += renderDimensionLine(0, floor.totalH + 1.15, floor.W, floor.totalH + 1.15, formatLen(floor.W, unit), theme, 'bottom');
      g += renderDimensionLine(floor.W + 0.55, 0, floor.W + 0.55, floor.L, formatLen(floor.L, unit), theme, 'right');
    }

    g += `</g></g>`;
    return g;
  }

  function generatePlan(rawInput) {
    const input = rawInput || {};
    const pw = Number(input.plotWidth);
    const pl = Number(input.plotLength);
    const gap = Math.max(0, Number(input.setback) || 0);
    const seed = Number(input.seed) || 1;
    const unit = input.unit === 'ft' ? 'ft' : 'm';
    const theme = THEMES[input.theme] || THEMES.blueprint;
    const showPlot = input.showPlot !== false;
    const showFurniture = input.showFurniture !== false;
    const showDims = input.showDims !== false;

    if (!Number.isFinite(pw) || !Number.isFinite(pl) || pw <= 0 || pl <= 0) {
      return { error: 'Enter positive numbers for plot width and length.' };
    }

    const maxW = Math.min(pw - 2 * gap, 18);
    const maxL = Math.min(pl - 2 * gap, 28);
    if (maxW < 6 || maxL < 6) {
      return {
        error: `Buildable footprint is ${maxW.toFixed(1)} × ${maxL.toFixed(1)} m. Increase plot size or reduce the setback.`
      };
    }

    const r = createRng(seed);
    const parsed = parseIdeaAndRooms(input);
    const topology = chooseTopology(input.topology, r, maxW, maxL, parsed.rooms.length, parsed.wantsOpenPlan);

    const floors = [];
    if (parsed.wantsTwoStorey) {
      const groundRooms = parsed.rooms.filter(rm => rm.floor === 0);
      const firstRooms = parsed.rooms.filter(rm => rm.floor === 1);
      // Add staircase to both floors
      groundRooms.push({ id: 'stairs', name: 'Stairs', baseArea: 7.5, zone: 1.2, kind: 'utility', floor: 0 });
      firstRooms.unshift({ id: 'stairs', name: 'Stairs', baseArea: 7.5, zone: 0, kind: 'utility', floor: 1 });

      const gFloor = layoutFloor(groundRooms, {
        maxW, maxL, r, topology: topology === 'courtyard' ? 'open' : topology,
        overrides: input.overrides, floorIndex: 0, totalFloors: 2, openPlan: parsed.wantsOpenPlan
      });
      // Match first floor footprint to ground floor main footprint
      const fFloor = layoutFloor(firstRooms, {
        maxW: gFloor.W, maxL: gFloor.L, r, topology: 'corridor',
        overrides: input.overrides, floorIndex: 1, totalFloors: 2, openPlan: false
      });
      floors.push(gFloor, fFloor);
    } else {
      floors.push(layoutFloor(parsed.rooms, {
        maxW, maxL, r, topology,
        overrides: input.overrides, floorIndex: 0, totalFloors: 1, openPlan: parsed.wantsOpenPlan
      }));
    }

    // Compose SVG canvas bounds
    const pad = 2.0;
    const f0 = floors[0];
    const f0W = showPlot ? Math.max(pw, f0.W) : f0.W;
    const f0H = showPlot ? Math.max(pl, f0.totalH) : f0.totalH;

    let totalW = f0W + pad * 2;
    let totalH = f0H + pad * 2 + 1.4;
    const floorPositions = [{ ox: pad, oy: pad + 0.8 }];

    if (floors.length > 1) {
      const f1 = floors[1];
      const gapBetween = 2.4;
      floorPositions.push({ ox: pad + f0W + gapBetween, oy: pad + 0.8 });
      totalW = pad * 2 + f0W + gapBetween + f1.W;
      totalH = Math.max(totalH, f1.totalH + pad * 2 + 1.8);
    }

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW.toFixed(2)} ${totalH.toFixed(2)}" font-family="system-ui, -apple-system, sans-serif">`;
    svg += `<rect x="0" y="0" width="${totalW.toFixed(2)}" height="${totalH.toFixed(2)}" fill="${theme.bg}"/>`;

    floors.forEach((fl, idx) => {
      svg += renderFloorGroup(fl, {
        ox: floorPositions[idx].ox,
        oy: floorPositions[idx].oy,
        pw,
        pl,
        gap,
        theme,
        unit,
        showPlot,
        showFurniture,
        showDims,
        totalFloors: floors.length,
        selectedRoomId: input.selectedRoomId || null
      });
    });

    // North Arrow & Scale bar at top-right
    const nx = totalW - 1.1;
    const ny = 1.05;
    svg += `<g stroke="${theme.dim}" fill="${theme.dim}">`;
    svg += `<circle cx="${nx.toFixed(2)}" cy="${ny.toFixed(2)}" r="0.52" fill="none" stroke-width="0.05"/>`;
    svg += `<polygon points="${nx.toFixed(2)},${(ny - 0.38).toFixed(2)} ${(nx - 0.14).toFixed(2)},${(ny + 0.14).toFixed(2)} ${nx.toFixed(2)},${(ny + 0.02).toFixed(2)} ${(nx + 0.14).toFixed(2)},${(ny + 0.14).toFixed(2)}"/>`;
    svg += `<text x="${nx.toFixed(2)}" y="${(ny + 0.82).toFixed(2)}" font-size="0.34" font-weight="700" text-anchor="middle" stroke="none">N</text>`;
    svg += `</g>`;

    // Scale bar bottom-left
    const sbLen = unit === 'ft' ? (10 / FT_PER_M) : 3;
    const sbLabel = unit === 'ft' ? '10 ft' : '3 m';
    const sx = 1.0;
    const sy = totalH - 0.65;
    svg += `<line x1="${sx}" y1="${sy.toFixed(2)}" x2="${(sx + sbLen).toFixed(2)}" y2="${sy.toFixed(2)}" stroke="${theme.dim}" stroke-width="0.08"/>`;
    svg += `<line x1="${sx}" y1="${(sy - 0.12).toFixed(2)}" x2="${sx}" y2="${(sy + 0.12).toFixed(2)}" stroke="${theme.dim}" stroke-width="0.06"/>`;
    svg += `<line x1="${(sx + sbLen).toFixed(2)}" y1="${(sy - 0.12).toFixed(2)}" x2="${(sx + sbLen).toFixed(2)}" y2="${(sy + 0.12).toFixed(2)}" stroke="${theme.dim}" stroke-width="0.06"/>`;
    svg += `<text x="${(sx + sbLen / 2).toFixed(2)}" y="${(sy - 0.22).toFixed(2)}" fill="${theme.dim}" font-size="0.34" text-anchor="middle">${sbLabel}</text>`;

    svg += `</svg>`;

    const allRooms = floors.flatMap(fl => fl.rooms.filter(rm => !rm.isHall));
    const totalArea = floors.reduce((s, fl) => s + fl.W * fl.L, 0);
    const tightRooms = floors.flatMap(fl => fl.minDimWarnings);

    return {
      svg,
      floors,
      topology,
      unit,
      totalArea,
      footprint: { width: f0.W, length: f0.L },
      rooms: allRooms,
      tightRooms,
      meta: {
        seed,
        plotWidth: pw,
        plotLength: pl,
        setback: gap,
        storeys: floors.length
      }
    };
  }

  return {
    THEMES,
    generatePlan,
    parseIdeaAndRooms,
    formatLen,
    formatDims,
    formatArea
  };
}));
