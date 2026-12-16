// From the config and the states to the numbers the card draws. Kept free of
// any markup so the tests can check the arithmetic on its own.
//
// Sign conventions, after the inversion options are applied:
//   grid    + import from the grid, - export to it
//   battery + discharge to the home, - charge from it
//   inverter + gives to the home, - draws from it (two_way only)

function ieModel(hass, cfg, recent) {
  const c = cfg || {};
  const solarCfg = c.solar || {};
  const strings = (Array.isArray(solarCfg.strings) ? solarCfg.strings : []).map((s, i) => {
    const sc = s || {};
    const panels = (Array.isArray(sc.panels) ? sc.panels : []).filter((p) => ieEntityOf(p)).map((p) => {
      const entity = ieEntityOf(p);
      return { entity, name: ieNameOf(p), w: ieWatts(hass, entity) };
    });
    const own = sc.power_entity ? ieWatts(hass, sc.power_entity) : null;
    const w = sc.power_entity ? own : ieSum(panels.map((p) => p.w));
    return { name: sc.name ? String(sc.name) : "", index: i, entity: sc.power_entity || "", panels, count: ieCount(sc.count), w };
  });

  const hasSolar = !!(solarCfg.power_entity || strings.length);
  let pv = null;
  if (solarCfg.power_entity) pv = ieWatts(hass, solarCfg.power_entity);
  else pv = ieSum(strings.map((s) => s.w));
  if (pv !== null && pv < 0) pv = 0;

  const inv = c.inverter || {};
  const showInverter = hasSolar && inv.show !== false && !solarCfg.microinverters;
  // One microinverter per panel (true), or one per string ("string"): the
  // dual and quad ones (APsystems DS3, Hoymiles HM-800) take two or four.
  const micro = solarCfg.microinverters === "string" ? "string" : solarCfg.microinverters ? "panel" : "";
  let invOut = inv.power_entity ? ieWatts(hass, inv.power_entity) : pv;
  // An inverter with its own battery may also charge it from the mains: its
  // power then keeps its sign, and the flow to the home turns round.
  const twoWay = showInverter && !!inv.two_way && !!inv.power_entity;
  if (invOut !== null && inv.invert) invOut = -invOut;
  if (invOut !== null && invOut < 0 && !twoWay) invOut = 0;

  const g = c.grid || {};
  const hasGrid = !!(g.power_entity || g.import_entity || g.export_entity);
  let grid = null;
  if (g.power_entity) {
    grid = ieWatts(hass, g.power_entity);
    if (grid !== null && g.invert) grid = -grid;
  } else if (g.import_entity || g.export_entity) {
    const imp = ieWatts(hass, g.import_entity);
    const exp = ieWatts(hass, g.export_entity);
    if (imp !== null || exp !== null) grid = Math.abs(imp || 0) - Math.abs(exp || 0);
  }

  const b = c.battery || {};
  const hasBattery = !!(b.power_entity || b.soc_entity);
  // A battery on the inverter's DC side (hybrid inverters, a PowerStream on
  // its station) charges and discharges through it, not through the home.
  const batteryOnInverter = hasBattery && b.coupling === "inverter" && showInverter;
  let bat = b.power_entity ? ieWatts(hass, b.power_entity) : null;
  if (bat !== null && b.invert) bat = -bat;
  const soc = b.soc_entity ? ieNum(hass, b.soc_entity) : null;
  const reserve = ieReserve(hass, b);

  // A second battery, a portable station for instance: charged from the mains
  // and giving back to the home, or into the inverter (its AC socket) through
  // a microinverter of its own. One signed sensor, or one for each way.
  const b2 = c.battery2 || {};
  const hasBattery2 = !!(b2.power_entity || b2.soc_entity || b2.charge_entity || b2.discharge_entity);

  // A consumer may feed others (a UPS feeding the router and a mini PC): its
  // children hang from it, one level deep.
  const consumerOf = (x, key) => {
    const entity = ieEntityOf(x);
    const type = x && typeof x.type === "string" && /^[a-z0-9_]+$/.test(x.type) ? x.type : "generic";
    const kids = !key.includes("-") && x && Array.isArray(x.children) ? x.children.map((k, j) => [k, j]).filter(([k]) => ieEntityOf(k)).map(([k, j]) => consumerOf(k, `${key}-${j}`)) : [];
    const fedBy = x && x.fed_by === "inverter" && showInverter ? "inverter" : x && x.fed_by === "battery2" && hasBattery2 ? "battery2" : "";
    return { entity, key, fedBy, name: ieNameOf(x), type, w: ieWatts(hass, entity), appliance: x && typeof x.appliance === "object" ? x.appliance : null, children: kids };
  };
  let all = (Array.isArray(c.consumers) ? c.consumers : []).map((x, i) => [x, i]).filter(([x]) => ieEntityOf(x)).map(([x, i]) => consumerOf(x, `c${i}`));
  // Only the consumers at work, when asked: below the threshold (or
  // unavailable) they leave the card, unless they were at work a moment ago
  // (the card passes those in recent, so a consumer on the edge does not
  // come and go with every reading). A consumer stays while one it feeds works.
  // What the second battery's own outputs give, hidden consumers included.
  const b2Loads = ieSum(all.filter((k) => k.fedBy === "battery2").map((k) => k.w)) || 0;
  const below = ieHideBelow(c);
  if (below !== null) {
    const working = (k) => (k.w !== null && k.w > below) || (recent && recent.has(k.key));
    all = all.map((k) => ({ ...k, children: k.children.filter(working) })).filter((k) => working(k) || k.children.length);
  }
  // Fed by the inverter or the second battery, a consumer stands beside it,
  // and what it feeds follows it there.
  const fedFrom = (src) => all.filter((k) => k.fedBy === src).flatMap((k) => [{ ...k, children: [] }, ...k.children]);
  const invConsumers = fedFrom("inverter"), bat2Consumers = fedFrom("battery2");
  const consumers = all.filter((k) => !k.fedBy);

  let battery2 = null;
  if (hasBattery2) {
    let w = b2.power_entity ? ieWatts(hass, b2.power_entity) : null;
    if (w !== null && b2.invert) w = -w;
    let charge = w === null ? null : Math.max(0, -w), discharge = w === null ? null : Math.max(0, w);
    if (b2.charge_entity) { const v = ieWatts(hass, b2.charge_entity); charge = v === null ? null : Math.abs(v); }
    if (b2.discharge_entity) { const v = ieWatts(hass, b2.discharge_entity); discharge = v === null ? null : Math.abs(v); }
    // What the battery itself gives (+) or takes (-): with a sensor for each
    // way, mains power passing straight to its outputs is not a charge.
    if (w === null && (charge !== null || discharge !== null)) w = (discharge || 0) + b2Loads - (charge || 0);
    const th = b2.through && typeof b2.through === "object" ? b2.through : null;
    const thW = th && th.power_entity ? ieWatts(hass, th.power_entity) : null;
    battery2 = {
      w, charge, discharge, toInverter: b2.coupling === "inverter" && showInverter,
      soc: b2.soc_entity ? ieNum(hass, b2.soc_entity) : null, reserve: ieReserve(hass, b2),
      through: th ? { name: ieNameOf(th), entity: th.power_entity || "", w: thW === null ? discharge : Math.abs(thW) } : null,
    };
  }

  // The home: its own sensor when given, otherwise what comes in.
  const h = c.home || {};
  let home = null, homeComputed = false;
  if (h.power_entity) home = ieWatts(hass, h.power_entity);
  else {
    const viaHome = batteryOnInverter ? null : bat;
    const via2 = battery2 && (battery2.charge !== null || battery2.discharge !== null)
      ? (battery2.toInverter ? 0 : battery2.discharge || 0) - (battery2.charge || 0) : null;
    const parts = [hasSolar ? invOut : null, grid, viaHome, via2];
    if (parts.some((v) => v !== null)) {
      home = Math.max(0, (invOut || 0) + (grid || 0) + (viaHome || 0) + (via2 || 0));
      homeComputed = true;
    }
  }

  return { strings, hasSolar, pv, showInverter, twoWay, invOut, hasGrid, grid, hasBattery, batteryOnInverter, bat, soc, reserve, battery2, consumers, invConsumers, bat2Consumers, home, homeComputed, micro, optimizers: !micro && !!solarCfg.optimizers };
}

