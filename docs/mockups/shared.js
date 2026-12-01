// Shared sample data, formatting and chart helpers for the three mockups.
// Today is fixed at 2026-11-30 so every mockup shows the same figures.

const ICON_PATHS = {
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  status: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
  settings: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  building: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
};

function icon(name, size = 16, strokeWidth = 2) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
const usdCompact = (n) => {
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 2).replace(/0$/, '') + 'M';
  if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + n;
};

// Colors from docs/spec.md (Visual design > Colors).
const C = {
  page: '#F0F4F5', panel: '#FFFFFF', midnight: '#073B4C', muted: '#4C727E', divider: '#E4E9EB',
  seaMist: '#CDD8DB', seaGreen: '#06D6A0', seaGreenText: '#047D5E', seaGreenLine: '#05A97E',
  marigold: '#FFC145', marigoldText: '#8A6825', coral: '#F78C6B', coralText: '#A15B46',
  cerulean: '#118AB2', ceruleanStrong: '#107EA3', ceruleanText: '#0F7799',
  raspberry: '#EF476F', raspberryStrong: '#C43A5B', lostGray: '#A8BAC0',
};

// Stage colors follow Decision 1 in docs/spec.md.
const STAGES = [
  { key: 'new', name: 'New', prob: 10, fill: C.ceruleanStrong, ink: '#FFFFFF', chart: C.cerulean, tint: '#E3F1F6', open: true },
  { key: 'qualified', name: 'Qualified', prob: 25, fill: C.marigold, ink: C.midnight, chart: C.marigold, tint: '#FFF6E3', open: true },
  { key: 'proposal', name: 'Proposal', prob: 50, fill: C.coral, ink: C.midnight, chart: C.coral, tint: '#FEEFEA', open: true },
  { key: 'negotiation', name: 'Negotiation', prob: 75, fill: C.midnight, ink: '#FFFFFF', chart: C.midnight, tint: '#E2E9EC', open: true },
  { key: 'won', name: 'Won', prob: 100, fill: C.seaGreen, ink: C.midnight, chart: C.seaGreen, tint: '#DDF7F0', open: false },
  { key: 'lost', name: 'Lost', prob: 0, fill: C.seaMist, ink: C.midnight, chart: C.lostGray, tint: '#E9EEF0', open: false },
];
const stageByKey = Object.fromEntries(STAGES.map((s) => [s.key, s]));

