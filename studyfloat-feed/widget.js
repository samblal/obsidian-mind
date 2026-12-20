// StudyFloat for iPhone, fed by StudyFloat on the Mac: it publishes data.json every 30 minutes and at each start or pause.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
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
const OLD = 2 * 3600000;   // data older than 2 h: the Mac stopped sending
const COLORS = [P("#800953", "#FFA9D2"), P("#2B3A8C", "#B4BEFF"), P("#0B5E50", "#86E3CF"), P("#6E4210", "#F2C185")];
const S = system({ ground: P("#FFBFDC", "#3E162B"), well: P("#FFA3CF", "#53223B"), ink: P("#331123", "#FFECF4"), gray: P("#331123BF", "#FFECF4B8"), accent: P("#800953", "#FFA9D2"), muted: P("#331123B8", "#FFECF49E") });
const INK15 = { color: S.ink, opacity: 0.15 };
const hm = m => (m < 60 ? m + "m" : Math.floor(m / 60) + "h " + (m % 60) + "m");
const hShort = m => (m < 60 ? m + "m" : (Math.round(m / 6) / 10) + "h");
const num = v => (typeof v === "number" && isFinite(v) && v > 0 ? Math.round(v) : 0);
const str = v => (typeof v === "string" ? v : "");

// What the Mac sent, read for today. Its minutes count up to "at", the running session too.
const view = ctx => {
  const d = ctx.state.d, today = dayOf(ctx.now, ctx.timeZone);
  if (!d || (!(Array.isArray(d.courses) && d.courses.length) && !(Array.isArray(d.week) && d.week.length))) return { none: true, today, goal: 360, courses: [], week: [], total: 0, grade: "–" };
  const at = Date.parse(d.at), fresh = dayOf(str(d.day) || at, ctx.timeZone) === today, goal = num(d.goal) || 360;
  const courses = (Array.isArray(d.courses) ? d.courses : []).slice(0, 4).map((c, i) => ({ name: str(c?.name) || "Course " + (i + 1), min: fresh ? num(c?.min) : 0, color: COLORS[i] }));
  const total = courses.reduce((a, c) => a + c.min, 0), byDay = new Map();
  for (const w of Array.isArray(d.week) ? d.week : []) { const day = dayOf(str(w?.day), ctx.timeZone); if (day === day) byDay.set(day, num(w?.min)); }
  if (fresh) byDay.set(today, total);
  const run = fresh && d.run && typeof d.run === "object" && str(d.run.course) && ctx.now - at < OLD ? { course: str(d.run.course) } : null;
  return { today, at, goal, courses, total, byDay, run, old: !(ctx.now - at < OLD), grade: fresh && str(d.grade) ? str(d.grade).slice(0, 2) : "–" };
};