// How many panels stand for a string given by its power alone, 0 when unsaid.
function ieCount(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(40, n) : 0;
}

// The reserve: a sensor or a number entity when given, else the fixed value.
function ieReserve(hass, b) {
  const v = b.reserve_entity ? ieNum(hass, b.reserve_entity) : null;
  if (v !== null) return v;
  return b.reserve !== "" && b.reserve !== null && b.reserve !== undefined && Number.isFinite(+b.reserve) ? +b.reserve : null;
}

// The power under which consumers are hidden, or null to show them all.
function ieHideBelow(c) {
  const v = c && c.consumers_hide_below;
  return v === "" || v === null || v === undefined || !Number.isFinite(+v) ? null : Math.max(0, +v);
}

// Every entity the card reads: the card only redraws when one of them moves.
function ieWatched(cfg) {
  const c = cfg || {};
  const out = [];
  const add = (e) => { if (e) out.push(e); };
  const s = c.solar || {};
  add(s.power_entity);
  for (const st of s.strings || []) {
    add(st && st.power_entity);
    for (const p of (st && st.panels) || []) add(ieEntityOf(p));
  }
  add((c.inverter || {}).power_entity);
  const g = c.grid || {};
  add(g.power_entity); add(g.import_entity); add(g.export_entity);
  const b = c.battery || {};
  add(b.power_entity); add(b.soc_entity); add(b.reserve_entity);
  const b2 = c.battery2 || {};
  add(b2.power_entity); add(b2.charge_entity); add(b2.discharge_entity); add(b2.soc_entity); add(b2.reserve_entity); add((b2.through || {}).power_entity);
  add((c.home || {}).power_entity);
  for (const x of c.consumers || []) {
    add(ieEntityOf(x));
    for (const k of (x && x.children) || []) add(ieEntityOf(k));
  }
  return out;
}

// The light style and the zoom cap, read from the config.
function ieStyle(c) { return IE_STYLES.includes(c && c.style) ? c.style : "drawn"; }
function ieMaxScale(c) {
  const v = c && c.max_scale;
  if (v === "" || v === null || v === undefined || !Number.isFinite(+v)) return IE_SCALE_DEFAULT;
  return Math.max(IE_SCALE_MIN, Math.min(IE_SCALE_MAX, +v));
}
