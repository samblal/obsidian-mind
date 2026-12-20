// StudyFloat for iPhone: a study timer with a shelf of course spines, today's total against a 6h goal, a grade, and the week.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);

const P = (light, dark) => ({ light, dark });
const GOAL = 360, MAX_SESSION = 8 * 60;   // minutes: the 6h day, and the longest session that counts
const COURSES = [
  { id: "mech", name: "Mechanics", short: "Mechanics", tall: 0.86, color: P("#800953", "#FFA9D2") },
  { id: "py", name: "Python", short: "Python", tall: 0.72, color: P("#2B3A8C", "#B4BEFF") },
  { id: "calc", name: "Calculus 1", short: "Calculus", tall: 1, color: P("#0B5E50", "#86E3CF") },
  { id: "mm", name: "Math Methods 1", short: "Methods", tall: 0.8, color: P("#6E4210", "#F2C185") },
];
const S = system({ ground: P("#FFBFDC", "#3E162B"), well: P("#FFA3CF", "#53223B"), ink: P("#331123", "#FFECF4"), gray: P("#331123BF", "#FFECF4B8"), accent: P("#800953", "#FFA9D2"), muted: P("#331123B8", "#FFECF49E") });
const INK15 = { color: S.ink, opacity: 0.15 };

const hm = m => (m < 60 ? m + "m" : Math.floor(m / 60) + "h " + (m % 60) + "m");
const hShort = m => (m < 60 ? m + "m" : (Math.round(m / 6) / 10) + "h");
const grade = m => (m <= 0 ? "–" : m >= GOAL * 0.85 ? "A" : m >= GOAL * 0.7 ? "B" : m >= GOAL * 0.55 ? "C" : m >= GOAL * 0.4 ? "D" : "F");
const running = s => s.start > 0;
const exact = (s, now) => (running(s) ? Math.max(0, Math.min(Math.floor((now - s.start) / 60000), MAX_SESSION)) : 0);
const STEP = 30;   // drawings and words move in steps of 30 min while the timer runs; the hero counts live
const elapsed = (s, now) => Math.floor(exact(s, now) / STEP) * STEP;
const minsOn = (ctx, day, id) => { const s = ctx.state, d = (s.log || {})[day] || {}; return (d[id] || 0) + (running(s) && s.course === id && day === dayOf(ctx.now, ctx.timeZone) ? elapsed(s, ctx.now) : 0); };
const dayTotal = (ctx, day) => COURSES.reduce((a, c) => a + minsOn(ctx, day, c.id), 0);
const courseOf = s => COURSES.find(c => c.id === s.course) || COURSES[0];
const bank = ctx => {
  const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), m = exact(s, ctx.now);
  s.log = s.log || {};
  const d = s.log[today] || (s.log[today] = {});
  d[s.course] = (d[s.course] || 0) + m;
  for (const k of Object.keys(s.log)) if (+k < today - 70) delete s.log[k];
};