// Pipeline board: open deals plus Won and Lost closed in the past 90 days.
const BOARD = {
  new: [
    { name: 'Route network profitability review', org: 'Lumen Air', contact: 'Priya Raman', value: 120000, prob: 10, date: 'Jan 22, 2027' },
    { name: 'Fuel efficiency program review', org: 'Tidewater Cargo', contact: 'Hannah Okafor', value: 90000, prob: 10, date: 'Feb 5, 2027' },
    { name: 'Engine shop visit cost forecast', org: 'Ironbark Engine Leasing', contact: 'Tomas Lindqvist', value: 85000, prob: 10, date: 'Feb 12, 2027' },
    { name: 'Airport traffic forecast', org: 'Juniper Valley Regional Airport', contact: 'Grace Adeyemi', value: 65000, prob: 10, date: 'Feb 26, 2027' },
    { name: 'Charter fleet options study', org: 'Silverpine Jets', contact: null, value: 45000, prob: 10, date: 'Jan 15, 2027' },
  ],
  qualified: [
    { name: 'Fleet planning study', org: 'Kestrel Regional', contact: 'Elena Brandt', value: 180000, prob: 25, date: 'Jan 30, 2027' },
    { name: 'ATR 72 replacement mission analysis', org: 'Kestrel Regional', contact: 'Elena Brandt', value: 95000, prob: 25, date: 'Nov 20, 2026', late: true },
    { name: 'MRO hangar capacity study', org: 'Ridgeback Aero Services', contact: 'Darnell Hughes', value: 140000, prob: 25, date: 'Jan 8, 2027' },
    { name: 'Portfolio remarketing support', org: 'Northgate Aviation Capital', contact: 'Sofia Marchetti', value: 75000, prob: 25, date: 'Feb 19, 2027' },
    { name: 'Lease rate review', org: 'Corvane Leasing', contact: 'Marcus Feld', value: 55000, prob: 25, date: 'Dec 18, 2026' },
  ],
  proposal: [
    { name: 'Sale-leaseback due diligence', org: 'Ashgrove Aviation Bank', contact: 'Rachel Stein', value: 250000, prob: 50, date: 'Feb 2, 2027' },
    { name: 'A320neo portfolio valuation', org: 'Halcyon Aircraft Leasing', contact: 'Kenji Watanabe', value: 210000, prob: 50, date: 'Dec 21, 2026' },
    { name: 'Airport master plan demand study', org: 'Port Avalon International Airport', contact: 'Luis Ortega', value: 185000, prob: 50, date: 'Jan 27, 2027' },
    { name: 'Direct operating cost benchmark', org: 'Bramblewood Air', contact: 'Dana Whitfield', value: 160000, prob: 50, date: 'Jan 12, 2027' },
    { name: 'Maintenance reserve analysis', org: 'Northgate Aviation Capital', contact: 'Sofia Marchetti', value: 95000, prob: 50, date: 'Nov 13, 2026', late: true },
  ],
  negotiation: [
    { name: 'Network and fleet strategy', org: 'Bramblewood Air', contact: 'Dana Whitfield', value: 480000, prob: 60, date: 'Dec 30, 2026' },
    { name: 'Cargo conversion business case', org: 'Tidewater Cargo', contact: 'Hannah Okafor', value: 150000, prob: 75, date: 'Jan 6, 2027' },
    { name: 'Component repair pricing model', org: 'Saltmarsh Aero Technics', contact: 'Owen Gallagher', value: 110000, prob: 75, date: 'Oct 28, 2026', late: true },
    { name: 'Lease return condition review', org: 'Corvane Leasing', contact: 'Marcus Feld', value: 70000, prob: 75, date: 'Dec 11, 2026' },
  ],
  won: [
    { name: 'Freighter network review', org: 'Tidewater Cargo', contact: 'Hannah Okafor', value: 175000, prob: 100, date: 'Nov 18, 2026' },
    { name: 'Business jet mission analysis', org: 'Silverpine Jets', contact: 'Nadia Petrova', value: 45000, prob: 100, date: 'Oct 28, 2026' },
    { name: 'Maintenance cost forecast', org: 'Saltmarsh Aero Technics', contact: 'Owen Gallagher', value: 130000, prob: 100, date: 'Oct 6, 2026' },
    { name: 'A321 lease return audit', org: 'Halcyon Aircraft Leasing', contact: 'Kenji Watanabe', value: 75000, prob: 100, date: 'Sep 9, 2026' },
  ],
  lost: [
    { name: 'Bank credit review support', org: 'Ashgrove Aviation Bank', contact: 'Rachel Stein', value: 80000, prob: 0, date: 'Nov 4, 2026' },
    { name: 'Low-cost base study', org: 'Lumen Air', contact: 'Ben Carver', value: 105000, prob: 0, date: 'Oct 14, 2026' },
  ],
};

function columnTotals(key) {
  const cards = BOARD[key];
  const value = cards.reduce((a, c) => a + c.value, 0);
  const expected = cards.reduce((a, c) => a + (c.value * c.prob) / 100, 0);
  return { count: cards.length, value, expected };
}
const OPEN_KEYS = ['new', 'qualified', 'proposal', 'negotiation'];
const OPEN = OPEN_KEYS.reduce(
  (acc, k) => {
    const t = columnTotals(k);
    return { count: acc.count + t.count, value: acc.value + t.value, expected: acc.expected + t.expected };
  },
  { count: 0, value: 0, expected: 0 },
);

