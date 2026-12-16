// The card: lays the drawings out on a stage 560 px wide (wider with a
// pylon or consumers feeding others), draws the flows under them, and scales
// the whole stage to the width it is given.

const IE_W = 560;
const IE_PYLON_W = 110;
const IE_CHILD_W = 200;
const IE_STEP = 172;
// Two staggered columns: each consumer half a step below the one before.
const IE_COL2_W = 150;
const IE_STAGGER = 95;
// Smaller consumer drawings, closer together.
const IE_COMPACT_K = 0.75;
const IE_COMPACT_STEP = 130;
// The light style: each drawing at half size, its name and power on its
// right, the consumers much closer together.
const IE_LIGHT_STEP = 66;
const IE_LIGHT_STAGGER = 37;
const IE_LIGHT_COL2_W = 196;
const IE_LIGHT_HALF = 52;
const IE_LIGHT_RIGHT = 148;
const IE_LIGHT_EXTRA = 80;
const IE_LIGHT_AUTO_MAX = 8;
// Past this many consumers, their flows share one line.
const IE_TRUNK_FROM = 4;

let IE_DRAW = null;
function ieDrawings() {
  if (!IE_DRAW) {
    IE_DRAW = { bat: ieDrawBattery(), ev: ieDrawEv(), hp: ieDrawHeatPump(), wh: ieDrawWaterHeater(), meter: ieDrawMeter() };
    IE_DRAW.css = IE_DRAW.bat.css() + IE_DRAW.ev.css("var(--ie-ev, #2196f3)") + IE_DRAW.hp.css() + IE_DRAW.wh.css() + IE_DRAW.meter.css();
  }
  return IE_DRAW;
}

