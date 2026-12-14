const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../js/layout-engine.js');

function rectsOverlap(a, b) {
  const eps = 1e-4;
  return (
    a.x + eps < b.x + b.w &&
    a.x + a.w - eps > b.x &&
    a.y + eps < b.y + b.d &&
    a.y + a.d - eps > b.y
  );
}

test('rejects invalid or too-small plots gracefully', () => {
  assert.ok(Engine.generatePlan({ plotWidth: 0, plotLength: 20, setback: 2 }).error);
  assert.ok(Engine.generatePlan({ plotWidth: 8, plotLength: 10, setback: 2 }).error);
  assert.ok(Engine.generatePlan({ plotWidth: -15, plotLength: 30, setback: 2 }).error);
});

test('parses idea keywords, quantities, and 2-storey duplex flag', () => {
  const parsed = Engine.parseIdeaAndRooms({
    bedrooms: 4,
    bathrooms: 3,
    idea: '2-storey duplex with dining, 2 offices, pantry, walk-in closet, garage and veranda'
  });
  assert.equal(parsed.wantsTwoStorey, true);
  const names = parsed.rooms.map(r => r.name);
  assert.ok(names.includes('Main bedroom'));
  assert.ok(names.includes('Ensuite'));
  assert.ok(names.includes('Dining'));
  assert.ok(names.includes('Office 1'));
  assert.ok(names.includes('Office 2'));
  assert.ok(names.includes('Pantry'));
  assert.ok(names.includes('Walk-in closet'));
  assert.ok(names.includes('Garage'));
  assert.ok(names.includes('Veranda'));
});

test('all topologies fit inside setbacks with zero overlapping rooms', () => {
  const topologies = ['corridor', 'open', 'courtyard'];
  for (const topology of topologies) {
    for (let seed = 1; seed <= 10; seed++) {
      const res = Engine.generatePlan({
        plotWidth: 16,
        plotLength: 30,
        bedrooms: 3,
        bathrooms: 2,
        setback: 2,
        seed,
        topology,
        idea: 'Family home with dining, study, store and veranda'
      });
      assert.equal(res.error, undefined, `Unexpected error for ${topology} seed=${seed}: ${res.error}`);
      assert.ok(res.footprint.width <= 12.01, 'Footprint width exceeds plot minus setbacks');
      assert.ok(res.floors[0].totalH <= 26.01, 'Footprint depth exceeds plot minus setbacks');
      assert.ok(!res.svg.includes('NaN'), 'SVG contains NaN');
      assert.ok(!res.svg.includes('undefined'), 'SVG contains undefined');
      assert.ok(res.svg.startsWith('<svg ') && res.svg.endsWith('</svg>'));

      const rooms = res.floors[0].rooms;
      for (let i = 0; i < rooms.length; i++) {
        assert.ok(rooms[i].w > 0 && rooms[i].d > 0, `Invalid size on ${rooms[i].id}`);
        for (let j = i + 1; j < rooms.length; j++) {
          assert.equal(
            rectsOverlap(rooms[i], rooms[j]),
            false,
            `Overlap in ${topology} seed=${seed}: ${rooms[i].id} and ${rooms[j].id}`
          );
        }
      }
    }
  }
});

test('2-storey duplex builds two floors with stairs and no overlaps', () => {
  const res = Engine.generatePlan({
    plotWidth: 12,
    plotLength: 24,
    bedrooms: 4,
    bathrooms: 3,
    setback: 2,
    twoStorey: true,
    seed: 42,
    idea: '2-storey duplex with dining, office, laundry and veranda'
  });
  assert.equal(res.error, undefined);
  assert.equal(res.floors.length, 2);
  assert.equal(res.floors[0].label, 'Ground Floor');
  assert.equal(res.floors[1].label, 'First Floor');
  assert.ok(res.floors[0].rooms.some(r => r.id === 'stairs'));
  assert.ok(res.floors[1].rooms.some(r => r.id === 'stairs'));

  for (const fl of res.floors) {
    for (let i = 0; i < fl.rooms.length; i++) {
      for (let j = i + 1; j < fl.rooms.length; j++) {
        assert.equal(rectsOverlap(fl.rooms[i], fl.rooms[j]), false);
      }
    }
  }
});

test('supports room overrides (rename, resize, swap), units, and themes', () => {
  const res = Engine.generatePlan({
    plotWidth: 15,
    plotLength: 30,
    bedrooms: 3,
    bathrooms: 2,
    setback: 2,
    seed: 7,
    unit: 'ft',
    theme: 'light',
    overrides: {
      labels: { 'bed-1': 'Master Suite' },
      areas: { kitchen: 16 },
      swaps: [['bed-2', 'study']]
    },
    idea: 'study'
  });
  assert.equal(res.error, undefined);
  assert.ok(res.svg.includes('Master Suite'));
  assert.ok(res.svg.includes('ft'));
  assert.ok(res.svg.includes('#f8fafc'));
});

test('respects openPlan=false by adding doors instead of open-plan dividers', () => {
  const openRes = Engine.generatePlan({
    plotWidth: 15, plotLength: 30, bedrooms: 3, bathrooms: 2,
    setback: 2, seed: 2, topology: 'open', openPlan: true, idea: 'dining'
  });
  const closedRes = Engine.generatePlan({
    plotWidth: 15, plotLength: 30, bedrooms: 3, bathrooms: 2,
    setback: 2, seed: 2, topology: 'open', openPlan: false, idea: 'dining'
  });
  assert.ok(openRes.floors[0].openLinks.length > closedRes.floors[0].openLinks.length);
  assert.ok(closedRes.floors[0].openings.doors.length > openRes.floors[0].openings.doors.length);
});