// Past 12 months: December 2025 to November 2026.
const MONTHS = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
const MONTHS_FULL = ['December 2025', 'January 2026', 'February 2026', 'March 2026', 'April 2026', 'May 2026', 'June 2026', 'July 2026', 'August 2026', 'September 2026', 'October 2026', 'November 2026'];
const REVENUE_WON = [60000, 0, 85000, 140000, 0, 220000, 95000, 0, 55000, 75000, 175000, 175000];
const WON_COUNT = [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 2, 1];
const LOST_COUNT = [0, 1, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1];
const LOST_VALUE = [0, 90000, 0, 40000, 35000, 0, 0, 120000, 0, 0, 105000, 80000];

const KPI = {
  revenueWon: REVENUE_WON.reduce((a, b) => a + b, 0),
  dealsWon: WON_COUNT.reduce((a, b) => a + b, 0),
  dealsLost: LOST_COUNT.reduce((a, b) => a + b, 0),
  openValue: OPEN.value,
  openCount: OPEN.count,
  expected: OPEN.expected,
};
KPI.lostValue = 470000; // value of the 6 lost deals in the past 12 months
KPI.winRate = Math.round((100 * KPI.dealsWon) / (KPI.dealsWon + KPI.dealsLost));

// Funnel: value that reached each stage, from stage history (spec, Dashboard).
const FUNNEL = [
  { key: 'new', value: 4210000 },
  { key: 'qualified', value: 3765000 },
  { key: 'proposal', value: 3105000 },
  { key: 'negotiation', value: 2010000 },
  { key: 'won', value: 1080000 },
].map((f) => ({ ...f, stage: stageByKey[f.key], share: Math.round((100 * f.value) / 4210000) }));

const FOLLOW_UPS = {
  overdue: [
    { type: 'call', text: 'Send revised scope for the cost benchmark', record: 'Direct operating cost benchmark', due: '21 days overdue' },
    { type: 'email', text: 'Chase the signed NDA for the data room', record: 'Sale-leaseback due diligence', due: '11 days overdue' },
    { type: 'call', text: 'Confirm hangar survey dates', record: 'MRO hangar capacity study', due: '7 days overdue' },
    { type: 'note', text: 'Update reserve rates with Q3 utilization', record: 'Maintenance reserve analysis', due: '5 days overdue' },
    { type: 'email', text: 'Follow up on the lease rate proposal', record: 'Marcus Feld', due: '3 days overdue' },
    { type: 'call', text: 'Check on budget approval', record: 'Component repair pricing model', due: '1 day overdue' },
  ],
  upcoming: [
    { type: 'call', text: 'Walk through valuation assumptions', record: 'A320neo portfolio valuation', due: 'Due today' },
    { type: 'email', text: 'Send the lease return checklist', record: 'Lease return condition review', due: 'Due tomorrow' },
    { type: 'call', text: 'Intro call with the network planning team', record: 'Priya Raman', due: 'Due Wed, Dec 2' },
    { type: 'note', text: 'Prepare the negotiation pack', record: 'Network and fleet strategy', due: 'Due Thu, Dec 3' },
    { type: 'email', text: 'Send freighter conversion assumptions', record: 'Cargo conversion business case', due: 'Due Thu, Dec 3' },
    { type: 'email', text: 'Share draft traffic forecast inputs', record: 'Airport master plan demand study', due: 'Due Fri, Dec 4' },
    { type: 'call', text: 'Follow up on the fleet study proposal', record: 'Fleet planning study', due: 'Due Mon, Dec 7' },
  ],
};