// Where everything goes, from what the config holds. Pure, so the tests can
// check that a node never lands on another.
function ieLayout(model, cfg) {
  const c = cfg || {};
  const solarCfg = c.solar || {};
  const view = IE_SOLAR_VIEWS.includes(solarCfg.view) ? solarCfg.view : "panel";
  const pylon = model.hasGrid && !!(c.grid && c.grid.pylon);
  const chains = model.consumers.some((k) => k.children.length);
  const ox = pylon ? IE_PYLON_W : 0;
  // Past three consumers the column gets tall: two staggered columns then,
  // unless a consumer feeds others (their column already takes that place).
  // Light drawings are small: one column holds more of them, and compact is
  // what they already are.
  const light = ieStyle(c) === "light";
  let askLayout = IE_CONSUMER_LAYOUTS.includes(c.consumers_layout) ? c.consumers_layout : "auto";
  // Wrap: two columns on the right, and the rest in rows under the grid and
  // the house, where the card is empty, all fed by one line branching off.
  // Like two columns, it falls back to one with chains or a single consumer.
  const wrap = askLayout === "wrap";
  if (wrap) askLayout = "columns";
  let cmode = askLayout === "auto" ? (model.consumers.length > (light ? IE_LIGHT_AUTO_MAX : 3) && !chains ? "columns" : "column") : askLayout;
  if (cmode === "columns" && (chains || model.consumers.length < 2)) cmode = "column";
  if (light && cmode === "compact") cmode = "column";
  const col2W = light ? IE_LIGHT_COL2_W : IE_COL2_W;
  const houseX = 280 + ox, leftX = 70 + ox, rightX = 490 + ox, childX = rightX + IE_CHILD_W;
  // A string given only by its power, or a solar total alone, still gets a
  // few panels drawn: they stand for it and carry no value of their own.
  let groups = model.strings.map((s) => ({ ...s, drawn: s.panels.length || s.count || 3, decorative: !s.panels.length }));
  if (!groups.length && model.hasSolar) groups = [{ name: "", index: 0, entity: "", panels: [], w: model.pv, drawn: 4, decorative: true }];

  const L = { view, groups: [], width: IE_W + ox + (chains ? IE_CHILD_W : 0) + (cmode === "columns" ? col2W : 0) + (light && (model.consumers.length || model.invConsumers.length) ? IE_LIGHT_EXTRA : 0), micro: !!model.micro, optimizers: !!model.optimizers, cmode, light, wrap };
  let solarBottom = 0;
  if (groups.length) {
    const G = groups.length;
    const N = groups.reduce((a, g) => a + g.drawn, 0);
    const gapP = 6;
    const pw = Math.max(12, Math.min(34, (500 - (G > 1 ? 40 : 0) * (G - 1) - gapP * (N - G)) / N));
    const ph = pw * 1.5;
    // Room for the label of each string ("South · 1.51 kW"), so two narrow
    // strings never write over each other.
    const labelW = (g) => ((g.name || "String 0").length + 10) * 6.8;
    const groupW = (g) => g.drawn * pw + gapP * (g.drawn - 1);
    const gaps = groups.slice(1).map((g, i) => Math.max(40, (labelW(groups[i]) + labelW(g)) / 2 + 12 - (groupW(groups[i]) + groupW(g)) / 2));
    const total = N * pw + gapP * (N - G) + gaps.reduce((a, b) => a + b, 0);
    let x = Math.max(ox + 10, houseX - total / 2);
    const py = 40;
    L.pw = pw; L.ph = ph; L.py = py;
    // Microinverters or optimisers hang under their panels, the bus under them.
    // One per string: the panels' bus first, the box under its middle.
    L.perString = model.micro === "string";
    L.microY = L.perString ? py + ph + 18 : py + ph + 5;
    L.bus = py + ph + (L.perString ? 12 : L.micro || L.optimizers ? 30 : 16);
    groups.forEach((g, i) => {
      const gw = groupW(g);
      L.groups.push({ ...g, x, width: gw, cx: x + gw / 2 });
      x += gw + (gaps[i] || 0);
    });
    solarBottom = L.perString ? L.microY + 12 : view === "panel" || L.micro || L.optimizers ? L.bus : py + ph;
  }

  const showInverter = model.showInverter && L.groups.length > 0;
  let by;
  if (showInverter) {
    L.inv = { x: houseX, y: solarBottom + 80 };
    by = L.inv.y + 36 + 46 + 99;
  } else if (L.groups.length) {
    by = solarBottom + 60 + 99;
  } else {
    by = 150;
  }
  L.house = { x: houseX, by, top: by - 99, left: houseX - 52, right: houseX + 63 };

  // Left: the grid above, the battery below; alone, level with the house. A
  // battery on the inverter sits beside it, and the grid then goes lower.
  L.grid = null; L.battery = null;
  const onInv = model.batteryOnInverter && L.inv;
  if (onInv) {
    L.battery = { x: leftX, y: L.inv.y };
    if (model.hasGrid) L.grid = { x: leftX, y: by + 40 };
  } else if (model.hasGrid && model.hasBattery) {
    L.grid = { x: leftX, y: by - 100 };
    L.battery = { x: leftX, y: by + 110 };
  } else if (model.hasGrid) L.grid = { x: leftX, y: by - 50 };
  else if (model.hasBattery) L.battery = { x: leftX, y: by - 50 };
  // A second battery stands under the first, what its outputs feed under it,
  // and the grid then goes below the house.
  L.battery2 = null; L.bat2Consumers = []; L.through = null;
  const b2 = model.battery2;
  const feedStep = light ? IE_LIGHT_STEP : cmode === "compact" ? IE_COMPACT_STEP : IE_STEP;
  if (b2) {
    if (!onInv && model.hasBattery) L.battery.y = by - 100;
    L.battery2 = { x: leftX, y: L.battery ? L.battery.y + 176 : by - 5 };
    const y0 = L.battery2.y + 112 + 8 + (light ? 27 : 54);
    L.bat2Consumers = model.bat2Consumers.map((_, i) => ({ x: leftX, y: y0 + i * feedStep, children: [] }));
    if (model.hasGrid) {
      const last = L.bat2Consumers[L.bat2Consumers.length - 1];
      const under = !pylon ? 0 : last ? last.y + (light ? 30 : 112) + 4 : L.battery2.y + 106;
      L.grid = { x: houseX, y: Math.max(by + 120, under) };
    }
    if (b2.through) L.through = b2.toInverter ? { x: leftX + 113, y: L.inv.y + 96 } : { x: leftX + 106, y: by - 42 };
  }
  L.pylon = pylon && L.grid ? { x: 66, y: L.grid.y } : null;

  // Right: the consumers in a column centred on the house, kept below the
  // panels; the ones a consumer feeds stand in a second column beside it. In
  // two columns they alternate, half a step apart, so the flows to the second
  // column pass between the drawings of the first.
  let minY = (L.groups.length ? solarBottom : 0) + 74;
  // What the inverter feeds itself stands level with it, above the others.
  L.invConsumers = L.inv ? model.invConsumers.map((_, i) => ({ x: rightX, y: L.inv.y + i * feedStep, children: [] })) : [];
  if (L.invConsumers.length) minY = Math.max(minY, L.invConsumers[L.invConsumers.length - 1].y + feedStep);
  if (cmode === "columns") {
    const stagger = light ? IE_LIGHT_STAGGER : IE_STAGGER;
    const right = (k) => {
      const top = Math.max(minY, by - 50 - ((k - 1) * stagger) / 2);
      return Array.from({ length: k }, (_, i) => ({ x: rightX + (i % 2) * col2W, y: top + i * stagger, col: i % 2, children: [] }));
    };
    L.consumers = right(model.consumers.length);
    if (wrap) {
      // The rows start under what stands on the left; each one has a lane
      // above its drawings for the flows. Every split between the columns
      // and the rows is tried, and the least tall one kept.
      const ext = light ? 27 : 54, below = light ? 30 : 112;
      let leftBottom = by + 52;
      if (L.grid) leftBottom = Math.max(leftBottom, L.grid.y + 112);
      if (L.battery) leftBottom = Math.max(leftBottom, L.battery.y + 112);
      if (L.battery2) leftBottom = Math.max(leftBottom, L.battery2.y + 112, ...L.bat2Consumers.map((q) => q.y + (light ? 30 : 112)));
      const perRow = light ? 2 : 3, colW = light ? 200 : 130;
      const rowStep = below + 18 + ext, y0 = leftBottom + 18 + ext;
      const n = model.consumers.length;
      let best = null;
      for (let k = n; k >= 0; k--) {
        const r = right(k);
        const rows = Array.from({ length: n - k }, (_, j) => ({ x: leftX + (j % perRow) * colW, y: y0 + Math.floor(j / perRow) * rowStep, col: 0, row: true, children: [] }));
        const h = Math.max(leftBottom, ...r.map((q) => q.y + below), ...rows.map((q) => q.y + below));
        if (!best || h < best.h) best = { h, list: [...r, ...rows] };
      }
      L.consumers = best.list;
      L.trunkX = rightX - (light ? IE_LIGHT_HALF + 8 : 75);
    }
  } else {
    const step = light ? IE_LIGHT_STEP : cmode === "compact" ? IE_COMPACT_STEP : IE_STEP;
    const blocks = model.consumers.map((k) => Math.max(1, k.children.length) * step);
    const totalH = blocks.reduce((a, b) => a + b, 0);
    let cursor = Math.max(minY, by - 50 - (totalH - step) / 2);
    L.consumers = model.consumers.map((k, i) => {
      const pos = { x: rightX, y: cursor + (blocks[i] - step) / 2, col: 0, children: k.children.map((_, j) => ({ x: childX, y: cursor + j * step })) };
      cursor += blocks[i];
      return pos;
    });
  }

  // With many consumers, one line runs down beside them and branches off to
  // each, rather than as many lines side by side.
  if (!L.trunkX && model.consumers.length > IE_TRUNK_FROM) L.trunkX = rightX - 75;

  // How far a consumer's drawing reaches: its left edge, its bottom.
  const cBottom = light ? 30 : cmode === "compact" ? 82 : 112;
  L.consumerHalf = light ? IE_LIGHT_HALF : cmode === "compact" ? 40 : 54;
  L.consumerRight = light ? IE_LIGHT_RIGHT : L.consumerHalf - 2;
  const bottoms = [by + 52];
  if (L.grid) bottoms.push(L.grid.y + 54 + 58);
  if (L.battery) bottoms.push(L.battery.y + 54 + 58);
  if (L.battery2) bottoms.push(L.battery2.y + 54 + 58);
  for (const k of [...L.consumers, ...L.invConsumers, ...L.bat2Consumers]) {
    bottoms.push(k.y + cBottom);
    for (const ch of k.children) bottoms.push(ch.y + cBottom);
  }
  L.height = Math.ceil(Math.max(...bottoms) + 6);
  return L;
}