widget = {
  layout: 2,
  initialState: { course: "mech", start: 0, log: {} },
  refreshMinutes: 720,
  actions: {
    toggle(ctx) { if (running(ctx.state)) { bank(ctx); ctx.state.start = 0; } else ctx.state.start = ctx.now; },
    pick(ctx, a) { if (running(ctx.state)) { bank(ctx); ctx.state.start = ctx.now; } ctx.state.course = a.id; },
  },
  timeline(ctx) {
    const live = running(ctx.state) ? Array.from({ length: MAX_SESSION / STEP }, (_, i) => ({ at: ctx.state.start + (i + 1) * STEP * 60000 + 1000, state: {} })).filter(e => e.at > ctx.now) : [];
    return [...live, ...midnights(ctx.now)].sort((a, b) => a.at - b.at);
  },
  relevantNow(ctx) { return running(ctx.state); },
  render(ctx) {
    const f = ctx.family, s = ctx.state, on = running(s), c = courseOf(s), today = dayOf(ctx.now, ctx.timeZone), total = dayTotal(ctx, today);
    const { t, second, root, ink, ground, gray, muted } = S, wide = { maxWidth: "infinity" }, gap = Spacer({ minLength: 0 }), out = { horizontal: -4, bottom: -4 };
    const left = Math.max(0, GOAL - total), g = grade(total);
    const status = on ? second(c.short + (g === "–" ? "" : " · grade " + g)) : second(left > 0 ? hShort(left) + " to go" : "6h goal reached");
    const banked = COURSES.reduce((a, k) => a + (((s.log || {})[today] || {})[k.id] || 0), 0);
    const live = on && ctx.now - s.start < MAX_SESSION * 60000;
    const heroTotal = (font = 34) => live ? Text({ date: s.start - banked * 60000, style: "timer", font, weight: "bold", monospacedDigit: true, accentable: true, lineLimit: 1, minScale: 0.7, height: font * 1.2, maxWidth: "infinity", frameAlign: "leading" })
      : t(hm(total), font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, height: font * 1.2, maxWidth: "infinity", frameAlign: "leading" });
    const go = o => Button({ action: "toggle" }, HStack({ spacing: 6, height: 40, padding: { horizontal: 16 }, background: ink, clip: "capsule", ...o },
      Icon(on ? "pause" : "play", { label: on ? "Pause" : "Start", font: 17, weight: "semibold", style: "fill", color: ground }),
      f === "small" ? null : t(on ? "Pause" : "Start", 15, "semibold", { color: ground, padding: { trailing: 4 } })));
    const next = COURSES[(COURSES.indexOf(c) + 1) % COURSES.length];
    const swap = S.round("shuffle", "Next course, " + next.name, "pick", { id: next.id }, { color: ink, width: 40, height: 40, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, clip: "circle" });
    const tag = (o = {}) => ZStack({ width: 36, height: 44, label: "Grade " + (g === "–" ? "not yet" : g), ...o },
      Path({ d: [["M", 0, 0], ["L", 1, 0], ["L", 1, 1], ["L", .5, .8], ["L", 0, 1], ["Z"]], fill: S.accent }),
      t(g, 17, "bold", { color: ground, offset: { y: -4 } }));
    const shelf = (w, h) => {
      const sw = Math.min(28, (w - 8 * 3) / 4), sh = h - 4;
      return VStack({ spacing: 0, width: w, height: h, label: "Minutes by course today" },
        HStack({ spacing: 8, align: "bottom", height: sh }, COURSES.map(k => {
          const m = minsOn(ctx, today, k.id), bh = Math.round(k.tall * sh), share = Math.min(m / (GOAL / 2), 1);
          return ZStack({ align: "bottom", width: sw, height: sh, label: k.name + " " + hm(m) },
            ZStack({ align: "bottom", width: sw, height: bh, clip: "capsule" },
              Rectangle({ fill: { color: k.color, opacity: 0.25 }, width: sw, height: bh }),
              Rectangle({ fill: k.color, width: sw, height: share * bh })),
            Circle({ fill: k.id === c.id ? ink : "clear", width: 8, height: 8, offset: { y: -bh - 6 } }));
        })),
        Capsule({ fill: ink, height: 4, width: w }));
    };
    const week = weekOf(today, 0), weekMins = week.map(d => (d > today ? 0 : dayTotal(ctx, d))), weekSum = weekMins.reduce((a, b) => a + b, 0);
    const strip = (w, bh) => {
      const cw = Math.floor((w - 6 * 8) / 7);
      return VStack({ spacing: 6, align: "leading", maxWidth: "infinity" },
        HStack({ spacing: 0 }, t("This week", 15, "semibold"), gap, weekSum === 0 ? second("Day 1 starts today") : second(hm(weekSum) + " · avg " + hShort(Math.round(weekSum / (week.indexOf(today) + 1))), 15, { monospacedDigit: true })),
        HStack({ spacing: 8, align: "bottom" }, week.map((d, i) => VStack({ spacing: 4, width: cw },
          weekSum === 0 ? null : ZStack({ align: "bottom", width: cw, height: bh, label: sayDay(d, ctx.locale, { weekday: "long" }) + " " + hm(weekMins[i]) },
            Capsule({ fill: weekMins[i] > 0 || d === today ? (d === today ? S.accent : ink) : { color: ink, opacity: 0.25 }, width: Math.min(cw, 12), height: Math.max(Math.min(cw, 12), Math.min(weekMins[i] / GOAL, 1) * bh) })),
          weekSum === 0 ? t(sayDay(d, ctx.locale, { weekday: "narrow" }), 15, d === today ? "bold" : "regular", { label: sayDay(d, ctx.locale, { weekday: "long" }) + (d === today ? ", today" : ""), color: d === today ? ground : muted, width: Math.min(cw, 36), height: Math.min(cw, 36), background: d === today ? S.accent : "clear", clip: "circle", textAlign: "center" })
            : t(sayDay(d, ctx.locale, { weekday: "narrow" }), 13, d === today ? "bold" : "regular", { color: d === today ? ink : muted })))));
    };
    const pickTile = k => {
      const sel = k.id === c.id, m = minsOn(ctx, today, k.id);
      return Button({ action: "pick", args: { id: k.id } }, HStack({ spacing: 10, height: 44, padding: { horizontal: 10 }, maxWidth: "infinity", border: { color: sel ? k.color : { color: ink, opacity: 0.2 }, width: sel ? 2 : 1 }, cornerRadius: 12 },
        Capsule({ fill: k.color, width: 6, height: 26 }),
        VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, t(k.short, 13, "semibold"), t(hm(m), 13, "regular", { color: gray, monospacedDigit: true })),
        Icon(sel ? "check-circle" : "circle", { font: 17, style: sel ? "fill" : "regular", color: sel ? k.color : muted, label: sel ? "Selected" : "Not selected" })));
    };
    const grid = VStack({ spacing: 8, margin: { horizontal: -4 } }, [0, 2].map(i => HStack({ spacing: 8 }, pickTile(COURSES[i]), pickTile(COURSES[i + 1]))));
    const scale = rowH => VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, t("Grade by hours in a day", 15, "semibold", { height: 24 }),
      [["A", 0.85], ["B", 0.7], ["C", 0.55], ["D", 0.4]].map(([l, p]) => HStack({ spacing: 12, height: rowH, maxWidth: "infinity" },
        t(l, 15, "bold", { color: ground, background: S.accent, width: 28, height: 28, cornerRadius: 8, textAlign: "center" }), t(hm(Math.round(GOAL * p)) + " or more", 15, "regular"), gap)));
    const byCourse = (rowH, bw) => weekSum === 0 ? scale(rowH) : VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, t("Courses this week", 15, "semibold", { height: 24 }),
      COURSES.map(k => { const m = week.filter(d => d <= today).reduce((a, d) => a + minsOn(ctx, d, k.id), 0), sh = weekSum > 0 ? m / weekSum : 0;
        return VStack({ spacing: 6, height: rowH, maxWidth: "infinity", frameAlign: "leading" },
          HStack({ spacing: 0 }, t(k.name, 15, "regular"), gap, t(hm(m), 15, "semibold", { monospacedDigit: true })),
          ZStack({ align: "leading", height: 8, width: bw, clip: "capsule" }, Capsule({ fill: INK15, height: 8, width: bw }), Capsule({ fill: k.color, height: 8, width: Math.max(sh > 0 ? 8 : 0, sh * bw) }))); }));
    const top = (h, sw) => HStack({ spacing: 16, height: h, align: "top" },
      VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, second("Studied today"), heroTotal(34), status, gap, HStack({ spacing: 8, margin: { leading: -4 } }, go({ maxWidth: "infinity" }))),
      ZStack({ align: "topTrailing" }, shelf(sw, h), tag({ offset: { x: 8, y: -4 } })));
    const card = { ...root, spacing: 0, align: "leading" };
    if (f === "small") return VStack(card,
      HStack({ spacing: 0, align: "top" }, VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, second(c.short), heroTotal(28)), tag({ margin: { top: -4, trailing: -4 } })),
      second(on ? "Studying" : left > 0 ? hShort(left) + " to go" : "Goal reached"),
      gap, HStack({ spacing: 8, margin: out }, go(wide), swap));
    if (f === "medium") return HStack({ ...card, spacing: 20 },
      VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, second("Studied today"), heroTotal(34), status, gap, HStack({ spacing: 8, margin: out }, go(wide), swap)),
      ZStack({ align: "topTrailing" }, shelf(112, 122), tag({ offset: { x: 6, y: -4 } })));
    if (f === "extraWide") return HStack({ ...card, spacing: 32, align: "top" },
      VStack({ spacing: 0, maxWidth: "infinity" }, top(150, 132), gap, grid),
      VStack({ spacing: 0, maxWidth: "infinity" }, strip((ctx.width - 72) / 2, 36), gap, byCourse(46, (ctx.width - 72) / 2)));
    return VStack(card, top(128, 130), gap, strip(ctx.width - 40, 32), gap, grid,
      f === "extraLarge" ? VStack({ spacing: 0, padding: { top: 16 } }, byCourse(40, ctx.width - 40)) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const m = dayTotal(ctx, dayOf(ctx.now, ctx.timeZone)); return Gauge({ value: Math.min(m, GOAL), max: GOAL, valueLabel: hShort(m), label: "Study", style: "circularCapacity" }); },
    rectangular: ctx => { const m = dayTotal(ctx, dayOf(ctx.now, ctx.timeZone)), c = courseOf(ctx.state); return VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" },
      HStack({ spacing: 4 }, Icon("book-open", { font: 14, style: "fill" }), Text(running(ctx.state) ? c.short : "Study", { font: 15, weight: "semibold", lineLimit: 1 })),
      Text(hm(m) + " of 6h · " + grade(m), { font: 15, lineLimit: 1, minScale: 0.6 }),
      Progress({ value: Math.min(m, GOAL), total: GOAL })); },
    inline: ctx => Text("Studied " + hm(dayTotal(ctx, dayOf(ctx.now, ctx.timeZone))), { lineLimit: 1, minScale: 0.6 }),
  },
  control: ctx => (running(ctx.state) ? { title: "Pause study", value: "Studying", icon: "pause", action: "toggle" } : { title: "Start study", value: "Paused", icon: "play", action: "toggle" }),
};