const RECENT = [
  { kind: 'stage', text: 'Moved from Proposal to Negotiation', record: 'Cargo conversion business case', when: '2 hours ago' },
  { kind: 'call', text: 'Scope call with Elena Brandt. Two fleet scenarios wanted, report by February.', record: 'Fleet planning study', when: '3 hours ago' },
  { kind: 'email', text: 'Sent the proposal and fee schedule.', record: 'Airport master plan demand study', when: 'Nov 27' },
  { kind: 'note', text: 'Asset list confirmed: 6 × A320neo, MSNs received.', record: 'A320neo portfolio valuation', when: 'Nov 26' },
  { kind: 'stage', text: 'Moved from New to Qualified', record: 'Lease rate review', when: 'Nov 25' },
  { kind: 'call', text: 'Intro call. Interested in a route network review.', record: 'Priya Raman', when: 'Nov 24' },
  { kind: 'status', text: 'Status changed from Lead to Qualified', record: 'Priya Raman', when: 'Nov 20' },
  { kind: 'stage', text: 'Moved from Negotiation to Won', record: 'Freighter network review', when: 'Nov 18' },
  { kind: 'status', text: 'Status changed from Qualified to Customer', record: 'Hannah Okafor', when: 'Nov 18' },
  { kind: 'email', text: 'Sent the revised fee proposal.', record: 'Network and fleet strategy', when: 'Nov 17' },
];
const KIND_ICON = { call: 'phone', email: 'mail', note: 'note', stage: 'stage', status: 'status' };
const KIND_LABEL = { call: 'Call', email: 'Email', note: 'Note', stage: 'Stage change', status: 'Status change' };

function niceMax(max, ticks) {
  const raw = max / ticks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  return { max: step * ticks, step };
}