widget = {
  layout: 2,
  initialState: { d: null },
  refreshMinutes: 60,
  async load(ctx) { const d = storage.get("data", null); ctx.state.d = d && typeof d === "object" && typeof d.at === "string" ? d : null; },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  timeline(ctx) {
    const at = Date.parse(ctx.state.d?.at), stale = at + OLD;
    return [...(stale > ctx.now ? [{ at: Math.max(stale, ctx.now + 60000), state: {} }] : []), ...midnights(ctx.now)].sort((a, b) => a.at - b.at);
  },
  relevantNow(ctx) { return !!view(ctx).run; },
  render(ctx) {
    const f = ctx.family, v = view(ctx), { t, second, root, ink, ground, gray, muted } = S, gap = Spacer({ minLength: 0 });
    const left = Math.max(0, v.goal - v.total), goalH = hShort(v.goal);
    const heroTotal = (font = 34) => v.run ? Text({ date: v.at - v.total * 60000, style: "timer", font, weight: "bold", monospacedDigit: true, accentable: true, lineLimit: 1, minScale: 0.7, height: font * 1.2, maxWidth: "infinity", frameAlign: "leading" })
      : t(hm(v.total), font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.7, height: font * 1.2, maxWidth: "infinity", frameAlign: "leading" });
    const status = second(v.none ? "Waiting for your Mac" : v.old ? "Last sent from your Mac" : v.run ? "Studying " + v.run.course : left > 0 ? hShort(left) + " to go of " + goalH : goalH + " goal reached", 15, { minScale: 0.8 });
    const meta = v.none ? second("StudyFloat sends it", 13, { color: muted }) : v.old ? Text({ date: v.at, style: "relative", font: 13, color: muted, lineLimit: 1 })
      : second(v.run ? "Live from your Mac" : "From your Mac", 13, { color: muted });
    const refresh = S.round("arrow-clockwise", "Refresh", "refresh", undefined, { frameAlign: "trailing" });
    const tag = (o = {}) => ZStack({ width: 36, height: 44, label: v.grade === "–" ? "Grade not yet" : "Grade", ...o },
      Path({ d: [["M", 0, 0], ["L", 1, 0], ["L", 1, 1], ["L", .5, .8], ["L", 0, 1], ["Z"]], fill: S.accent }),
      t(v.grade, 17, "bold", { color: ground, offset: { y: -4 } }));
    const TALL = [0.86, 0.72, 1, 0.8];
    const shelf = (w, h) => {
      const n = Math.max(v.courses.length, 1), sw = Math.min(28, (w - 8 * (n - 1)) / n), sh = h - 4;
      return VStack({ spacing: 0, width: w, height: h, label: "Minutes by course today" },
        HStack({ spacing: 8, align: "bottom", height: sh }, v.courses.length ? v.courses.map((k, i) => {
          const bh = Math.round(TALL[i % 4] * sh), share = Math.min(k.min / (v.goal / 2), 1);
          return ZStack({ align: "bottom", width: sw, height: sh },
            ZStack({ align: "bottom", width: sw, height: bh, clip: "capsule" },
              Rectangle({ fill: { color: k.color, opacity: 0.25 }, width: sw, height: bh }),
              Rectangle({ fill: k.color, width: sw, height: share * bh })),
            Circle({ fill: v.run?.course === k.name ? ink : "clear", width: 8, height: 8, offset: { y: -bh - 6 } }));
        }) : Icon("books", { font: 40, style: "duotone", color: ink, fill: S.accent, label: "No courses yet" })),
        Capsule({ fill: ink, height: 4, width: w }));
    };
    const week = weekOf(v.today, 0), weekMins = week.map(d => (d > v.today ? 0 : v.byDay?.get(d) || 0)), weekSum = weekMins.reduce((a, b) => a + b, 0);
    const strip = (w, bh, r = false) => {
      const cw = Math.floor((w - 6 * 8) / 7);
      return VStack({ spacing: 6, align: "leading", maxWidth: "infinity", label: "This week" },
        HStack({ spacing: 0 }, t("This week", 15, "semibold"), gap, weekSum === 0 ? second("Starts with today") : second(hm(weekSum) + " · avg " + hShort(Math.round(weekSum / (week.indexOf(v.today) + 1))), 15, { monospacedDigit: true }), r ? refresh : null),
        HStack({ spacing: 8, align: "bottom" }, week.map((d, i) => VStack({ spacing: 4, width: cw },
          weekSum === 0 ? null : ZStack({ align: "bottom", width: cw, height: bh },
            Capsule({ fill: weekMins[i] > 0 || d === v.today ? (d === v.today ? S.accent : ink) : { color: ink, opacity: 0.25 }, width: Math.min(cw, 12), height: Math.max(Math.min(cw, 12), Math.min(weekMins[i] / v.goal, 1) * bh) })),
          weekSum === 0 ? t(sayDay(d, ctx.locale, { weekday: "narrow" }), 15, d === v.today ? "bold" : "regular", { color: d === v.today ? ground : muted, width: Math.min(cw, 36), height: Math.min(cw, 36), background: d === v.today ? S.accent : "clear", clip: "circle", textAlign: "center" })
            : t(sayDay(d, ctx.locale, { weekday: "narrow" }), 13, d === v.today ? "bold" : "regular", { color: d === v.today ? ink : muted })))));
    };
    const tile = k => HStack({ spacing: 10, height: 40, maxWidth: "infinity" },
      Capsule({ fill: k.color, width: 6, height: 28 }),
      VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, t(k.name, 13, "semibold", { minScale: 0.8 }), t(hm(k.min), 13, "regular", { color: gray, monospacedDigit: true })));
    const grid = v.courses.length ? VStack({ spacing: 8 }, [0, 2].filter(i => v.courses[i]).map(i => HStack({ spacing: 16 }, tile(v.courses[i]), v.courses[i + 1] ? tile(v.courses[i + 1]) : Spacer({ minLength: 0 }))))
      : HStack({ spacing: 10, height: 88 }, Icon("laptop", { font: 28, style: "duotone", color: ink, fill: S.accent }), VStack({ align: "leading", spacing: 4, maxWidth: "infinity" }, t("Courses come from your Mac", 15, "semibold", { minScale: 0.8 }), second("Start StudyFloat there", 13)));
    const bars = (rowH, bw) => VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, t("Courses today", 15, "semibold", { height: 24 }),
      v.courses.length ? v.courses.map(k => VStack({ spacing: 6, height: rowH, maxWidth: "infinity", frameAlign: "leading" },
        HStack({ spacing: 0 }, t(k.name, 15, "regular"), gap, t(hm(k.min), 15, "semibold", { monospacedDigit: true })),
        ZStack({ align: "leading", height: 8, width: bw, clip: "capsule" }, Capsule({ fill: INK15, height: 8, width: bw }), Capsule({ fill: k.color, height: 8, width: Math.max(k.min > 0 ? 8 : 0, Math.min(k.min / v.goal, 1) * bw) }))))
        : [second("They show here when StudyFloat on your Mac sends its first update.", 15, { lineLimit: 2, height: rowH })]);
    const step = (n, title, line) => HStack({ spacing: 12, height: 52, maxWidth: "infinity" }, t(n, 17, "bold", { color: ground, background: S.accent, width: 36, height: 36, clip: "circle", textAlign: "center" }),
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity", frameAlign: "leading" }, t(title, 15, "semibold", { minScale: 0.8 }), second(line, 13, { minScale: 0.8 })));
    const empty = () => VStack({ spacing: 8, align: "leading", maxWidth: "infinity" }, t("How it fills", 15, "semibold", { height: 24 }),
      step("1", "Open StudyFloat on your Mac", "Start the timer on a course"),
      step("2", "It sends your time here", "Every 30 min, and at start or pause"),
      step("3", "Your day shows on the phone", "Minutes per course, grade and week"));
    const shelfBox = (w, h, r = true) => VStack({ spacing: 0, width: w, height: h }, HStack({ spacing: 0, height: 44, align: "top" }, tag({ margin: { top: -4 } }), gap, r ? refresh : null), shelf(w, h - 44));
    const top = (h, sw, r = true) => HStack({ spacing: 16, height: h, align: "top" },
      VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, second("Studied today"), heroTotal(34), status, gap, meta), shelfBox(sw, h, r));
    const card = { ...root, spacing: 0, align: "leading" };
    if (f === "small") return VStack(card,
      HStack({ spacing: 0, align: "top" }, VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, second("Today"), heroTotal(28)), tag({ margin: { top: -4, trailing: -4 } })),
      second(v.none ? "Waiting for Mac" : v.run ? v.run.course : left > 0 ? hShort(left) + " to go" : "Goal reached", 15, { minScale: 0.8 }),
      gap, meta);
    if (f === "medium") return HStack({ ...card, spacing: 20 },
      VStack({ spacing: 0, align: "leading", maxWidth: "infinity" }, second("Studied today"), heroTotal(34), status, gap, meta), shelfBox(112, 122));
    if (f === "extraWide") return HStack({ ...card, spacing: 32, align: "top" },
      VStack({ spacing: 0, maxWidth: "infinity" }, top(150, 132, false), gap, v.courses.length ? grid : strip((ctx.width - 72) / 2, 36)),
      VStack({ spacing: 0, maxWidth: "infinity" }, v.courses.length ? strip((ctx.width - 72) / 2, 36, true) : HStack({ spacing: 0, height: 32 }, gap, refresh), gap, v.courses.length ? bars(44, (ctx.width - 72) / 2) : empty()));
    if (f === "extraLarge") return VStack(card, top(128, 130), gap, strip(ctx.width - 40, 48), gap, v.courses.length ? VStack({ spacing: 16 }, grid, bars(40, ctx.width - 40)) : empty());
    return VStack(card, top(128, 130), gap, strip(ctx.width - 40, 32), gap, grid);
  },
  leftOut: { small: ["refresh"] },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: Math.min(v.total, v.goal), max: v.goal, valueLabel: hShort(v.total), label: "Study", style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" },
      HStack({ spacing: 4 }, Icon("book-open", { font: 14, style: "fill" }), Text(v.run ? v.run.course : "Study", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })),
      Text(hm(v.total) + " of " + hShort(v.goal) + " · " + v.grade, { font: 15, lineLimit: 1, minScale: 0.6 }),
      Progress({ value: Math.min(v.total, v.goal), total: v.goal })); },
    inline: ctx => Text("Studied " + hm(view(ctx).total), { lineLimit: 1, minScale: 0.6 }),
  },
};