// The flows of many consumers as one line: from the house across to the
// trunk, up and down it, then a branch to each consumer; to the second column
// under the first one's drawings, to a row along the lane above it and down
// into each drawing. What consumers share is drawn once, with the sum of
// their powers, so the arrowheads never pile up on it.
function ieSharedFlows(L, loads) {
  const tx = L.trunkX, half = L.consumerHalf || 54, o = { x: L.house.right + 3, y: L.house.by - 30 };
  const out = [];
  const works = (k) => k.w !== null && k.w !== undefined && Math.abs(k.w) >= 1;
  const sum = (list) => list.reduce((a, k) => a + (works(k) ? Math.abs(k.w) : 0), 0);
  const add = (spec, list) => out.push({ spec, w: sum(list), idle: list.every((k) => k.idle) });
  // A line shared by a list ordered from the house on: it carries the flow to
  // the last one at work, and is only a track beyond it.
  const shared = (list, pathTo) => {
    let last = -1;
    list.forEach((k, i) => { if (works(k)) last = i; });
    if (last < list.length - 1) out.push({ spec: pathTo(list[list.length - 1]), w: 0, idle: true });
    if (last >= 0) add(pathTo(list[last]), list.slice(0, last + 1));
  };

  // Where each consumer, or each row of them, leaves the trunk.
  const exits = [];
  L.consumers.forEach((p, i) => {
    const k = { ...loads[i], p };
    if (p.row) {
      const ext = L.light ? 27 : 54, y = p.y - ext - 12;
      let e = exits.find((q) => q.row && q.y === y);
      if (!e) exits.push(e = { y, row: true, dir: -1, end: p.y - ext - 2, list: [] });
      e.list.push({ ...k, cx: L.light ? p.x - 20 : p.x });
    } else exits.push({ y: p.col && !L.light ? p.y + 19 : p.y, dir: 1, list: [k] });
  });
  for (const e of exits) {
    e.side = Math.abs(e.y - o.y) < 28 ? 0 : Math.sign(e.y - o.y);
    e.w = sum(e.list);
    e.idle = e.list.every((k) => k.idle);
  }

  const stem = ieLine(o.x, o.y, tx - 14, o.y);
  const sides = [-1, 0, 1].map((s) => exits.filter((e) => e.side === s).sort((a, b) => s * (a.y - b.y))).filter((l) => l.length);
  // One way only: the arrowheads run on from the house round the corner.
  const oneWay = sides.length === 1 && sides[0][0].side !== 0;
  if (!oneWay && exits.length) add(stem, exits);
  for (const list of sides) {
    const s = list[0].side;
    if (!s) continue;
    shared(list, (e) => {
      const segs = oneWay ? [stem] : [];
      segs.push(ieCubic(tx - 14, o.y, tx - 4, o.y, tx, o.y + 4 * s, tx, o.y + 14 * s));
      if (Math.abs(e.y - o.y) > 29) segs.push(ieLine(tx, o.y + 14 * s, tx, e.y - 14 * s));
      return ieChain(...segs);
    });
  }

  for (const e of exits) {
    const { y, dir, side: s } = e, x1 = tx + 14 * dir;
    const turn = s
      ? ieCubic(tx, y - 14 * s, tx, y - 4 * s, tx + 4 * dir, y, x1, y)
      : ieCubic(tx - 14, o.y, tx, o.y, tx, y, x1, y);
    if (e.row) {
      const drop = (cx) => ieCubic(cx + 12, y, cx + 3, y, cx, y + 3, cx, e.end);
      const list = e.list.sort((a, b) => b.cx - a.cx);
      const lastOn = list.reduce((a, k) => (works(k) ? k : a), null);
      shared(list, (k) => ieChain(turn, ieLine(x1, y, k.cx + 12, y), drop(k.cx)));
      for (const k of list) if (k !== lastOn) add(drop(k.cx), [k]);
      continue;
    }
    const k = e.list[0], bx = k.p.x - half;
    if (y !== k.p.y) {
      const x0 = k.p.x - IE_COL2_W;
      add(ieChain(turn, ieLine(x1, y, x0 + 62, y), ieCubic(x0 + 62, y, x0 + 80, y, bx - 14, k.p.y, bx, k.p.y)), [k]);
    } else add(ieChain(turn, ieLine(x1, y, bx, y)), [k]);
  }
  return out;
}

class IllustratedEnergyFlowCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement(IE_EDITOR_TAG);
  }

  // A first config from what the instance holds: a grid, a solar total, a
  // battery, found by their names among the power sensors.
  static getStubConfig(hass) {
    const states = (hass && hass.states) || {};
    const power = Object.keys(states).filter((id) => id.startsWith("sensor.") && /^(W|kW)$/.test(String((states[id].attributes || {}).unit_of_measurement || "")));
    const pick = (re, list = power) => list.find((id) => re.test(id)) || "";
    const cfg = {};
    const grid = pick(/grid|reseau|linky|papp|net_power/);
    if (grid) cfg.grid = { power_entity: grid };
    const pv = pick(/solar|photovolt|(^|_)pv(_|$)|production/);
    if (pv) cfg.solar = { power_entity: pv };
    const bat = pick(/batter(y|ie).*(power|puissance)/);
    const soc = pick(/batter(y|ie).*(level|soc|charge)/, Object.keys(states).filter((id) => id.startsWith("sensor.") && (states[id].attributes || {}).unit_of_measurement === "%"));
    if (bat || soc) cfg.battery = { ...(bat ? { power_entity: bat } : {}), ...(soc ? { soc_entity: soc } : {}) };
    return cfg;
  }

  static computeModel(hass, cfg, recent) { return ieModel(hass, cfg, recent); }
  static computeLayout(model, cfg) { return ieLayout(model, cfg); }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    this._config = { ...IE_DEFAULTS, ...config };
    this._sig = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    // A drawing that follows a made-up on/off state keeps it between redraws:
    // the real hass alone would leave it unavailable (a camera turning grey).
    if (this._ac) for (const rec of this._ac.values()) rec.el.hass = rec.synth ? this._synthHass(rec, rec.synth, ieWatts(hass, rec.entity), rec.type) : hass;
    const sig = this._signature();
    if (sig !== this._sig) this._render();
  }

  getCardSize() {
    return Math.max(4, Math.ceil(((this._layoutH || 600) * (this._k || 1)) / 50));
  }

  getGridOptions() {
    return { columns: "full", min_columns: 6 };
  }

  connectedCallback() {
    if (typeof ResizeObserver !== "undefined" && !this._ro) {
      this._ro = new ResizeObserver(() => this._fit());
    }
    if (this._ro && this._wrap) this._ro.observe(this._wrap);
  }

  disconnectedCallback() {
    if (this._ro) this._ro.disconnect();
    clearTimeout(this._holdTimer);
  }

  _signature() {
    const h = this._hass;
    const ids = ieWatched(this._config);
    return ieLang(h, this._config) + "|" + ids.map((id) => {
      const s = h && h.states && h.states[id];
      return s ? `${s.state}${(s.attributes || {}).unit_of_measurement || ""}` : "-";
    }).join("|");
  }

  _build() {
    const root = this.attachShadow({ mode: "open" });
    const D = ieDrawings();
    root.innerHTML = `<style>${IE_CSS}${D.css}</style><ha-card><div class="wrap"></div></ha-card>`;
    this._card = root.querySelector("ha-card");
    this._wrap = root.querySelector(".wrap");
    this._wrap.addEventListener("click", (ev) => {
      const el = ev.target && ev.target.closest ? ev.target.closest("[data-entity]") : null;
      if (!el || !this._config.clickable) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.getAttribute("data-entity") }, bubbles: true, composed: true }));
    });
    if (this._ro) this._ro.observe(this._wrap);
    this._built = true;
  }

  // The HA Appliance Card and HA Printer Card elements live across redraws:
  // created once per consumer, given their config again only when it
  // changes, and moved into the fresh placeholders.
  _mountAppliances(list) {
    this._ac = this._ac || new Map();
    const keep = new Set();
    for (const { key, cm, kind } of list) {
      const holder = this._wrap.querySelector(`[data-ac="${key}"]`);
      if (!holder) continue;
      const tag = kind === "printer" ? "ha-printer-card" : "ha-appliance-card";
      let rec = this._ac.get(key);
      if (!rec || rec.tag !== tag) {
        rec = { el: document.createElement(tag), sig: "", tag };
        this._ac.set(key, rec);
      }
      const extra = cm.appliance || {};
      let synth = "", conf;
      if (kind === "printer") {
        // The printer's own status sensor when given; otherwise one made from
        // the plug's power (on: ready, off: offline), and printing above
        // IE_PRINTING_W. Nothing but the picture is kept.
        synth = extra.entity ? "" : `sensor.ie_flow_${key}`;
        conf = { type: "custom:ha-printer-card", entity: synth || extra.entity, power_entity: cm.entity, printing_watts: IE_PRINTING_W, show_supplies: false, show_message: false, show_parts: false, show_counters: false, show_power: false, more_info: false, ...extra };
      } else {
        // Some drawings follow an on/off state, not a power (a wall drying
        // rack unfolds on "on"): they get one made from the consumer's power,
        // unless the config names its own state entity.
        synth = IE_ONOFF_TYPES.includes(cm.type) && !extra.state_entity ? `binary_sensor.ie_flow_${key}` : "";
        conf = { type: "custom:ha-appliance-card", appliance_type: cm.type, state_entity: synth || cm.entity, power_entity: cm.entity, show_name: false, show_state: false, transparent: true, hidden_lines: ["power"], ...extra };
      }
      const sig = JSON.stringify(conf);
      if (rec.sig !== sig) {
        try { rec.el.setConfig(conf); rec.sig = sig; } catch (e) { rec.sig = ""; }
      }
      Object.assign(rec, { synth, entity: cm.entity, type: cm.type });
      rec.el.hass = synth ? this._synthHass(rec, synth, cm.w, cm.type) : this._hass;
      if (rec.el.parentNode !== holder) holder.appendChild(rec.el);
      keep.add(key);
      if (kind === "printer") continue;
      // Only its picture: the lines, sliders and history it draws under it
      // (a hob's cooking zones) would spill over the name and the value.
      const root = rec.el.shadowRoot;
      if (root && !root.querySelector("style[data-ie]")) {
        const st = document.createElement("style");
        st.setAttribute("data-ie", "");
        st.textContent = IE_AC_HIDE_CSS;
        root.appendChild(st);
      }
      this._fitAppliance(rec.el);
    }
    for (const k of [...this._ac.keys()]) if (!keep.has(k)) this._ac.delete(k);
  }

  _synthHass(rec, id, w, type) {
    const on = w !== null && w > ieOnW(type);
    if (rec.on !== on) { rec.on = on; rec.since = new Date().toISOString(); }
    const h = this._hass || {};
    return { ...h, states: { ...(h.states || {}), [id]: { entity_id: id, state: on ? "on" : "off", attributes: {}, last_changed: rec.since, last_updated: rec.since } } };
  }

  // A drawing wider or taller than the others (an HRV and its ducts) is
  // shrunk and centred across the same box; any drawing ends at its bottom.
  _fitAppliance(el) {
    const run = () => {
      const m = el.shadowRoot && el.shadowRoot.querySelector(".machine");
      if (!m || typeof el.getBoundingClientRect !== "function") return;
      const hr = el.getBoundingClientRect();
      if (!hr.width) return;
      const t = hr.width / IE_AC_W;
      const r = m.getBoundingClientRect();
      const mx = (r.left - hr.left) / t, my = (r.top - hr.top) / t, mw = r.width / t, mh = r.height / t;
      const cur = el._ieFit || 1;
      // Undo the scale already applied to read the drawing at its own size.
      const W = mw / cur, H = mh / cur, X = mx / cur, Y = my / cur;
      const s = Math.min(1, IE_AC_W / W, IE_AC_H / H);
      // A drawing as tall as the box stays where it is; a shorter one (a
      // flat screen) is set down on the name, as the others are.
      if (s >= 0.999 && H >= IE_AC_H - 1) {
        if (el._ieFit) { el.style.transform = el.style.transformOrigin = el.style.left = el.style.top = ""; el._ieFit = 0; }
        return;
      }
      el._ieFit = s;
      el.style.transformOrigin = "0 0";
      el.style.transform = `scale(${s.toFixed(3)})`;
      el.style.left = `${((IE_AC_W - W * s) / 2 - X * s).toFixed(1)}px`;
      el.style.top = `${(IE_AC_H - H * s - Y * s).toFixed(1)}px`;
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run); else run();
  }

  // Scale the stage to the width of the card, never past max_scale (100 %
  // unless the config says otherwise, 130 % at most).
  _fit() {
    if (!this._wrap || !this._stage) return;
    const sw = this._layoutW || IE_W;
    const w = this._wrap.clientWidth || sw;
    const k = Math.max(0.3, Math.min(ieMaxScale(this._config), w / sw));
    this._k = k;
    this._stage.style.transform = `scale(${k})`;
    this._stage.style.marginLeft = `${Math.max(0, (w - sw * k) / 2)}px`;
    this._wrap.style.height = `${Math.ceil(this._layoutH * k) + 12}px`;
  }

  // With consumers_hide_below, a consumer stays on the card IE_HIDE_HOLD
  // after its last reading at work, then leaves at the next redraw (a timer
  // forces one when nothing else moves).
  _recentConsumers(hass, c) {
    const below = ieHideBelow(c);
    if (below === null) return null;
    this._seen = this._seen || new Map();
    const now = Date.now();
    const look = (x, key) => {
      const w = ieWatts(hass, ieEntityOf(x));
      if (w !== null && w > below) this._seen.set(key, now);
    };
    (Array.isArray(c.consumers) ? c.consumers : []).forEach((x, i) => {
      look(x, `c${i}`);
      ((x && x.children) || []).forEach((k, j) => look(k, `c${i}-${j}`));
    });
    const recent = new Set();
    let next = Infinity;
    for (const [key, at] of this._seen) {
      const left = at + IE_HIDE_HOLD - now;
      if (left > 0) { recent.add(key); next = Math.min(next, left); }
    }
    clearTimeout(this._holdTimer);
    if (next !== Infinity) this._holdTimer = setTimeout(() => { this._sig = null; if (this._hass) this._render(); }, next + 200);
    return recent;
  }

  _render() {
    if (!this._built) this._build();
    const c = this._config;
    const hass = this._hass;
    this._sig = this._signature();
    const lang = ieLang(hass, c);
    const t = (k, v) => ieT(lang, k, v);
    const dec = Number.isFinite(+c.decimals) ? +c.decimals : 0;
    const fmt = (w) => ieFormat(w, dec, lang);
    const rated = Number(c.rated_power) > 0 ? Number(c.rated_power) : IE_DEFAULTS.rated_power;
    const peak = Number(c.panel_peak) > 0 ? Number(c.panel_peak) : IE_DEFAULTS.panel_peak;
    const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = c.animate !== false && !reduce;
    const fo = { style: c.flow_style === "dashes" ? "dashes" : "arrows", animate };
    const dimOn = c.dim_inactive !== false;
    const hit = (id) => (id && c.clickable !== false ? ` class="hit" data-entity="${esc(id)}"` : "");

    if (c.title) this._card.setAttribute("header", c.title);
    else this._card.removeAttribute("header");

    const m = ieModel(hass, c, this._recentConsumers(hass, c));
    const L = ieLayout(m, c);
    this._layoutH = L.height;
    this._layoutW = L.width;
    const D = ieDrawings();
    const lbl = (x, y, text, cls = "", anchor = "middle") => `<text class="ie-lbl ${cls}" x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}">${esc(text)}</text>`;
    let svg = `<svg class="ie-flows" width="${L.width}" height="${L.height}" viewBox="0 0 ${L.width} ${L.height}">${IE_DEFS}`;

    /* ---- solar: panels, their drops, the strings into the inverter ---- */
    const invTop = L.inv ? L.inv.y - 30 : L.house.top - 4;
    const G = L.groups.length;
    L.groups.forEach((g, gi) => {
      const best = Math.max(0, ...g.panels.map((p) => p.w || 0));
      if (L.view !== "total" && (g.name || G > 1 || !g.decorative)) {
        const name = g.name || `${t("string")} ${gi + 1}`;
        svg += lbl(g.cx, L.py - 10, `${name} · ${fmt(g.w)}`);
      }
      for (let i = 0; i < g.drawn; i++) {
        const p = g.decorative ? null : g.panels[i];
        const px = g.x + i * (L.pw + 6);
        const pwatts = p ? p.w : (g.w !== null && g.drawn ? g.w / g.drawn : null);
        const ratio = pwatts === null ? 0 : pwatts / peak;
        const shade = p && best > 0 && p.w !== null && p.w < best * 0.6 ? 1 - p.w / best : 0;
        svg += `<g${p ? hit(p.entity) : ""}>${iePanel(px, L.py, L.pw, L.ph, ratio, shade, `${gi}-${i}`, animate)}`;
        if (p && L.view === "panel" && L.pw >= 22 && p.w !== null) {
          svg += `<text class="ie-pw" x="${f1(px + L.pw / 2)}" y="${f1(L.py + L.ph / 2 + 3.5)}" text-anchor="middle">${esc(Math.round(p.w))}</text>`;
        }
        if (p && p.name) svg += `<title>${esc(p.name)} · ${esc(fmt(p.w))}</title>`;
        svg += `</g>`;
        const pcx = px + L.pw / 2;
        if (L.perString) {
          if (L.view === "panel" && p) svg += ieFlow(ieLine(pcx, L.py + L.ph + 2, pcx, L.bus), p.w, IE_COLORS.solar, peak, { ...fo, gap: 9 });
          else svg += `<path class="ie-track" d="M${f1(pcx)} ${f1(L.py + L.ph + 2)} V${f1(L.bus)}"/>`;
        } else if (L.micro || L.optimizers) {
          svg += `<g${p ? hit(p.entity) : ""}>${ieMicro(pcx, L.microY, pwatts !== null && pwatts > 1, animate, L.optimizers)}</g>`;
          if (L.view === "panel" && p) svg += ieFlow(ieLine(pcx, L.microY + 11, pcx, L.bus), p.w, IE_COLORS.solar, peak, { ...fo, gap: 9 });
          else svg += `<path class="ie-track" d="M${f1(pcx)} ${f1(L.microY + 11)} V${f1(L.bus)}"/>`;
        } else if (L.view === "panel" && p) svg += ieFlow(ieLine(pcx, L.py + L.ph + 2, pcx, L.bus), p.w, IE_COLORS.solar, peak, { ...fo, gap: 9 });
      }
      const onBus = L.micro || L.optimizers || (L.view === "panel" && !g.decorative);
      let fromY = onBus ? L.bus : L.py + L.ph + 3;
      if (onBus && g.drawn > 1) svg += `<path class="ie-bus" d="M${f1(g.x + L.pw / 2)} ${f1(L.bus)} H${f1(g.x + g.width - L.pw / 2)}"/>`;
      if (L.perString) {
        // The string's microinverter, fed by the bus, its output going on.
        svg += `<path class="ie-track" d="M${f1(g.cx)} ${f1(L.bus)} V${f1(L.microY)}"/>`;
        svg += `<g${hit(g.entity)}>${ieMicro(g.cx, L.microY, g.w !== null && g.w > 1, animate, false, Math.max(18, Math.min(30, g.width - 4)))}</g>`;
        fromY = L.microY + 11;
      }
      const mx = L.inv ? (G === 1 ? L.inv.x : L.inv.x - 18 + (36 * gi) / (G - 1)) : L.house.x;
      const spec = ieCubic(g.cx, fromY, g.cx, fromY + 40, mx, invTop - 40, mx, invTop - 4);
      svg += ieFlow(spec, g.w, IE_COLORS.solar, peak * Math.max(1, g.drawn), fo);
    });
    if (G && L.view === "total") svg += lbl(L.house.x, L.py - 10, `${t("solar")} · ${fmt(m.pv)}`);
    // Without a central inverter (microinverters), the total sits where the
    // flows meet, above the house, like the import on the grid side.
    else if (G && !L.inv && m.pv !== null && m.pv >= 1) svg += lbl(L.house.x - 12, invTop - 4, `${t("solar")} ${fmt(m.pv)}`, "", "end");

    if (L.inv) {
      const draws = m.invOut !== null && m.invOut < 0; // two_way: charging from the mains
      const feeds = m.invConsumers.some((k) => k.w !== null && k.w > 1);
      // With a battery of its own, it works as long as anything goes through.
      const invOn = (m.invOut !== null && Math.abs(m.invOut) > 1) || (m.twoWay && ((m.pv || 0) > 1 || Math.abs(m.bat || 0) > 1)) || feeds;
      let out = ieLine(L.inv.x, L.inv.y + 36, L.inv.x, L.house.top - 6);
      if (draws) out = ieReverse(out);
      svg += ieFlow(out, m.invOut, draws ? IE_COLORS.import : IE_COLORS.solar, rated, fo);
      svg += lbl(L.inv.x + 10, L.inv.y + 36 + 26, fmt(m.invOut), "", "start");
      const invEntity = (c.inverter && c.inverter.power_entity) || (c.solar && c.solar.power_entity) || "";
      svg += `<g${hit(invEntity)}${dimOn && !invOn ? ' class="dim"' : ""}>${ieInverter(L.inv.x, L.inv.y, invOn, animate)}</g>`;
      // With the battery beside it, the inverter's name goes to its right.
      // Above the line to what it feeds, when it feeds something itself.
      const invName = (c.inverter && c.inverter.name) || t("inverter");
      if (L.invConsumers.length) svg += lbl(L.inv.x + 38, L.inv.y - 14, invName, "light", "start");
      else if (L.battery && m.batteryOnInverter) svg += lbl(L.inv.x + 38, L.inv.y + 4, invName, "light", "start");
      else svg += lbl(L.inv.x - 42, L.inv.y + 4, invName, "light", "end");
    }

    /* ---- grid, battery, consumers ---- */
    if (L.grid) {
      const a = { x: L.grid.x + 50, y: L.grid.y }, b = { x: L.house.left - 2, y: L.house.by - 40 };
      // Below the house, it goes up beside the labels into its right side.
      let spec = L.battery2
        ? ieCubic(a.x - 22, a.y - 10, a.x + 34, a.y - 14, L.house.right + 30, L.house.by - 8, L.house.right + 2, L.house.by - 10)
        : ieCubic(a.x, a.y, a.x + 70, a.y, b.x - 50, b.y, b.x, b.y);
      if (m.grid !== null && m.grid < 0) spec = ieReverse(spec);
      const color = m.grid !== null && m.grid < 0 ? IE_COLORS.export : IE_COLORS.import;
      svg += ieFlow(spec, m.grid, color, rated, fo);
      if (!L.battery2 && m.grid !== null && Math.abs(m.grid) >= 1) svg += lbl((a.x + b.x) / 2, (a.y + b.y) / 2 - 8, `${t(m.grid < 0 ? "export" : "import")} ${fmt(m.grid)}`);
      if (L.pylon) {
        let ps = ieLine(L.pylon.x + 34, L.grid.y + 10, L.grid.x - 40, L.grid.y + 10);
        if (m.grid !== null && m.grid < 0) ps = ieReverse(ps);
        svg += ieFlow(ps, m.grid, color, rated, fo);
      }
    }
    if (L.battery) {
      const a = { x: L.battery.x + 50, y: L.battery.y };
      const b = m.batteryOnInverter && L.inv ? { x: L.inv.x - 34, y: L.inv.y + 6 } : { x: L.house.left - 2, y: L.house.by - 22 };
      let spec = ieCubic(b.x, b.y, b.x - 50, b.y, a.x + 70, a.y, a.x, a.y); // house (or inverter) -> battery: charging
      if (m.bat !== null && m.bat > 0) spec = ieReverse(spec);
      svg += ieFlow(spec, m.bat, m.bat !== null && m.bat > 0 ? IE_COLORS.discharge : IE_COLORS.charge, rated, fo);
      if (m.bat !== null && Math.abs(m.bat) >= 1) svg += lbl((a.x + b.x) / 2, (a.y + b.y) / 2 + 16, `${t(m.bat > 0 ? "discharging" : "charging")} ${fmt(m.bat)}`);
    }
    const half = L.consumerHalf || 54;
    if (L.battery2) {
      // In from the home's mains on the lower side, out on the upper one, to
      // the inverter or the home, through its own microinverter if it has one.
      const q = m.battery2, x = L.battery2.x + 46, y = L.battery2.y;
      const cin = { x: L.house.left - 2, y: L.house.by - 10 };
      svg += ieFlow(ieCubic(cin.x, cin.y, cin.x - 50, cin.y, x + 50, y + 26, x, y + 26), q.charge, IE_COLORS.charge, rated, fo);
      if (q.charge !== null && q.charge >= 1) svg += lbl((cin.x + x) / 2, (cin.y + y + 26) / 2 + 20, fmt(q.charge));
      const to = q.toInverter ? { x: L.inv.x - 22, y: L.inv.y + 36 } : { x: L.house.left - 2, y: L.house.by - 34 };
      const up = (p) => (q.toInverter ? ieCubic(p.x, p.y, p.x + 34, p.y, to.x, to.y + 34, to.x, to.y) : ieCubic(p.x, p.y, p.x + 20, p.y, to.x - 20, to.y, to.x, to.y));
      const on = q.discharge !== null && q.discharge >= 1;
      if (L.through) {
        const h = L.through, w = q.through.w;
        svg += ieFlow(ieCubic(x, y - 6, x + 28, y - 6, h.x - 46, h.y + 5, h.x - 18, h.y + 5), q.discharge, IE_COLORS.discharge, rated, fo);
        svg += ieFlow(up({ x: h.x + 18, y: h.y + 5 }), w, IE_COLORS.discharge, rated, fo);
        svg += `<g${hit(q.through.entity)}>${ieMicro(h.x, h.y, w !== null && w >= 1, animate, false, 34)}</g>`;
        if (q.through.name) svg += lbl(h.x, h.y - 7, q.through.name, "light");
        if (w !== null && w >= 1) svg += lbl(h.x, h.y + 25, fmt(w));
      } else {
        svg += ieFlow(up({ x, y: y - 6 }), q.discharge, IE_COLORS.discharge, rated, fo);
        if (on) svg += lbl((x + to.x) / 2 - 10, (y - 6 + to.y) / 2 - 8, fmt(q.discharge));
      }
    }
    // What the inverter and the second battery feed themselves.
    const fedFlow = (spec, cm) => {
      const idle = !(cm.w !== null && cm.w > ieOnW(cm.type));
      svg += `<g${dimOn && idle ? ' class="dim"' : ""}>${ieFlow(spec, cm.w, IE_COLORS.load, rated, fo)}</g>`;
    };
    L.invConsumers.forEach((p, i) => {
      const a = { x: L.inv.x + 32, y: L.inv.y + 8 }, b = { x: p.x - half, y: p.y };
      fedFlow(ieCubic(a.x, a.y, a.x + 60, a.y, b.x - 46, b.y, b.x, b.y), m.invConsumers[i]);
    });
    L.bat2Consumers.forEach((p, i) => {
      // Out of its left side and down, clear of its labels.
      const x0 = L.battery2.x - 40, y0 = L.battery2.y + 34, x1 = L.battery2.x - 63, bx = p.x - (L.light ? half : 46);
      fedFlow(ieChain(ieCubic(x0, y0, x1 + 4, y0, x1, y0 + 4, x1, y0 + 18), ieLine(x1, y0 + 18, x1, p.y - 14), ieCubic(x1, p.y - 14, x1, p.y - 3, x1 + 3, p.y, bx, p.y)), m.bat2Consumers[i]);
    });
    if (L.trunkX) {
      for (const g of ieSharedFlows(L, m.consumers.map((cm) => ({ w: cm.w, idle: !(cm.w !== null && cm.w > ieOnW(cm.type)) })))) {
        svg += `<g${dimOn && g.idle ? ' class="dim"' : ""}>${ieFlow(g.spec, g.w, IE_COLORS.load, rated, { ...fo, min: 1 })}</g>`;
      }
    }
    L.consumers.forEach((p, i) => {
      const cm = m.consumers[i];
      const n = L.consumers.length;
      const a = { x: L.house.right + 3, y: L.house.by - 30 + (n > 1 ? (i - (n - 1) / 2) * Math.min(9, 30 / (n - 1)) : 0) }, b = { x: p.x - half, y: p.y };
      let spec;
      if (L.trunkX) spec = null; // drawn by the shared line above
      else if (p.col) {
        // Into the second column: under the first column's drawing above,
        // across, then up to the consumer.
        // Light drawings leave a free band level with the second column's own.
        const x0 = p.x - (L.light ? IE_LIGHT_COL2_W : IE_COL2_W), gy = p.y + (L.light ? 0 : 19);
        spec = L.light
          ? ieChain(ieCubic(a.x, a.y, a.x + 46, a.y, x0 - 116, gy, x0 - 70, gy), ieLine(x0 - 70, gy, b.x, b.y))
          : ieChain(ieCubic(a.x, a.y, a.x + 46, a.y, x0 - 116, gy, x0 - 70, gy), ieLine(x0 - 70, gy, x0 + 62, gy), ieCubic(x0 + 62, gy, x0 + 80, gy, b.x - 14, b.y, b.x, b.y));
      } else spec = ieCubic(a.x, a.y, a.x + 46, a.y, b.x - 46, b.y, b.x, b.y);
      const idle = !(cm.w !== null && cm.w > ieOnW(cm.type));
      if (spec) svg += `<g${dimOn && idle ? ' class="dim"' : ""}>${ieFlow(spec, cm.w, IE_COLORS.load, rated, fo)}</g>`;
      p.children.forEach((q, j) => {
        const ch = cm.children[j];
        const ca = { x: p.x + (L.consumerRight || half - 2), y: p.y }, cb = { x: q.x - half, y: q.y };
        const cidle = !(ch.w !== null && ch.w > ieOnW(ch.type));
        svg += `<g${dimOn && cidle ? ' class="dim"' : ""}>${ieFlow(ieCubic(ca.x, ca.y, ca.x + 50, ca.y, cb.x - 50, cb.y, cb.x, cb.y), ch.w, IE_COLORS.load, rated, fo)}</g>`;
      });
    });

    /* ---- the house ---- */
    const homeEntity = (c.home && c.home.power_entity) || "";
    svg += `<g${hit(homeEntity)}>${ieHouse(L.house.x, L.house.by, m.home === null ? 0 : m.home / rated)}</g>`;
    svg += lbl(L.house.x, L.house.by + 22, (c.home && c.home.name) || t("home"), "nm");
    if (!(c.home && c.home.show_power === false)) svg += lbl(L.house.x, L.house.by + 40, fmt(m.home), "big");
    svg += `</svg>`;

    /* ---- the nodes drawn by HA Appliance Card ---- */
    const node = (pos, html, name, value, sub, entity, inactive, compact) =>
      `<div class="node${compact ? " cmp" : ""}${dimOn && inactive ? " dim" : ""}${entity && c.clickable !== false ? " hit" : ""}"${entity && c.clickable !== false ? ` data-entity="${esc(entity)}"` : ""} style="left:${f1(pos.x - 65)}px;top:${f1(pos.y - (compact ? 54 * IE_COMPACT_K : 54))}px">${html}<div class="nm">${esc(name)}</div><div class="vl">${esc(value)}</div>${sub ? `<div class="sb">${esc(sub)}</div>` : ""}</div>`;
    let nodes = "";
    if (L.pylon) nodes += node({ x: L.pylon.x, y: L.pylon.y }, iePylonHtml(m.grid !== null && Math.abs(m.grid) >= 1), "", "", "", "", false);
    if (L.grid) {
      const g = c.grid || {};
      const exp = m.grid !== null && m.grid < -1;
      const still = m.grid === null || Math.abs(m.grid) < 1;
      const kind = IE_METERS.includes(g.meter) ? g.meter : "box";
      const reading = m.grid === null ? "" : `${Math.round(Math.abs(m.grid))} ${kind === "linky" && !exp ? "VA" : "W"}`;
      const html = D.meter.draw("", { kind, lcd: reading, label: exp ? "SINJ" : "PAPP", exp, still, heavy: m.grid !== null && Math.abs(m.grid) > rated / 2, unav: m.grid === null });
      const sub = m.grid === null ? t("unavailable") : still ? "" : t(exp ? "export" : "import");
      nodes += node(L.grid, html, g.name || t("grid"), fmt(m.grid), sub, g.power_entity || g.import_entity || g.export_entity, still);
    }
    const batteryNode = (pos, b, w, soc, reserve) => {
      const mode = w === null && soc === null ? "unav" : w !== null && w < -1 ? "charging" : w !== null && w > 1 ? "discharging" : soc !== null && soc >= 99 ? "full" : "idle";
      const html = D.bat.draw("", { battery: { layout: b.drawing, level: soc, reserve, mode, low: soc !== null && reserve !== null && soc <= reserve } });
      const state = mode === "charging" ? t("charging") : mode === "discharging" ? t("discharging") : mode === "unav" ? t("unavailable") : t("idle");
      const sub = soc !== null ? `${Math.round(soc)} % · ${state}` : state;
      return node(pos, html, b.name || t("battery"), fmt(w), sub, b.power_entity || b.soc_entity || b.charge_entity || b.discharge_entity, mode === "idle" || mode === "full");
    };
    if (L.battery) nodes += batteryNode(L.battery, c.battery || {}, m.bat, m.soc, m.reserve);
    if (L.battery2) nodes += batteryNode(L.battery2, c.battery2 || {}, m.battery2.w, m.battery2.soc, m.battery2.reserve);
    // A consumer is drawn by HA Appliance Card when it is installed, as that
    // card draws it on its own page; otherwise by the drawings copied here.
    const acReady = typeof customElements !== "undefined" && !!customElements.get("ha-appliance-card");
    // A printer is drawn by HA Printer Card, the same way.
    const pcReady = typeof customElements !== "undefined" && !!customElements.get("ha-printer-card");
    const wantAc = [];
    // Light: the same drawing at half size, the name and power beside it.
    const lightNode = (pos, cm, html, on) => {
      const click = cm.entity && c.clickable !== false;
      return `<div class="lnode${dimOn && !on ? " dim" : ""}${click ? " hit" : ""}"${click ? ` data-entity="${esc(cm.entity)}"` : ""} style="left:${f1(pos.x - IE_LIGHT_HALF)}px;top:${f1(pos.y - 27)}px"><div class="lc"><div class="lk">${html}</div></div><div class="lt"><div class="nm">${esc(cm.name || t(cm.type))}</div><div class="vl">${esc(cm.w === null ? t("unavailable") : fmt(cm.w))}</div></div></div>`;
    };
    const consumerNode = (pos, cm, key) => {
      const on = cm.w !== null && cm.w > ieOnW(cm.type);
      let html;
      if (cm.type === IE_PRINTER_TYPE) {
        if (pcReady) {
          html = `<div class="ie-ac ie-pc" data-ac="${esc(key)}"></div>`;
          wantAc.push({ key, cm, kind: "printer" });
        } else html = iePlugHtml(on);
      } else if (cm.type !== "generic" && acReady) {
        html = `<div class="ie-ac" data-ac="${esc(key)}"></div>`;
        wantAc.push({ key, cm, kind: "appliance" });
      } else if (cm.type === "ev_charger") html = D.ev.draw("", { ev: { mode: on ? "charging" : "connected", plugged: true, flow: 0.5 } }).replace('class="machine', `style="--ie-ev:${on ? "#2196f3" : "#26a69a"}" class="machine`);
      else if (cm.type === "heat_pump") html = D.hp.draw("", { hpMode: on ? "space_heating" : "idle", noTank: true });
      else if (cm.type === "water_heater") html = D.wh.draw(on ? "heating" : "", { tankTemp: on ? 55 : 40 });
      else html = iePlugHtml(on);
      if (L.light) return lightNode(pos, cm, html, on);
      return node(pos, html, cm.name || t(cm.type), fmt(cm.w), cm.w === null ? t("unavailable") : "", cm.entity, !on, L.cmode === "compact");
    };
    L.consumers.forEach((p, i) => {
      const cm = m.consumers[i];
      nodes += consumerNode(p, cm, cm.key);
      p.children.forEach((q, j) => { nodes += consumerNode(q, cm.children[j], cm.children[j].key); });
    });
    L.invConsumers.forEach((p, i) => { nodes += consumerNode(p, m.invConsumers[i], m.invConsumers[i].key); });
    L.bat2Consumers.forEach((p, i) => { nodes += consumerNode(p, m.bat2Consumers[i], m.bat2Consumers[i].key); });
    const types = [...m.consumers, ...m.invConsumers, ...m.bat2Consumers].flatMap((k) => [k.type, ...k.children.map((x) => x.type)]);
    if (!acReady && types.some((x) => x !== "generic" && x !== IE_PRINTER_TYPE) && !this._acWait && typeof customElements !== "undefined" && customElements.whenDefined) {
      this._acWait = true;
      customElements.whenDefined("ha-appliance-card").then(() => { this._sig = null; if (this._hass) this._render(); });
    }
    if (!pcReady && types.includes(IE_PRINTER_TYPE) && !this._pcWait && typeof customElements !== "undefined" && customElements.whenDefined) {
      this._pcWait = true;
      customElements.whenDefined("ha-printer-card").then(() => { this._sig = null; if (this._hass) this._render(); });
    }

    this._wrap.innerHTML = `<div class="stage" style="width:${L.width}px;height:${L.height}px">${svg}${nodes}</div>`;
    this._mountAppliances(wantAc);
    this._stage = this._wrap.querySelector(".stage");
    const flows = this._wrap.querySelector("svg.ie-flows");
    // Rebuilding the SVG restarts its animations: fast-forward to wall-clock
    // time so the arrowheads keep their place across updates.
    if (flows && typeof flows.setCurrentTime === "function") flows.setCurrentTime(3600 + (Date.now() % 3600000) / 1000);
    this._fit();
  }
}