// Monotone cubic path, so the line never dips below zero between points.
function monotonePath(pts) {
  const n = pts.length;
  const dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    m[i] = (pts[i + 1].y - pts[i].y) / dx[i];
  }
  t[0] = m[0];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i].x + h},${pts[i].y + t[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - t[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return d;
}

// Line chart of monthly values: straight segments, hairline grid, optional monthly average line.
function lineChart(o) {
  const { w, h, values, labels } = o;
  const padL = o.padL ?? 52, padR = o.padR ?? 16, padT = o.padT ?? 14, padB = o.hideX ? 8 : 28;
  const { max, step } = niceMax(Math.max(...values), 4);
  const iw = w - padL - padR, ih = h - padT - padB;
  const x = (i) => padL + (iw * i) / (values.length - 1);
  const y = (v) => padT + ih - (ih * v) / max;
  const pts = values.map((v, i) => ({ x: x(i), y: y(v) }));
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${o.label}">`;
  for (let v = 0; v <= max; v += step) {
    s += `<line x1="${padL}" x2="${w - padR}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? o.baseline ?? o.grid : o.grid}"/>`;
    s += `<text x="${padL - 12}" y="${y(v) + 4}" text-anchor="end" class="axis" fill="${o.axis}">${usdCompact(v)}</text>`;
  }
  if (!o.hideX) labels.forEach((l, i) => { s += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" class="axis" fill="${o.axis}">${l}</text>`; });
  const line = 'M' + pts.map((p) => `${p.x},${p.y}`).join(' L');
  if (o.fill) s += `<path d="${line} L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)} Z" fill="${o.fill}" opacity="${o.fillOpacity ?? 0.1}"/>`;
  if (o.average != null) {
    const ya = y(o.average);
    s += `<line x1="${padL}" x2="${w - padR}" y1="${ya}" y2="${ya}" stroke="${o.avgStroke}" stroke-dasharray="4 4"/>`;
    s += `<text x="${padL + 8}" y="${ya - 7}" class="axis" fill="${o.avgInk ?? o.axis}">Monthly average ${usdCompact(o.average)}</text>`;
  }
  s += `<path d="${line}" fill="none" stroke="${o.stroke}" stroke-width="${o.strokeWidth ?? 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
  pts.forEach((p, i) => {
    s += `<circle cx="${p.x}" cy="${p.y}" r="${i === o.highlight ? 5 : 3}" fill="${i === o.highlight ? o.stroke : o.dotFill}" stroke="${o.stroke}" stroke-width="${i === o.highlight ? 0 : 1.5}"/>`;
  });
  if (o.highlight != null) {
    const p = pts[o.highlight];
    const tw = 172, th = o.tipHint ? 68 : 50;
    const tx = Math.min(Math.max(p.x - tw / 2, padL), w - padR - tw), ty = p.y - th - 14;
    s += `<line x1="${p.x}" x2="${p.x}" y1="${p.y + 6}" y2="${y(0)}" stroke="${o.stroke}" opacity="0.5"/>`;
    s += `<g><rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="8" fill="${o.tipBg}" ${o.tipShadow ? 'filter="url(#tipShadow)"' : ''}/>`;
    s += `<text x="${tx + 12}" y="${ty + 20}" class="tip-title" fill="${o.tipMuted}">${o.tipTitle}</text>`;
    s += `<text x="${tx + 12}" y="${ty + 38}" class="tip-body" fill="${o.tipInk}">${o.tipBody}</text>`;
    if (o.tipHint) s += `<text x="${tx + 12}" y="${ty + 56}" class="tip-hint" fill="${o.tipHintInk}">${o.tipHint}</text>`;
    s += `</g>`;
    if (o.tipShadow) s += `<defs><filter id="tipShadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#073B4C" flood-opacity="0.14"/></filter></defs>`;
  }
  return s + '</svg>';
}

// Grouped bar chart of won and lost deals per month, with each count above its bar.
function wonLostBars(o) {
  const { w, h } = o;
  const labels = o.labels ?? MONTHS;
  const padL = o.padL ?? 8, padR = o.padR ?? 8, padT = 20, padB = o.hideX ? 8 : 28;
  const iw = w - padL - padR, ih = h - padT - padB;
  const max = 3;
  const slot = iw / MONTHS.length;
  const bw = Math.min(o.barWidth ?? 10, slot / 3);
  // With o.edges, month centers line up with lineChart's points (first and last month at the edges).
  const cxOf = (i) => (o.edges ? padL + (iw * i) / (MONTHS.length - 1) : padL + slot * i + slot / 2);
  const y = (v) => padT + ih - (ih * v) / max;
  const bar = (cx, v, color) => {
    if (v === 0) return '';
    const top = y(v), r = 2;
    const d = `M${cx - bw / 2},${y(0)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(0)} Z`;
    return `<path d="${d}" fill="${color}"/><text x="${cx}" y="${top - 5}" text-anchor="middle" class="bar-val" fill="${o.ink}">${v}</text>`;
  };
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Deals won and lost by month">`;
  s += `<line x1="${padL}" x2="${w - padR}" y1="${y(0)}" y2="${y(0)}" stroke="${o.grid}"/>`;
  MONTHS.forEach((m, i) => {
    const cx = cxOf(i);
    s += bar(cx - bw / 2 - 1, WON_COUNT[i], o.won);
    s += bar(cx + bw / 2 + 1, LOST_COUNT[i], o.lost);
    if (!o.hideX) s += `<text x="${cx}" y="${h - 8}" text-anchor="middle" class="axis" fill="${o.axis}">${labels[i]}</text>`;
  });
  return s + '</svg>';
}

// Won and lost value by month: won bars rise above the center line, lost bars hang below it.
function wonLostDiverging(o) {
  const { w, h } = o;
  const labels = o.labels ?? MONTHS;
  const padL = 44, padR = 4, padT = 10, padB = 26;
  const gridStep = 100000; // US dollars between gridlines
  const roundTo = 50000; // headroom above the largest bar, US dollars
  const top = Math.ceil(Math.max(...REVENUE_WON) / roundTo) * roundTo;
  const bottom = Math.ceil(Math.max(...LOST_VALUE) / roundTo) * roundTo;
  const iw = w - padL - padR, ih = h - padT - padB;
  const k = ih / (top + bottom);
  const zero = padT + top * k;
  const slot = iw / MONTHS.length, bw = Math.min(16, slot * 0.58), r = 2;
  const cx = (i) => padL + slot * i + slot / 2;
  let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Won and lost value by month">`;
  if (o.highlight != null) s += `<rect x="${cx(o.highlight) - slot / 2}" y="${padT}" width="${slot}" height="${ih}" rx="4" fill="${o.hoverBg}"/>`;
  for (let v = gridStep; v <= top; v += gridStep) {
    s += `<line x1="${padL}" x2="${w - padR}" y1="${zero - v * k}" y2="${zero - v * k}" stroke="${o.grid}"/>`;
    s += `<text x="${padL - 8}" y="${zero - v * k + 4}" text-anchor="end" class="axis" fill="${o.axis}">${usdCompact(v)}</text>`;
  }
  for (let v = gridStep; v <= bottom; v += gridStep) {
    s += `<line x1="${padL}" x2="${w - padR}" y1="${zero + v * k}" y2="${zero + v * k}" stroke="${o.grid}"/>`;
    s += `<text x="${padL - 8}" y="${zero + v * k + 4}" text-anchor="end" class="axis" fill="${o.axis}">${usdCompact(v)}</text>`;
  }
  MONTHS.forEach((m, i) => {
    const x0 = cx(i) - bw / 2, x1 = cx(i) + bw / 2;
    if (REVENUE_WON[i] > 0) {
      const t = zero - REVENUE_WON[i] * k;
      s += `<path d="M${x0},${zero} V${t + r} Q${x0},${t} ${x0 + r},${t} H${x1 - r} Q${x1},${t} ${x1},${t + r} V${zero} Z" fill="${o.won}"/>`;
    }
    if (LOST_VALUE[i] > 0) {
      const b = zero + LOST_VALUE[i] * k;
      s += `<path d="M${x0},${zero} V${b - r} Q${x0},${b} ${x0 + r},${b} H${x1 - r} Q${x1},${b} ${x1},${b - r} V${zero} Z" fill="${o.lost}"/>`;
    }
    s += `<text x="${cx(i)}" y="${h - 8}" text-anchor="middle" class="axis" fill="${o.axis}">${labels[i]}</text>`;
  });
  s += `<line x1="${padL}" x2="${w - padR}" y1="${zero}" y2="${zero}" stroke="${o.baseline}" stroke-width="1.5"/>`;
  if (o.highlight != null) {
    const i = o.highlight, tw = 178, th = 86;
    const tx = cx(i) - slot / 2 - tw - 6 > padL ? cx(i) - slot / 2 - tw - 6 : cx(i) + slot / 2 + 6;
    const ty = padT + 4;
    const deals = (n) => `${n} deal${n === 1 ? '' : 's'}`;
    s += `<g><rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="8" fill="#FFFFFF" filter="url(#divShadow)"/>`;
    s += `<text x="${tx + 12}" y="${ty + 20}" class="tip-title" fill="${o.axis}">${MONTHS_FULL[i]}</text>`;
    s += `<text x="${tx + 12}" y="${ty + 40}" class="tip-row" fill="${o.ink}">Won ${usd(REVENUE_WON[i])}, ${deals(WON_COUNT[i])}</text>`;
    s += `<text x="${tx + 12}" y="${ty + 58}" class="tip-row" fill="${o.ink}">Lost ${usd(LOST_VALUE[i])}, ${deals(LOST_COUNT[i])}</text>`;
    s += `<text x="${tx + 12}" y="${ty + 76}" class="tip-hint" fill="${o.hint}">Click to see these deals</text></g>`;
    s += `<defs><filter id="divShadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#073B4C" flood-opacity="0.16"/></filter></defs>`;
  }
  return s + '</svg>';
}

// Small trend line with no axes, for a figure tile.
function sparkline(values, w, h, stroke) {
  const max = Math.max(...values);
  const pts = values.map((v, i) => `${(w * i) / (values.length - 1)},${h - 2 - ((h - 4) * v) / max}`);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}

function topBar(active) {
  const items = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline'];
  return `<header class="topbar">
    <div class="brand"><span class="mark">${icon('check', 14, 3)}</span>Accountable</div>
    <nav>${items.map((i) => `<a class="${i === active ? 'active' : ''}">${i}</a>`).join('')}</nav>
    <button class="settings" aria-label="Settings">${icon('settings', 18)}<span>Settings</span></button>
  </header>`;
}

function stageChip(key) {
  const s = stageByKey[key];
  return `<span class="chip" style="background:${s.fill};color:${s.ink}">${s.name}</span>`;
}
