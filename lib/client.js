window.__ModuleLoader__.load({id:"dsh-manuscript-checker",factory:(require)=>{const __paperlensLoad=()=>require.async("./client.worker.js");var module={exports:{}};var exports=module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.js
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(client_exports);
var import_react = require("react");

// src/study-images.js
var examples = Object.freeze({
  blot: { name: "Western blot 条带", short: "条带", note: "相似泳道、条带边缘和浅色背景", seed: 7327 },
  sparse: { name: "稀疏荧光", short: "荧光", note: "暗底上分散的亮点与细小光晕", seed: 14533 },
  faint: { name: "低对比度", short: "弱纹理", note: "灰度接近的连续纹理与轻微噪声", seed: 20809 }
});
var width = 552;
var height = 324;
var clamp = (x) => Math.min(255, Math.max(0, Math.round(x)));
var stream = (seed) => () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
function layer(random, d) {
  const n = Math.ceil(width / d) + 2;
  const v = Float32Array.from({ length: n * (Math.ceil(height / d) + 2) }, () => 2 * random() - 1);
  return (x, y) => {
    const a = x / d, b = y / d, i = Math.floor(a), j = Math.floor(b), u = a - i, t = b - j, k = i + n * j;
    return (v[k] * (1 - u) + v[k + 1] * u) * (1 - t) + (v[k + n] * (1 - u) + v[k + n + 1] * u) * t;
  };
}
function bands(noise, rand, options2) {
  const base = 203 + rand() * 28, bias = rand() * 6 - 3;
  const rows = Array.from({ length: 3 }, (_, row) => Array.from({ length: 9 }, (_2, lane) => ({
    x: 36 + 60 * lane + rand() * 6 - 3,
    y: 80 + 90 * row + rand() * 8 - 4 + bias * (lane - 4) * 0.25,
    a: 15 + rand() * 9,
    b: 3.5 + rand() * 5.7,
    angle: rand() * 0.18 - 0.09,
    intensity: 66 + rand() * 131,
    curve: rand() * 5 - 2.5,
    phase: rand() * 7
  })));
  return (x, y) => {
    const z = rows[Math.min(2, Math.max(0, Math.round((y - 80) / 90)))][Math.min(8, Math.max(0, Math.round((x - 36) / 60)))];
    const u = (x - z.x) / z.a, shift = z.curve * u * u + z.angle * (x - z.x) + Math.sin(z.phase + u * 3) * 0.85;
    const v = (y - z.y - shift - noise[1](x, y) * 0.95) / z.b;
    const shape = Math.exp(-0.83 * u ** 4 - 0.65 * v * v);
    const grain = 1.7 * noise[0](x, y) + 1.9 * noise[2](x, y) + 5 * noise[3](x, y);
    const body = z.intensity * (1 + 0.18 * noise[1](x, y) + 0.092 * noise[0](x, y)) * shape;
    return base + grain - body * (options2.faded ? 0.5 : 1) + (rand() - 0.5) * 5;
  };
}
function spots(noise, rand, options2) {
  const field = new Float32Array(width * height);
  const count = options2.thin ? 48 : 104;
  for (let i = 0; i < count; i++) {
    const cx = 12 + rand() * (width - 24), cy = 37 + rand() * (height - 57);
    const a = 1 + rand() * 3.6, b = a * (0.62 + rand() * 0.65);
    const light = (63 + rand() * 159) * (options2.faded ? 0.55 : 1);
    const angle = rand() * Math.PI, c = Math.cos(angle), s = Math.sin(angle);
    for (let y = Math.max(0, Math.floor(cy - 19)); y < Math.min(cy + 20, height); y++)
      for (let x = Math.max(0, Math.floor(cx - 19)); x < Math.min(cx + 20, width); x++) {
        const dx = x - cx, dy = y - cy, u = (c * dx + s * dy) / a, v = (c * dy - s * dx) / b;
        const d = u * u + v * v;
        field[y * width + x] += light * (0.88 * Math.exp(-0.78 * d) + 0.12 * Math.exp(-0.17 * d)) * (1 + 0.12 * noise[0](x, y));
      }
  }
  return (x, y) => 7 + field[y * width + x] + (rand() - 0.5) * 3 + 0.94 * noise[2](x, y);
}
function faintField(noise, rand, options2) {
  const base = 111 + rand() * 34, gain = options2.faded ? 0.55 : 1;
  return (x, y) => base + gain * (4 * noise[0](x, y) + 6 * noise[1](x, y) + 8 * noise[2](x, y) + 8 * noise[3](x, y)) + (rand() - 0.5) * 2;
}
function synthetic(type, seed, options2 = {}) {
  const rand = stream(seed), noise = [2, 5, 13, 31].map((d) => layer(rand, d));
  const fn = { blot: bands, sparse: spots, faint: faintField }[type](noise, rand, options2);
  const gray = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) gray[y * width + x] = clamp(fn(x, y));
  return { w: width, h: height, width, height, gray };
}
var digits = ["75557", "26227", "71747", "71717", "55711", "74717", "74757", "71111", "75757", "75717"];
function label(f, text, x, y, ink, k = 3) {
  for (const c of text) {
    const rows = digits[Number(c)];
    if (rows) {
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (+rows[j] & 4 >> i)
        for (let t = 0; t < k; t++) {
          const p = (y + j * k + t) * f.w + x + i * k;
          f.gray.fill(ink, p, p + k);
        }
    }
    x += 4 * k;
  }
}
function annotate(f, type) {
  const dark = type === "sparse", ink = dark ? 241 : 40;
  f.gray.fill(dark ? 6 : type === "faint" ? 132 : 238, 0, f.w * 29);
  if (type === "blot") {
    for (let i = 0; i < 9; i++) label(f, String(i + 1), 32 + i * 60, 7, ink);
  } else {
    label(f, "20", f.w - 133, 8, ink);
    for (let y = 13; y < 17; y++) f.gray.fill(ink, y * f.w + f.w - 100, y * f.w + f.w - 16);
  }
  return f;
}
function copyPatch(src, dst, truth, seed = 127) {
  const { sx, sy, dx, dy, w, h: h2, angle, scale, mirror, shift = 0, noise = 0 } = truth;
  const c = Math.cos(angle * Math.PI / 180) / scale, s = Math.sin(angle * Math.PI / 180) / scale;
  const input = src === dst ? src.gray.slice() : src.gray, rand = stream(seed);
  for (let y = 0; y < dst.h; y++) for (let x = 0; x < dst.w; x++) {
    const X = x - dx, Y = y - dy, u = (X * c + Y * s) * (mirror ? -1 : 1), v = Y * c - X * s;
    if (Math.abs(u) > w / 2 || Math.abs(v) > h2 / 2) continue;
    const px = u + sx, py = v + sy, i = Math.floor(px), j = Math.floor(py);
    if (i < 0 || j < 0 || i >= src.w - 1 || j >= src.h - 1) continue;
    const a = px - i, b = py - j, k = j * src.w + i;
    const val = (1 - b) * ((1 - a) * input[k] + a * input[k + 1]) + b * ((1 - a) * input[k + src.w] + a * input[k + src.w + 1]);
    dst.gray[y * dst.w + x] = clamp(val + shift + (rand() - 0.5) * noise);
  }
  return dst;
}
var poses = Object.freeze({
  blot: { sx: 148, sy: 124, dx: 390, dy: 216, w: 224, h: 158, angle: 5, scale: 0.94, mirror: false },
  sparse: { sx: 154, sy: 156, dx: 388, dy: 179, w: 234, h: 182, angle: 23, scale: 0.87, mirror: false },
  faint: { sx: 156, sy: 145, dx: 386, dy: 195, w: 222, h: 166, angle: -17, scale: 1.05, mirror: false }
});
function studyImages(type, seed = examples[type].seed) {
  const frames = [0, 1, 2].map((id2) => synthetic(type, seed + 113 * id2));
  const pair = { ...poses[type] };
  const intra = { sx: 126, sy: 128, dx: 411, dy: 213, w: 202, h: 150, angle: 0, scale: 1, mirror: false };
  copyPatch(frames[0], frames[1], pair);
  copyPatch(frames[2], frames[2], intra);
  frames.forEach((f, i) => {
    annotate(f, type);
    f.name = examples[type].short + "-" + "ABC"[i] + ".png";
  });
  return { frames, targets: [{ source: 0, target: 1, ...pair }, { source: 2, target: 2, ...intra }] };
}

// src/study-legend.js
var legendExample = { name: "仅共用图例", short: "图例对照", note: "两张独立条带图，共用标号和图例" };
var studyOptions = { ...examples, legend: legendExample };
function symbols(f, type) {
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    const x = 345 + i * 43, y = 53 + 40 * j;
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= 7.2) f.gray[(y + dy) * f.w + x + dx] = type === "sparse" ? 230 - 25 * i : 20 + 19 * i;
      if (dy >= -1 && dy <= 1 && dx >= -7) f.gray[(y + dy) * f.w + x + dx + 19] = type === "sparse" ? 237 : 19;
    }
  }
}
function legendImages() {
  const frames = [0, 7].map((offset, i) => {
    const f = annotate(synthetic("blot", 595667 + 7e3 + offset), "blot");
    symbols(f, "blot");
    f.name = legendExample.short + "-" + "AB"[i] + ".png";
    return f;
  });
  return { frames, targets: [] };
}

// src/study-media.js
function pixelsOf(frame, colour) {
  const rgba = new Uint8ClampedArray(frame.gray.length * 4);
  for (let i = 0, k = 0; i < frame.gray.length; i++, k += 4) {
    const v = frame.gray[i], d = colour ? Math.min(Math.floor(v * 0.9), Math.floor((255 - v) * 1.38)) : 0;
    const r = v - d, b = v - Math.floor(0.7 * d), g = v + Math.round((77 * d + 29 * (v - b)) / 150);
    rgba[k] = r;
    rgba[k + 1] = g;
    rgba[k + 2] = b;
    rgba[k + 3] = 255;
  }
  return rgba;
}
function paint(canvas, frame, type) {
  canvas.width = frame.w;
  canvas.height = frame.h;
  const image = new ImageData(pixelsOf(frame, type === "sparse"), frame.w, frame.h);
  canvas.getContext("2d").putImageData(image, 0, 0);
}
function paintSwatches(root) {
  for (const el of root.querySelectorAll("[data-swatch]")) {
    const type = el.dataset.swatch;
    const frame = type === "legend" ? legendImages().frames[0] : annotate(synthetic(type, examples[type].seed), type);
    paint(el, frame, type);
  }
}
async function studyFiles(type, signal) {
  const { frames, targets } = type === "legend" ? legendImages() : studyImages(type);
  const canvas = document.createElement("canvas"), files = [];
  try {
    for (const frame of frames) {
      signal.throwIfAborted();
      paint(canvas, frame, type);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw Error("浏览器无法生成演示图，请重新打开页面。");
      const file = new File([blob], frame.name, { type: "image/png" });
      files.push({ file, name: frame.name });
    }
    return { files, targets };
  } finally {
    canvas.width = 1;
    canvas.height = 1;
  }
}

// src/study-score.js
function checkLocation(m, t, p, q) {
  if (!m) return { status: "miss" };
  if (m.full || !m.matrix || !m.areaA || !m.areaB) return { status: "wrong" };
  const [a, b, c, d, tx, ty] = m.matrix;
  const centreError = Math.hypot(a * t.sx + c * t.sy + tx - t.dx, b * t.sx + d * t.sy + ty - t.dy);
  const turn = Math.abs((m.angle - t.angle + 540) % 360 - 180);
  const scaleError = Math.abs(m.scale - t.scale);
  const centre = (rect, f) => rect.reduce(([x2, y2], v2) => [x2 + v2[0] * f.w / rect.length, y2 + v2[1] * f.h / rect.length], [0, 0]);
  const [x, y] = centre(m.areaA, p), [u, v] = centre(m.areaB, q);
  const theta = t.angle * Math.PI / 180, cs = Math.cos(theta), sn = Math.sin(theta);
  const inside = Math.abs(x - t.sx) <= t.w / 2 + 2 && Math.abs(y - t.sy) <= t.h / 2 + 2 && Math.abs((u - t.dx) * cs + (v - t.dy) * sn) <= t.w * t.scale / 2 + 2 && Math.abs((v - t.dy) * cs - (u - t.dx) * sn) <= t.h * t.scale / 2 + 2;
  const ok = centreError < 4 && turn < 3 && scaleError < 0.05 && m.mirror === t.mirror && inside;
  return { status: ok ? "hit" : "wrong", centreError: +centreError.toFixed(3), turn: +turn.toFixed(3), scaleError: +scaleError.toFixed(4), inside };
}
function scoreStudy(report, targets) {
  const images = report.images, found = report.findings.filter((x) => x.kind === "images");
  const tests = targets.map((t) => {
    const issue = found.find(({ data: m }) => m.source === t.source && m.target === t.target);
    return { source: t.source, target: t.target, id: issue?.id, ...checkLocation(issue?.data, t, images[t.source], images[t.target]) };
  });
  const unrelated = found.filter(({ data: m }) => !targets.some((t) => t.source === m.source && t.target === m.target));
  const size = targets.length ? 3 : 2;
  const complete = images.length === size && report.stats.pairs === size * (size - 1) / 2 && report.stats.intra === size;
  return {
    tests,
    complete,
    hits: tests.filter((x) => x.status === "hit").length,
    missed: tests.filter((x) => x.status === "miss").length,
    wrong: tests.filter((x) => x.status === "wrong").length,
    falseAlerts: unrelated.length,
    filtered: report.stats.filteredLayouts || 0
  };
}

// src/model.js
var VERSION = "0.1.7";
var LIMIT = Object.freeze({
  files: 120,
  fileBytes: 80 * 1024 ** 2,
  totalBytes: 300 * 1024 ** 2,
  zipEntries: 3e3,
  unzipped: 140 * 1024 ** 2,
  xml: 36 * 1024 ** 2,
  rows: 5e4,
  cols: 512,
  cells: 25e4,
  sheets: 80,
  textLength: 18e5,
  pdfPages: 100,
  images: 64,
  pixels: 48e6,
  imageEdge: 1200,
  maxFindings: 4e3,
  perRule: 350
});
var kindLabel = { numbers: "表格数据", images: "图片比对", text: "图文核查", quality: "完整性" };
var levelLabel = { high: "优先复核", medium: "建议核对", info: "提示" };
var statuses = ["待复核", "已确认问题", "可解释", "待补证据"];
function warn(r, where, message) {
  if (!r.warnings.some((w) => w.where === where && w.message === message)) {
    if (r.warnings.length < 500) r.warnings.push({ where, message });
    else if (r.warnings.length === 500) r.warnings.push({ where: "范围", message: "其余读取提示已折叠，请缩小文件批次。" });
  }
}
var counts = /* @__PURE__ */ new WeakMap();
function add(r, kind, code, level, title, locations, detail, advice, data) {
  if (!counts.has(r)) counts.set(r, /* @__PURE__ */ new Map());
  const m = counts.get(r), n = m.get(code) || 0;
  if (n >= (kind === "images" ? 2100 : LIMIT.perRule) || kind !== "images" && r.findings.length >= LIMIT.maxFindings) {
    r.stats.omitted++;
    warn(r, "报告容量", "部分同类提示达到显示上限，已省略 " + code + " 的后续提示。分批检查可查看余项。");
    return;
  }
  m.set(code, n + 1);
  const serial = (m.get("$id") || 0) + 1;
  m.set("$id", serial);
  const item = {
    id: "PL-" + String(Math.max(serial, Number(r.findings.at(-1)?.id?.slice(3) || 0) + 1)).padStart(4, "0"),
    kind,
    code,
    level,
    title,
    locations,
    detail,
    advice,
    ...data ? { data } : {},
    status: statuses[0],
    note: ""
  };
  r.findings.push(item);
  return item;
}
function colName(index) {
  let s = "";
  for (let i = index + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode((i - 1) % 26 + 65) + s;
  return s;
}
function loc(t, row, c) {
  return t.name + " · " + colName(c) + (row + 1);
}
var clip = (s, n = 90) => String(s ?? "").length > n ? String(s).slice(0, n) + "…" : String(s ?? "");
var fmt = (x, places = 5) => Number.isFinite(x) ? String(Number(x.toPrecision(places))) : "—";
function normalized(s) {
  return String(s ?? "").normalize("NFKC").replace(/[−–﹣]/g, "-").trim();
}
async function sha(data) {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
}
function sane(condition, msg) {
  if (!condition) throw new Error(msg);
}
var errorText = (e) => clip(e?.message || e || "无法识别的内容", 250);
function rootFig(id2) {
  return id2.replace(/(\d)[A-Z]$/, "$1");
}

// src/bindings.js
function columnSets(r) {
  return r.tables.map((t) => ({ id: t.id, name: t.name, columns: t.summary.filter((c) => Number.isFinite(c.mean)) })).filter((t) => t.columns.length >= 2);
}
function boundResult(s) {
  const claim = s.report.claims[s.claim], tables = columnSets(s.report);
  const t = tables.find((t2) => String(t2.id) === s.bindTable) || tables[0];
  if (!claim || !t || !s.bindA || !s.bindB || s.bindA === s.bindB) return;
  const a = t.columns.find((x) => x.column === s.bindA), b = t.columns.find((x) => x.column === s.bindB);
  if (!a || !b) return;
  const gap = a.mean - b.mean;
  const sign = Math.abs(gap) <= 1e-12 * Math.max(Math.abs(a.mean), Math.abs(b.mean)) ? 0 : Math.sign(gap);
  const name2 = (x, label2) => label2 + "用 " + x.column + " 列“" + x.header + "”，均值 " + fmt(x.mean, 7) + "（n=" + x.n + "）";
  const detail = t.name + "。" + name2(a, claim.a || "所述组") + "，" + name2(b, claim.b || "参照组") + "。按整列可解析数值比较。";
  const result = sign === 0 ? "相等" : sign === claim.sign ? "同向" : "反向";
  return {
    type: "作者指定列",
    fig: claim.fig,
    where: claim.where,
    text: claim.sentence,
    detail,
    result,
    claim: s.claim,
    locations: [claim.where, t.name + " · " + a.column + " 列", t.name + " · " + b.column + " 列"],
    columns: { table: t.id, first: a.column, second: b.column, means: [a.mean, b.mean], counts: [a.n, b.n] }
  };
}
function keepEvidence(r, record) {
  if (!record) return;
  const matched = (x) => x.type === record.type && x.claim === record.claim;
  const saved = r.checks.findIndex(matched);
  if (saved !== -1) r.checks[saved] = record;
  else r.checks.push(record);
  const isChart = !!record.mark;
  const code = isChart ? "direction-marks" : "direction-columns";
  const old = r.findings.find((x) => x.code === code && x.data?.claim === record.claim);
  if (record.result === "反向" || record.result === "相等") {
    const detail = record.text + " " + record.detail;
    const locations = isChart ? [record.where, r.images[record.mark.image].name] : record.locations;
    const kind = r.claims[record.claim]?.caption ? "图注" : "正文";
    const title = isChart ? "标记的图上方向与" + kind + "相反" : record.result === "反向" ? "指定列的均值方向与" + kind + "相反" : "指定列的均值相等，请核对" + kind;
    const advice = isChart ? "确认两个点、组名和坐标轴方向后，再与原始数值比对。" : "确认选择的整列只包含对应组、同一时间点和同一指标的读数。均值不能代替统计检验。";
    if (old) Object.assign(old, { title, detail, locations, status: "待复核" });
    else add(r, "text", code, "medium", title, locations, detail, advice, { claim: record.claim, fig: record.fig });
  } else if (old) r.findings.splice(r.findings.indexOf(old), 1);
}

// src/demo.js
function texture(seed) {
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 480;
  const g = c.getContext("2d");
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  g.fillStyle = "#071e27";
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 720, y = rand() * 480, r = rand() ** 2 * 10 + 1.3, angle = rand() * Math.PI;
    g.beginPath();
    g.ellipse(x, y, r * 1.15, r * 0.78, angle, 0, 2 * Math.PI);
    const v = rand();
    g.fillStyle = "rgba(" + (v > 0.8 ? "219,240,159" : "80,208,184") + "," + (0.14 + rand() * 0.52) + ")";
    g.fill();
    g.lineWidth = 0.55 + rand() * 0.95;
    g.strokeStyle = "rgba(175,245,219," + (0.33 + rand() * 0.6) + ")";
    g.stroke();
    if (r > 5) {
      g.beginPath();
      g.arc(x + r * 0.3, y - r * 0.23, r * 0.26, 0, Math.PI * 2);
      g.fillStyle = "#d4fbb4";
      g.fill();
    }
  }
  return c;
}
var png = (canvas, name2) => new Promise((resolve) => canvas.toBlob((b) => resolve(new File([b], name2, { type: "image/png" })), "image/png"));
function barChart() {
  const c = document.createElement("canvas");
  c.width = 660;
  c.height = 470;
  const g = c.getContext("2d");
  g.fillStyle = "white";
  g.fillRect(0, 0, 660, 470);
  g.fillStyle = "#163b44";
  g.font = "bold 25px Arial";
  g.fillText("A   Signal (a.u.)", 36, 45);
  for (let t = 0; t < 5; t++) {
    const y = 388 - t * 74;
    g.strokeStyle = "#d9e3e4";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(90, y);
    g.lineTo(600, y);
    g.stroke();
    g.fillStyle = "#4e6a73";
    g.font = "18px Arial";
    g.fillText(String(t * 3), 52, y + 6);
  }
  g.strokeStyle = "#3a555c";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(90, 76);
  g.lineTo(90, 388);
  g.lineTo(600, 388);
  g.stroke();
  g.textAlign = "center";
  for (const [x, v, label2, color] of [[220, 10, "对照组", "#64879e"], [460, 6, "处理组", "#169684"]]) {
    const y = 388 - v * 74 / 3;
    g.fillStyle = color;
    g.fillRect(x - 60, y, 120, 388 - y);
    g.font = "bold 24px Arial";
    g.fillText(String(v), x, y - 14);
    g.fillStyle = "#28474e";
    g.font = "22px sans-serif";
    g.fillText(label2, x, 426);
  }
  return c;
}
async function demoFiles() {
  const a = texture(414), b = texture(181);
  const ctx = b.getContext("2d");
  ctx.save();
  ctx.translate(465, 248);
  ctx.rotate(27 * Math.PI / 180);
  ctx.scale(0.84, 0.84);
  ctx.drawImage(a, 80, 110, 320, 235, -160, -117.5, 320, 235);
  ctx.restore();
  const table = "图号,组别,样本编号,信号\n1A,对照组,C1,9.3\n1A,对照组,C2,10.2\n1A,对照组,C3,10.5\n1A,处理组,T1,5.5\n1A,处理组,T2,6.2\n1A,处理组,T3,6.3\n";
  const series = "编号,读数甲,读数乙,稀释梯度\n1,1.2345,2.931,1\n2,3.4461,1.2345,2\n3,2.8812,3.4461,3\n4,7.3102,2.8812,4\n5,5.1234,7.3102,5\n6,9.4532,5.1234,6\n7,6.3192,9.4532,7\n8,2.0359,4.792,8\n";
  const body = "演示稿 · 全部内容均为合成示例\n如图 1A 所示，处理组信号显著高于对照组（P = 0.18）。\n两处采集视野见图 2A 和图 2B，另见图 4。\n样本占比为 3/8 (43%)。\n\n图 1A. 处理组信号低于对照组。\n图 2. (A) 视野一。(B) 视野二。";
  return [
    new File([body], "演示稿.txt", { type: "text/plain" }),
    new File([table], "信号原始值.csv", { type: "text/csv" }),
    new File([series], "平行记录.csv", { type: "text/csv" }),
    await png(barChart(), "图1A.png"),
    await png(a, "图2A.png"),
    await png(b, "图2B.png")
  ];
}

// src/runner.js
async function spawnEngine(load) {
  const { gzip, sha256 } = await load();
  sane(globalThis.crypto?.subtle, "请用新版 Chrome 或 Edge 打开本地文件、localhost 或安全的 HTTPS 页面。");
  sane(typeof DecompressionStream === "function" && typeof OffscreenCanvas === "function", "浏览器版本太旧，请使用新版 Chrome 或 Edge。");
  const bytes = Uint8Array.from(atob(gzip), (x) => x.charCodeAt(0));
  const source = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  sane(await sha(source) === sha256, "本地计算组件完整性校验失败，请重新安装。");
  const url = URL.createObjectURL(new Blob(["try{\n", source, '\n}catch(err){self.postMessage({type:"error",message:String(err.message).slice(0,200)})}'], { type: "text/javascript" }));
  try {
    return new Worker(url, { type: "classic", name: "论文核查助手" });
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function analyze(files, options2, load, progress, signal) {
  signal.throwIfAborted();
  const worker = await spawnEngine(load);
  try {
    signal.throwIfAborted();
    return await new Promise((resolve, reject) => {
      const abort = () => reject(new DOMException("已停止此次检查。", "AbortError"));
      const start = performance.now();
      let timeout;
      function resetTimer() {
        clearTimeout(timeout);
        timeout = setTimeout(() => finish(false, new Error("此步骤长时间未响应，已停止。请缩小批次或检查损坏文件。")), 15e4);
      }
      function finish(ok, result) {
        clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
        if (ok) {
          result.elapsedMs = Math.round(performance.now() - start);
          resolve(result);
        } else reject(result);
      }
      const cancel = () => {
        clearTimeout(timeout);
        abort();
      };
      signal.addEventListener("abort", cancel, { once: true });
      worker.onmessage = ({ data }) => {
        if (data.type === "progress") {
          resetTimer();
          progress(data);
        }
        if (data.type === "error") finish(false, new Error(data.message));
        if (data.type === "done") finish(true, data.report);
      };
      worker.onerror = (e) => finish(false, new Error(e.message || "无法加载本地计算组件。"));
      worker.onmessageerror = () => finish(false, new Error("报告读取失败，请减小本次检查范围。"));
      resetTimer();
      worker.postMessage({ type: "review", files, options: options2 });
    });
  } finally {
    worker.terminate();
  }
}

// src/documents.js
var documents = `<svg class="pl-documents" viewBox="0 0 288 140" aria-hidden="true" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="paperFront" x2=".3" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e6f2ff"/></linearGradient>
    <linearGradient id="paperFold" x2=".8" y2=".8"><stop stop-color="#a4d9ff"/><stop offset="1" stop-color="#dbedff"/></linearGradient>
    <linearGradient id="lensEdge" x1=".15" x2=".72" y2=".92"><stop stop-color="#85ccff"/><stop offset=".5" stop-color="#428ffa"/><stop offset="1" stop-color="#1855d3"/></linearGradient>
    <linearGradient id="glass" x1=".25" x2=".9" y2="1"><stop stop-color="#fcffff"/><stop offset="1" stop-color="#bfe7ff"/></linearGradient>
    <radialGradient id="desk"><stop stop-color="#347ada" stop-opacity=".20"/><stop offset="1" stop-color="#7db6ef" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="141" cy="119" rx="114" ry="16" fill="url(#desk)"/>
  <g stroke="#a6d3ff" stroke-width="1.4" stroke-linecap="round">
    <path d="M26 63h9m-4.5-4.5v9M73 11h7m-3.5-3.5v7m150 18h10m-5-5v10M250 90h6m-3-3v6"/>
    <circle cx="45" cy="95" r="2"/><circle cx="206" cy="16" r="2.3"/>
  </g>
  <g transform="rotate(-15 94 86)">
    <rect x="58" y="39" width="68" height="74" rx="8" fill="#d2e8ff" stroke="#a1ccfc"/>
    <rect x="60" y="37" width="68" height="74" rx="8" fill="url(#paperFront)" stroke="#b4d8ff"/>
    <rect x="70" y="48" width="44" height="6" rx="3" fill="#87b9fa"/>
    <g fill="#add4fc"><rect x="70" y="75" width="7" height="19" rx="2"/><rect x="81" y="62" width="7" height="32" rx="2" fill="#559ef6"/><rect x="92" y="69" width="7" height="25" rx="2"/><rect x="103" y="60" width="7" height="34" rx="2" fill="#68c1fc"/></g>
    <path d="M69 99h43" stroke="#b1d5fa" stroke-width="2"/>
  </g>
  <g transform="rotate(14 190 81)">
    <rect x="164" y="30" width="65" height="81" rx="9" fill="#c8e4ff" stroke="#9fc8f8"/>
    <rect x="164" y="28" width="65" height="81" rx="9" fill="url(#paperFront)" stroke="#a0cff9"/>
    <rect x="173" y="38" width="47" height="39" rx="5" fill="#d5ebff"/>
    <circle cx="208" cy="48" r="4.5" fill="#fff"/>
    <path d="m174 68 13-19 12 16 5-6 15 13v2h-45Z" fill="#92c9ff"/>
    <path d="m173 74 24-17 21 17Z" fill="#649ff1"/>
    <path d="M177 87h39m-39 8h28" stroke="#9bc4f2" stroke-width="3.5" stroke-linecap="round"/>
  </g>
  <g transform="rotate(-3 139 66)">
    <path d="M110 13h45l22 22v71q0 10-10 10h-57q-10 0-10-10V23q0-10 10-10Z" fill="#508bdf" opacity=".2" transform="translate(-2 4)"/>
    <path d="M110 13h45l22 22v71q0 10-10 10h-57q-10 0-10-10V23q0-10 10-10Z" fill="url(#paperFront)" stroke="#93c1f9" stroke-width="1.5"/>
    <path d="M154 14v15q0 7 7 7h15Z" fill="url(#paperFold)"/>
    <rect x="113" y="31" width="31" height="6" rx="3" fill="#3d8bf2"/>
    <path d="M115 50h45m-45 10h31m-31 11h40m-40 10h27m-27 11h15" stroke="#b3d3fa" stroke-width="4" stroke-linecap="round"/>
  </g>
  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="m190 105 20 19" stroke="#275ac2" stroke-width="12"/>
    <path d="m193 106 17 16" stroke="#5996f0" stroke-width="7"/>
    <circle cx="169" cy="84" r="31" fill="url(#glass)" stroke="#fff" stroke-width="9"/>
    <circle cx="169" cy="84" r="31" stroke="url(#lensEdge)" stroke-width="6"/>
    <path d="M147 80a23 23 0 0 1 22-18" stroke="#fff" stroke-width="3"/>
    <path d="m155 84 10 10 18-20" stroke="#216dde" stroke-width="5.8"/>
  </g>
</svg>`;

// src/evidence.js
var esc = (x) => String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
function cellRef(r, ref) {
  return loc(r.tables[ref[0]], ref[1], ref[2]);
}
function sortedIssues(r) {
  const rank = { high: 0, medium: 1, info: 2 };
  return r.findings.slice().sort((a, b) => rank[a.level] - rank[b.level] || Number(b.kind === "images") - Number(a.kind === "images") || a.id.localeCompare(b.id));
}
function points(poly, w, h2) {
  return poly.map(([x, y]) => [Math.round(x * (w - 1)), Math.round(y * (h2 - 1))].join(",")).join(" ");
}
function pictureLayer(src, w, h2) {
  if (/^#pl-preview-\d+$/.test(src)) return '<use href="' + src + '"/>';
  return '<image href="' + esc(src) + '" width="' + w + '" height="' + h2 + '"/>';
}
function figureCard(img, src, box, letter, dots = [], color = "#ffcf52", show = true) {
  const w = img.w, h2 = img.h;
  const coords = points(box, w, h2), width2 = Math.max(w, h2) / 175;
  const markers = dots.map(([x, y]) => '<circle cx="' + x * w + '" cy="' + y * h2 + '" r="' + width2 * 0.8 + '" fill="' + color + '" stroke="#082835" stroke-width="' + width2 * 0.24 + '"/>').join("");
  return '<figure class="pl-frame"><div class="pl-visual"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(img.name) + '" viewBox="0 0 ' + w + " " + h2 + '">' + pictureLayer(src, w, h2) + (show ? '<polygon fill="none" stroke="#072231" stroke-width="' + width2 * 1.65 + '" points="' + coords + '"/><polygon points="' + coords + '" stroke="' + color + '" fill="none" stroke-width="' + width2 + '"/>' + markers : "") + "</svg></div><figcaption><b>" + letter + "</b> " + esc(img.name) + " · " + img.width + " × " + img.height + "</figcaption></figure>";
}
function imagePair(r, data, urls, show = true) {
  const a = r.images[data.source], b = r.images[data.target];
  const dots = data.anchors || [];
  return '<div class="pl-pair">' + figureCard(a, urls[a.id], data.areaA, "A", dots.map((x) => x.slice(0, 2)), "#ffd54a", show) + figureCard(b, urls[b.id], data.areaB, "B", dots.map((x) => x.slice(2, 4)), "#54dcff", show) + "</div>";
}
function markCard(img, url, markers) {
  const m = markers.map(([x, y], i) => '<circle cx="' + x * img.w + '" cy="' + y * img.h + '" r="' + Math.max(6, img.w / 70) + '" fill="' + (i ? "#ca4c2c" : "#175ebe") + '" stroke="#fff" stroke-width="2"/><text x="' + x * img.w + '" y="' + y * img.h + '" fill="#fff" font-size="' + Math.max(10, img.w / 54) + '" font-weight="700" text-anchor="middle" dominant-baseline="central">' + (i + 1) + "</text>").join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" class="marker-svg" role="img" aria-label="双点读图" viewBox="0 0 ' + img.w + " " + img.h + '">' + pictureLayer(url, img.w, img.h) + m + "</svg>";
}
function csvField(raw) {
  let text = String(raw ?? "");
  if (/^\s*[=+\-@＝＋－＠]/u.test(text) || /^[\r\t\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
function exportCsv(r) {
  const rows = [["编号", "优先级", "类别", "检查规则", "复核项", "位置", "证据", "核对建议", "复核状态", "备注"]];
  for (const x of sortedIssues(r)) rows.push([x.id, levelLabel[x.level], kindLabel[x.kind], x.code, x.title, x.locations.join(" | "), x.detail, x.advice, x.status, x.note]);
  return "\uFEFF" + rows.map((row) => row.map(csvField).join(",")).join("\r\n");
}
function exportJson(r) {
  return JSON.stringify(r, (key, val) => key === "preview" ? void 0 : val, 2);
}
var blobUrlData = (b) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(b);
});
function saveFile(data, name2, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name2;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6e4);
}
function statusCounts(r) {
  return {
    high: r.findings.filter((x) => x.level === "high").length,
    todo: r.findings.filter((x) => x.status === "待复核" || x.status === "待补证据").length,
    done: r.findings.filter((x) => x.status === "已确认问题" || x.status === "可解释").length
  };
}
var tableHtml = (names, rows) => '<div class="pl-table-scroll"><table><thead><tr>' + names.map((x) => "<th>" + esc(x) + "</th>").join("") + "</tr></thead><tbody>" + rows.map((row) => "<tr>" + row.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>";
function fileTable(r) {
  return tableHtml(["来源文件", "状态", "工作表 / 表格", "图片", "文本段", "SHA-256 前 12 位"], r.files.map((f) => [f.name, f.status, f.tables, f.images, f.paragraphs, (f.sha256 || "—").slice(0, 12)]));
}
function coverage(r) {
  return "共选 " + r.files.length + " 份文件，检查 " + r.tables.length + " 个表格、" + r.stats.numeric + " 个数字、" + r.images.length + " 幅图、" + r.stats.documents + " 份文稿。图间比对 " + r.stats.pairs + " / " + r.stats.planned + " 对，图内核查 " + r.stats.intra + " 幅。识别方向表述 " + r.claims.length + " 条，其中 " + r.stats.checked + " 条有唯一匹配的表格均值。";
}
var notice = "结果仅供作者核对。重复现象可能来自共享对照、标准梯度或排版副本。未提示的部分仍可能存在问题。";
function warningsHtml(r) {
  return r.warnings.length ? '<ul class="pl-warnings">' + r.warnings.map((w) => "<li><strong>" + esc(w.where) + "</strong> · " + esc(w.message) + "</li>").join("") + "</ul>" : "<p>未记录额外读取提示。</p>";
}
function plotCheckTable(r) {
  return tableHtml(["图号", "证据来源", "核对结果", "文字", "数据或读图记录"], r.checks.map((c) => [c.fig, c.type, c.result, c.text, c.detail]));
}
function limitsText(r) {
  const s = r.options;
  const filter = s.filterAnnotations === false ? "已关闭标注过滤。" : "已开启坐标轴、文字和图例过滤。有 " + (r.stats.filteredLayouts || 0) + " 次比对仅检出疑似标注或布局匹配，未列入清单。若图片主要由细线或色块组成，可关闭过滤后复查。";
  return "显著性提示按 P < " + (s.alpha || 0.05) + "。" + (s.includeMeta ? "编号和时间列参与规律检查。" : "自动识别的编号和时间列仅计数。") + (s.mirrors === false ? "未查镜像。" : "已开启镜像比对。") + (s.self === false ? "未查图内重复。" : "已开启图内重复检查。") + (s.fine === false ? "未开启小块精查。" : "已开启小块精查。") + "图像分析长边上限 " + r.limits.imageEdge + " 像素。" + (r.images.length ? filter : "");
}
function studyTable({ study: s }) {
  if (!s) return "";
  const status = { hit: "正确定位", miss: "漏检", wrong: "位置不符" };
  if (!s.targets.length) {
    return "<h2>图片专项演示 · 仅共用图例</h2><p>两张独立的合成条带图共用标号与图例。A 图内、B 图内、A 与 B 三项均未预设数据复制。复核清单对应" + (s.mode === "on" ? "开启" : "关闭") + "标注过滤的结果。</p>" + tableHtml(["标注过滤", "无复制对照误报"], ["on", "off"].map((id2) => [id2 === "on" ? "开启" : "关闭", s[id2].complete ? s[id2].falseAlerts + "/3" : "未完成"]));
  }
  const t = s.targets[0];
  const category = { blot: "Western blot 条带", sparse: "稀疏荧光", faint: "低对比度" };
  return "<h2>图片专项演示 · " + esc(category[s.type]) + "</h2><p>同一组人工合成图片。A 至 B 旋转 " + esc(t.angle) + "°，缩放 " + esc(t.scale) + " 倍。C 图内为平移复制。另有 4 项未预设复制。下方复核清单对应" + (s.mode === "on" ? "开启" : "关闭") + "标注过滤的结果。</p>" + tableHtml(["标注过滤", "跨图 A → B", "图内 C", "其余 4 项误报"], ["on", "off"].map((id2) => {
    const v = s[id2], label2 = id2 === "on" ? "开启" : "关闭";
    return v.complete ? [label2, ...v.tests.map((x) => status[x.status]), v.falseAlerts + "/4"] : [label2, "未完成", "未完成", "—"];
  }));
}
async function exportHtml(r) {
  const urls = {}, required = /* @__PURE__ */ new Set();
  for (const item of r.findings) if (item.kind === "images") {
    required.add(item.data.source);
    required.add(item.data.target);
  }
  for (const check2 of r.checks) if (check2.mark) required.add(check2.mark.image);
  const defs = [];
  for (const id2 of required) {
    const img = r.images[id2], src = await blobUrlData(img.preview);
    urls[id2] = "#pl-preview-" + id2;
    defs.push('<image id="pl-preview-' + id2 + '" width="' + img.w + '" height="' + img.h + '" href="' + esc(src) + '"/>');
  }
  const assets = defs.length ? '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:0;height:0;position:absolute"><defs>' + defs.join("") + "</defs></svg>" : "";
  const cards = sortedIssues(r).map((x) => {
    const picture = x.kind === "images" ? imagePair(r, x.data, urls) : "";
    return '<article><header><b class="' + x.level + '">' + levelLabel[x.level] + "</b>　" + kindLabel[x.kind] + " · " + x.id + "　" + esc(x.status) + "</header><h3>" + esc(x.title) + '</h3><div class="loc">' + x.locations.map(esc).join("<br>") + "</div>" + picture + "<p>" + esc(x.detail) + '</p><p class="hint">' + esc(x.advice) + "</p>" + (x.note ? "<blockquote>复核备注　" + esc(x.note) + "</blockquote>" : "") + "</article>";
  }).join("");
  const marked = r.checks.filter((x) => x.mark).map((x) => "<article><h3>图 " + esc(x.fig) + " · 人工读图 · " + esc(x.result) + "</h3><p>" + esc(x.text) + "</p>" + markCard(r.images[x.mark.image], urls[x.mark.image], x.mark.points) + "<p>" + esc(x.detail) + "</p></article>").join("");
  const counts2 = statusCounts(r);
  const date = new Date(r.createdAt).toLocaleString("zh-CN", { hour12: false });
  const refs = tableHtml(["图号", "正文位置", "匹配情况", "文字片段"], r.references.map((a) => [a.fig, a.where, a.link, a.text]));
  const css = '*{box-sizing:border-box}body{max-width:1000px;margin:auto;padding:40px 5%;background:#f5f9ff;color:#182e4d;font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere}h1{font-size:29px;margin:4px 0}h2{font-size:20px;border-bottom:1px solid #c4daf6;color:#174879;padding-bottom:9px;margin:32px 0 16px}h3{font-size:18px;margin:6px 0}header,small,.hint,figcaption{color:#4b658a}article,blockquote{background:#fff;padding:19px;border:1px solid #d6e4f4;border-radius:14px;margin:0 0 15px;break-inside:avoid}blockquote{white-space:pre-line;margin:4px 0;background:#f3f8ff}p{margin:7px 0}.high{color:#a53224}.medium{color:#875507}.info,.loc{color:#1457aa}.loc{font-size:13px}.pl-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:15px 0}figure{margin:0;min-width:0}svg{display:block;width:100%;max-height:310px}figcaption{font-size:12px}table{border-collapse:collapse;font-size:13px;width:100%}td,th{text-align:left;vertical-align:top;border-bottom:1px solid #dce8f6;padding:7px 6px}th{background:#eaf3ff}thead{display:table-header-group}tr{break-inside:avoid}.pl-warnings{color:#7a5205}footer{margin:30px 0;color:#3c587b}@media print{body{padding:0;font-size:11pt}article{padding:10px}body{background:white}h2{break-after:avoid}}';
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none';form-action 'none'"><title>论文自查报告 · 论文核查助手</title><style>` + css + "</style><body>" + assets + '<small style="color:#1b5cad;font-weight:600">论文核查助手　·　v' + esc(r.version) + "　·　" + esc(date) + "</small><h1>论文自查报告</h1><p>" + coverage(r) + "</p><p>" + notice + "</p>" + studyTable(r) + "<h2>检查范围</h2>" + fileTable(r) + "<p>" + limitsText(r) + "</p>" + warningsHtml(r) + "<h2>复核清单　" + r.findings.length + " 项</h2><p>优先复核 " + counts2.high + " 项　·　已处理 " + counts2.done + " 项　·　待处理 " + counts2.todo + " 项</p>" + (cards || "<p>已检查的范围内未触发当前规则。</p>") + (r.references.length ? "<h2>正文引用</h2>" + refs : "") + (r.checks.length ? "<h2>方向与证据</h2>" + plotCheckTable(r) + marked : "") + (r.claims.some((c) => !c.observation) ? "<h2>未自动关联表格的表述</h2>" + tableHtml(["图号", "位置", "待核对原句"], r.claims.filter((x) => !x.observation).map((x) => [x.fig, x.where, x.sentence])) : "") + "<footer>本报告含文件名、数据片段及可能的图像缩略图。请由作者保管。图框表示局部特征覆盖范围，相关系数不代表重复比例或违规概率。</footer></body></html>";
}

// src/icons.js
var symbols2 = {
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 9v11M15 9v11"/>',
  figure: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.6"/><path d="m3 18 5-4 3 2 5-6 5 6"/>',
  text: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 14v4q0 2 2 2h12q2 0 2-2v-4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v2q0 2 2 2h12q2 0 2-2v-2"/>',
  folder: '<path d="M3 7V5q0-1 1-1h6l2 3h8q1 0 1 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  play: '<path d="m8 5 11 7-11 7z"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 11v6m4-6v6"/>',
  find: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.9v.2"/>',
  alert: '<path d="m10 5-8 14q0 1 1 1h18q1 0 1-1L14 5q-2-3-4 0zm2 4v5m0 3v.1"/>',
  sliders: '<path d="M3 7h7m4 0h7M3 17h10m4 0h4"/><circle cx="12" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
  list: '<path d="m3 6 1 1 2-2M10 6h11M3 12l1 1 2-2m4 1h11M3 18l1 1 2-2m4 1h11"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5-9-5zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
  expand: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5m11 5h5v-5"/>',
  data: '<path d="M4 4v16h16M8 15v-3m5 3V6m5 9V9"/>',
  paste: '<path d="M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4"/>',
  ring: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
};
var icon = (name2, size = 18) => '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">' + (symbols2[name2] || "") + "</svg>";
var fileIcon = (ext) => ["csv", "xlsx", "tsv"].includes(ext) ? "table" : ["md", "txt", "pdf", "docx"].includes(ext) ? "text" : "figure";
var issueIcon = (kind) => ({ numbers: "table", images: "figure", text: "text", quality: "sliders" })[kind] || "info";

// src/study-view.js
function gallery() {
  return `<p>每组都会用同一批合成图检查两次，只改变标注过滤开关。</p>
    <div class="pl-study-menu">${Object.entries(studyOptions).map(([id2, item]) => `<button data-act="study" data-key="${id2}" type="button">
      <canvas data-swatch="${id2}" aria-hidden="true"></canvas><span><b>${item.name}</b><small>${item.note}</small></span>${icon("right", 17)}
    </button>`).join("")}</div>
    <p class="pl-help">前三组各有一处跨图复制和一处图内复制。最后一组专门检查共用标注引起的误报。所有图像均为合成示例。</p>`;
}
var labels = { hit: "已定位", miss: "漏检", wrong: "位置不符" };
function choice(meta, id2) {
  const info = meta[id2], picked = id2 === meta.mode;
  const control = meta.type === "legend";
  const status = control ? "<span>无预设复制</span>" : info.tests.map((t, i) => `<span class="${t.status === "hit" ? "" : "pl-missed"}">${i ? "C 图内" : "A → B"}　${labels[t.status]}</span>`).join("");
  return `<button data-act="study-mode" data-key="${id2}" aria-pressed="${picked}" class="pl-study-choice">
    <b>${id2 === "on" ? "开启" : "关闭"}过滤</b>
    ${!info.complete ? '<span class="pl-missed">检查未完成，请看范围提示</span>' : `${status}<span class="${info.falseAlerts ? "pl-missed" : ""}">误报 ${info.falseAlerts}/${control ? 3 : 4}</span>`}
    ${picked ? icon("check", 15) : ""}
  </button>`;
}
function studyPanel(meta) {
  const t = meta.targets[0];
  const note = t ? "A → B 旋转 " + t.angle + "°、缩放 " + t.scale + " 倍，C 图内平移。" : "两张独立图共用标号和图例，任何重合提示均计为误报。";
  return `<section class="pl-study" aria-label="标注过滤对照">
    <div class="pl-study-head"><b>${esc(studyOptions[meta.type].name)}</b>
    <span>${note}切换下方两组结果查看复核清单。</span>
    <button type="button" data-act="truth">${icon("layers", 15)} ${t ? "查看预设区域" : "查看共用图例"}</button></div>
    <div class="pl-study-choices">${choice(meta, "on")}${choice(meta, "off")}</div>
  </section>`;
}
function corners(f, t, target) {
  const a = (target ? t.angle : 0) * Math.PI / 180, z = target ? t.scale : 1;
  const c = z * Math.cos(a), s = z * Math.sin(a);
  const x = target ? t.dx : t.sx, y = target ? t.dy : t.sy;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a2, b]) => {
    const w = a2 * t.w / 2, h2 = b * t.h / 2;
    return [(x + c * w - s * h2) / f.w, (y + s * w + c * h2) / f.h];
  });
}
function answerKey(s) {
  const { study, images } = s.report;
  if (!study.targets.length) {
    const box = [[333, 39], [506, 39], [506, 105], [333, 105]].map(([x, y]) => [x / 552, y / 324]);
    return '<p>两幅图的条带和底纹分别生成，只有顶部标号及框中的图例相同。图 A 内、图 B 内、A 与 B 三项均未预设数据复制。请对照开关结果核实提示落在哪里。</p><div class="pl-pair">' + images.map((f, i) => figureCard(f, s.urls[i], box, "AB"[i], [], i ? "#58f0db" : "#ffd54a")).join("") + "</div>";
  }
  const sample = (t, target) => {
    const id2 = target ? t.target : t.source;
    return figureCard(images[id2], s.urls[id2], corners(images[id2], t, target), target ? "目标" : "来源", [], target ? "#58f0db" : "#ffd54a");
  };
  return `<p>黄框标出来源，绿框标出实际放入的位置。下图仅展示生成样例时记录的范围。复核清单中的框根据匹配点估算，可能更小。</p>
    ${study.targets.map((t, i) => `<h3>${i ? "C 图内复制" : "A → B 跨图复制"}　·　${t.w} × ${t.h} 像素　·　旋转 ${t.angle}°　·　${t.scale} 倍</h3>
      <div class="pl-pair">${sample(t, false)}${sample(t, true)}</div>`).join("")}
    <p class="pl-help">定位正确需同时满足框中心落在预设区域内、中心映射误差小于 4 像素、角度误差小于 3°、缩放倍数误差小于 0.05 且镜像方向一致。误报统计 A 图内、B 图内、A 与 C、B 与 C 四项。</p>`;
}

// src/match-display.js
function matchMetrics(m) {
  const count = m.points || 0;
  const noun = m.method === "tiles" ? "像素块" : m.method === "spots" ? "光点" : m.compact ? "取样点" : "匹配点";
  const coefficient = Number.isFinite(m.correlation) ? m.correlation.toFixed(4) : "—";
  const countLabel = count ? count + " 个" + noun : "";
  const correlationLabel = (count ? "局部相关" : "缩略图相关") + " " + coefficient;
  const details = m.method === "tiles" ? "有 " + count + " 个分散的 9 × 9 像素块逐像素一致，局部灰度相关系数中位数为 " + coefficient + "。" : m.method === "background" ? "已排除明显亮点与暗点，在 " + count + " 个分散取样点核对微弱背景纹理，局部灰度相关系数中位数为 " + coefficient + "。请核对是否共用了背景或底图。" : m.method === "spots" ? "通过形状与纹理核对的光点有 " + count + " 个，局部灰度相关系数中位数为 " + coefficient + "。" : count ? (m.compact ? "经二次验证的局部取样点" : "通过几何与局部纹理验证的匹配点") + "有 " + count + " 个，局部灰度相关系数中位数为 " + coefficient + "。" : "缩略图灰度相关系数为 " + coefficient + "。";
  return { countLabel, correlationLabel, details };
}

// src/numbers.js
function parseNumber(raw) {
  if (raw == null || raw === "") return null;
  let s = normalized(raw).replace(/\u00a0/g, "");
  if (!s || s.length > 100) return null;
  if (/^\([\d,.]+\)$/.test(s)) s = "-" + s.slice(1, -1);
  if (/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?%?$/.test(s)) s = s.replaceAll(",", "");
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d{1,3}))?\s*(%|‰)?$/.exec(s);
  if (!m || !m[2] && !m[3]) return null;
  const exponent = Number(m[4] || 0) - (m[5] === "%" ? 2 : m[5] ? 3 : 0);
  if (Math.abs(exponent) > 308) return null;
  const digits2 = m[2] + (m[3] || ""), place = m[2].length + exponent;
  const a = (place <= 0 ? "0" : digits2.slice(0, place).padEnd(place, "0")).replace(/^0+(?=\d)/, "");
  const b = (place < 0 ? "0".repeat(-place) + digits2 : digits2.slice(place)).replace(/0+$/, "");
  const key = (m[1] === "-" && (a !== "0" || b) ? "-" : "") + a + (b ? "." + b : "");
  const value = Number(key);
  if (!Number.isFinite(value) || value === 0 && key !== "0") return null;
  return { key, value, percent: !!m[5], precise: digits2.replace(/^0+|0+$/g, "").length <= 15 };
}

// src/text.js
var numberToken = String.raw`[Ss]?\d{1,4}(?:\s*\([A-Za-z]\)|[a-zA-Z](?![A-Za-z]))?`;
var marker = "(?:附图|补充图|图|\\b(?:supplementary\\s+)?fig(?:ure)?s?\\.?)";
var tokenPattern = new RegExp("(" + marker + ")\\s*(" + numberToken + ")", "giu");
var tailPattern = new RegExp("^\\s*(,|、|和|与|及|至|[-~—]|and\\b|to\\b)\\s*(" + numberToken + "|[a-z](?![a-z]))", "i");
function verifyMarks(claim, points2, axis = "up", reversed = false, pixels = 1e3) {
  if (!claim || points2.length !== 2) throw new Error("请选择一个有方向的表述并依次标记两个点。");
  const horizontal = axis === "right";
  const delta = (horizontal ? points2[0][0] - points2[1][0] : points2[1][1] - points2[0][1]) * (reversed ? -1 : 1);
  const difference = delta * pixels;
  const sign = Math.abs(difference) <= 2 ? 0 : Math.sign(difference);
  return { result: sign === 0 ? "过于接近" : sign === claim.sign ? "同向" : "反向", difference, axis, reversed, points: points2.map((p) => [...p]) };
}

// assets/icon.svg
var icon_default = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96" role="img" aria-label="论文核查助手">\n  <defs>\n    <linearGradient id="plLogoBlue" x2=".74" y2="1">\n      <stop stop-color="#65c9ff"/><stop offset=".48" stop-color="#3585f6"/><stop offset="1" stop-color="#2050c7"/>\n    </linearGradient>\n    <linearGradient id="plLogoPage" x2=".9" y2="1">\n      <stop stop-color="#fff"/><stop offset="1" stop-color="#d9f2ff"/>\n    </linearGradient>\n  </defs>\n  <rect x="2" y="2" width="92" height="92" rx="24" fill="url(#plLogoBlue)"/>\n  <path d="M31 18h23l14 14v34a8 8 0 0 1-8 8H31a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8Z" fill="url(#plLogoPage)"/>\n  <path d="M53 18v10a5 5 0 0 0 5 5h10" fill="#a0d7ff"/>\n  <path d="M33 32h10m-10 9h8" stroke="#548ee9" stroke-width="4" stroke-linecap="round"/>\n  <g stroke-linecap="round" stroke-linejoin="round">\n    <path d="m66 66 11 11" stroke="#e4f7ff" stroke-width="9"/>\n    <circle cx="55" cy="55" r="18" stroke="#244fbf" stroke-width="4.5" fill="#f7fcff"/>\n    <path d="m47 55 5.6 5.5L63 49.7" stroke="#1972e0" fill="none" stroke-width="4.8"/>\n  </g>\n</svg>\n';

// src/views.js
var byteText = (n) => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB";
var btn = (action, label2, symbol = "", cls = "", extra = "") => `<button type="button" class="pl-btn ${cls}" data-act="${action}" ${extra}>${symbol ? icon(symbol, 17) : ""}${label2}</button>`;
var options = (pairs, current) => pairs.map(([key, label2]) => `<option value="${esc(key)}" ${String(key) === String(current) ? "selected" : ""}>${esc(label2)}</option>`).join("");
var check = (key, value, label2) => `<label class="pl-check"><input type="checkbox" data-opt="${key}" ${value ? "checked" : ""}>${label2}</label>`;
var stat = (label2, value, clazz = "") => `<span class="pl-stat ${clazz}"><b>${value}</b>${label2}</span>`;
var uploadTypes = ".csv,.tsv,.xlsx,.txt,.md,.docx,.pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp,.bmp,.gif";
function header(s) {
  return `<header class="pl-top">
    <div class="pl-brand">${icon_default}<div><strong>论文核查助手</strong><span>v${VERSION}</span></div></div>
    <div class="pl-top-actions">
      ${s.report || s.working ? "" : `<span class="pl-private">${icon("lock", 14)}仅在本机分析</span>`}
      ${btn("help", "使用说明", "info", "plain")}
      ${s.report ? btn("back", "调整文件", "back", "plain") + btn("export", "导出报告", "download", "primary") : ""}
    </div>
  </header>`;
}
function landing(s) {
  const files = s.files, n = files.length;
  const size = files.reduce((a, b) => a + b.file.size, 0);
  return `<main class="pl-intro">
    <div class="pl-intro-title"><div><h1>投稿前自查</h1><p>一起核对原始数据、论文图片和正文结论。</p></div>
    ${!n ? '<div class="pl-demo-choices">' + btn("demo", "试用演示样例", "play", "outline") + btn("studies", "图片专项演示", "figure", "outline") + "</div>" : ""}</div>
    <div class="pl-start-grid">
      <section class="pl-card pl-files">
        <div class="pl-row"><h2><span class="pl-title-icon">${icon("folder", 19)}</span>检查材料 ${n ? "<small> · " + n + " 份</small>" : ""}</h2>
        ${n ? btn("clear", "清空", "trash", "plain compact") : '<span class="pl-subtle">可一次选择多种格式</span>'}</div>
        <input data-file hidden type="file" multiple accept="${uploadTypes}">
        <input data-folder hidden type="file" multiple webkitdirectory>
        <div class="pl-drop ${n ? "small" : ""}" data-drop>
          ${n ? "" : `${documents}
          <h2>拖入文件，或从本机选择</h2>
          <p>单个文件最多 80 MiB，合计不超过 300 MiB</p>`}
          <div class="pl-buttons">${btn("files", n ? "添加文件" : "选择文件", n ? "plus" : "upload", "primary")}${btn("folder", "选文件夹", "folder")}${btn("paste", "粘贴内容", "paste")}</div>
        </div>
        ${n ? `<div class="pl-list-files">${files.map(({ name: name2, file }, i) => `<div class="pl-file">
          <span class="pl-fileicon">${icon(fileIcon(name2.split(".").at(-1).toLowerCase()), 20)}</span><b title="${esc(name2)}">${esc(name2)}</b><small>${byteText(file.size)}</small>
          ${btn("remove", "", "close", "plain compact", 'aria-label="移除 ' + esc(name2) + '" data-index="' + i + '"')}</div>`).join("")}</div>
          <div class="pl-row pl-size"><span>已选 ${n} / 120 份</span><span>${byteText(size)} / 300 MiB</span></div>` : `<div class="pl-types">
          <div>${icon("table")}<b>数据表格</b><span>XLSX、CSV、TSV</span></div>
          <div>${icon("figure")}<b>图片原件</b><span>PNG、JPG、TIFF、WebP、BMP、GIF</span></div>
          <div>${icon("text")}<b>论文文稿</b><span>DOCX、PDF、TXT、Markdown</span></div>
          </div>`}
      </section>
      <section class="pl-card pl-rules"><h2><span class="pl-title-icon">${icon("list", 19)}</span>本次检查</h2>
      <div class="pl-strips">
        ${[["data", "数据与规律", "查找重复数列、周期规律、异常值和可能的错填。"], ["layers", "图片与局部区域", "识别整图和局部重复，支持旋转、缩放与镜像。"], ["list", "图号与结论", "核对正文引用、图注和分组均值，也可在图上标点复核。"]].map(([k, t, d]) => `<div><span>${icon(k, 21)}</span><div><b>${t}</b><p>${d}</p></div></div>`).join("")}
      </div>
      <details class="pl-opts" ${s.settings ? "open" : ""}><summary>${icon("sliders", 16)}检查选项 ${icon("down", 15)}</summary>
        ${check("mirrors", s.options.mirrors, "检查镜像图片")}
        ${check("self", s.options.self, "检查同一张图内的重复")}
        ${check("fine", s.options.fine, "精查小块重复（耗时较长）")}
        ${check("filterAnnotations", s.options.filterAnnotations, "过滤坐标轴、文字和图例干扰")}
        ${check("outliers", s.options.outliers, "提示明显偏离同列的读数")}
        ${check("longitudinal", s.options.longitudinal, "允许标识符重复（如随访记录）")}
        ${check("includeMeta", s.options.includeMeta, "编号和时间列也参与规律检查")}
        <label class="pl-row">显著性阈值 α <select data-alpha aria-label="显著性阈值">${options([[0.05, "0.05"], [0.01, "0.01"], [1e-3, "0.001"], [0.1, "0.10"]], s.options.alpha)}</select></label>
      </details>
      ${btn("analyze", n ? "开始检查 · " + n + " 份文件" : "开始检查", "arrow", "primary wide", n ? "" : "disabled")}
      </section>
    </div>
    <div class="pl-guide"><div>${icon("info", 18)}<span><b>需要核对结论方向？</b> 表格可使用“图号、组别、数值”三列，图片可命名为“图1A.png”。</span></div>${btn("template", "下载示例表格", "download", "plain compact")}</div>
    <p class="pl-foot">本工具仅核查所选材料，不检索互联网或期刊数据库。结果供作者逐项复核。</p>
  </main>`;
}
function progressView(s) {
  return `<main class="pl-running pl-card"><div class="pl-brand">${icon_default}</div><h1>正在检查 ${s.files.length} 份材料</h1>
    <p data-progress aria-live="polite">正在准备本机计算组件…</p><progress></progress>
    <div class="pl-help">图片逐对比对可能需要一些时间。取消后仍会保留选中的文件。</div>
    ${btn("stop", "取消检查", "close")}</main>`;
}
function reportView(s) {
  const r = s.report, { high, todo, done } = statusCounts(r);
  const tabs = [["issues", "复核清单", r.findings.length], ["values", "数字索引", r.stats.distinct], ["claims", "图文对照", r.references.length], ["coverage", "文件与范围", r.files.length]];
  return `<main class="pl-result">
    <div class="pl-summary">
      <div><h1>${r.files.every((f) => f.status === "未读取") ? "材料未能读取" : s.demo ? "演示报告" : "自查报告"} ${s.demo ? '<span class="pl-demo-tag">合成样例</span>' : ""}</h1>
      <p>${r.files.length} 份文件　·　${r.stats.numeric} 个数值　·　${r.images.length} 幅图　·　${r.stats.pairs} 对图像
      ${r.warnings.length ? `<button data-act="scope" class="pl-scope">${icon("alert", 14)}${r.warnings.length} 条范围提示</button>` : ""}</p></div>
      <div class="pl-metrics">${stat("优先复核", high, "urgent")}${stat("待处理", todo)}${stat("已处理", done, "good")}</div>
    </div>
    ${r.study ? studyPanel(r.study) : ""}
    <nav class="pl-tabs" aria-label="报告分区">${tabs.map(([id2, title, count]) => `<button data-act="tab" data-key="${id2}" aria-pressed="${id2 === s.tab}">${title}<span>${count}</span></button>`).join("")}</nav>
    <div class="pl-display">${s.tab === "issues" ? issueView(s) : s.tab === "values" ? numberView(s) : s.tab === "claims" ? claimView(s) : scopeView(s)}</div>
  </main>`;
}
function filteredIssues(s) {
  return sortedIssues(s.report).filter((x) => (!s.kind || x.kind === s.kind) && (!s.status || x.status === s.status || s.status === "high" && x.level === "high") && (!s.query || [x.title, ...x.locations, x.detail, x.note, x.id].join(" ").toLowerCase().includes(s.query.toLowerCase())));
}
var empty = (title, detail) => `<div class="pl-empty">${icon("info", 30)}<h3>${title}</h3><p>${detail}</p></div>`;
var filterInput = (key, query, label2) => `<label class="pl-search">${icon("find", 16)}<input type="search" aria-label="${label2}" placeholder="${label2}" value="${esc(query)}" data-filter="${key}"></label>`;
var badge = (x) => `<span class="pl-badge ${x.level}">${levelLabel[x.level]}</span>`;
var itemFilter = (s) => `<div class="pl-filters">
  ${filterInput("query", s.query, "搜索标题、位置或证据")}
  <div><select data-select="kind" aria-label="类别">${options([["", "全部类别"], ...Object.entries(kindLabel)], s.kind)}</select>
  <select data-select="status" aria-label="筛选状态">${options([["", "全部状态"], ["high", "优先复核"], ...statuses.map((k) => [k, k])], s.status)}</select></div>
</div>`;
function issueView(s) {
  const items = filteredIssues(s);
  if (!items.some((x) => x.id === s.active)) s.active = items[0]?.id;
  const idx = items.findIndex((x) => x.id === s.active);
  const page = Math.max(0, Math.floor(idx / 80)), shown = items.slice(page * 80, page * 80 + 80);
  if (!s.report.findings.length) return `<section class="pl-card">${empty(s.report.files.every((x) => x.status === "未读取") ? "没有可用的输入" : "本次未触发检查规则", notice)}
    <p>${coverage(s.report)}</p>${warningsHtml(s.report)}${btn("scope", "查看检查范围", "list")}</section>`;
  return `<div class="pl-split">
    <aside class="pl-card pl-queue">${itemFilter(s)}
      <div class="pl-items">${shown.map((x) => `<button type="button" class="pl-item ${x.id === s.active ? "selected" : ""}" data-act="issue" data-key="${x.id}" aria-pressed="${x.id === s.active}">
        <div class="pl-row"><span class="pl-item-kind">${icon(issueIcon(x.kind), 15)}${kindLabel[x.kind]}</span>${x.status === "待复核" ? badge(x) : '<span class="pl-badge done">' + x.status + "</span>"}</div>
        <strong>${esc(x.title)}</strong><small>${esc(x.locations.join("　↔　"))}</small></button>`).join("") || '<p class="pl-help">没有匹配项。</p>'}</div>
      ${items.length > 80 ? `<div class="pl-pager">${btn("issuepage", "上页", "", "plain compact", 'data-page="' + (page - 1) + '" ' + (page ? "" : "disabled"))}<small>${page + 1} / ${Math.ceil(items.length / 80)}</small>${btn("issuepage", "下页", "", "plain compact", 'data-page="' + (page + 1) + '" ' + ((page + 1) * 80 >= items.length ? "disabled" : ""))}</div>` : ""}
    </aside>
    <article class="pl-card pl-review">${idx >= 0 ? detailView(s, items[idx], idx, items.length) : empty("没有匹配项", "可以更改左侧筛选条件。") + btn("resetfilter", "重置筛选")}</article>
  </div>`;
}
function imageView(s, x, big = false) {
  const d = x.data, metrics = matchMetrics(d);
  return `<section class="pl-img">
    <div class="pl-pics-top"><div class="pl-modes">${[["side", "并排"], ["align", "叠加"], ["diff", "差异"]].map(([k, v]) => `<button data-act="mode" data-key="${k}" aria-pressed="${k === s.mode}">${v}</button>`).join("")}</div>
      <div class="pl-buttons">${s.mode === "side" ? btn("toggleboxes", s.boxes ? "隐藏标框" : "显示标框", "", "plain compact") : ""}${big ? "" : btn("expand", "放大", "expand", "plain compact")}</div></div>
    ${s.mode === "side" ? imagePair(s.report, d, s.urls, s.boxes) : `<div class="pl-aligned"><canvas data-align aria-label="对齐预览"></canvas></div>
      <div class="pl-mixer">${s.mode === "align" ? `<label>A <input aria-label="叠加透明度" type="range" min="0" max="100" value="${s.mix}" data-mix> B</label>` : "暗色表示对齐后的像素接近，亮色表示差异。"}<small>依据匹配点对齐，图外区域仅作背景</small></div>`}
    ${!big && d.points ? `<div class="pl-tags"><span>${metrics.countLabel}</span><span>${d.mirror ? "镜像 · " : ""}${Number(d.angle.toFixed(1))}°</span><span>宽度 × ${fmt(d.originalScale, 3)}</span><span>${metrics.correlationLabel}</span></div>` : ""}
  </section>`;
}
function detailView(s, x, idx, total) {
  const image = x.kind === "images", related = x.data?.fig;
  return `<div class="pl-row"><div class="pl-code">${badge(x)}<span>${x.id}</span></div>
    <div class="pl-steps">${btn("prev", "", "back", "plain compact", 'aria-label="上一条" ' + (!idx ? "disabled" : ""))}<span>${idx + 1} / ${total}</span>${btn("next", "", "arrow", "plain compact", 'aria-label="下一条" ' + (idx === total - 1 ? "disabled" : ""))}</div></div>
    <h2>${esc(x.title)}</h2>
    ${image ? imageView(s, x) : `<div class="pl-locs">${x.locations.map((l) => "<span>" + esc(l) + "</span>").join("")}</div>`}
    <div class="pl-proof"><p>${esc(x.detail)}</p><p class="pl-advice">${icon("info", 16)}<span>${esc(x.advice)}</span></p></div>
    ${related ? btn("seeclaim", "图 " + esc(related) + " · 查看图文对照", "figure", "outline compact", 'data-key="' + esc(related) + '"') : ""}
    <section class="pl-record">
      <div class="pl-row"><h3>复核记录</h3><small>导出后可保存</small></div>
      <div class="pl-status">${statuses.map((k) => `<button data-act="setstatus" data-key="${k}" aria-pressed="${x.status === k}">${x.status === k ? icon("check", 14) : ""}${k}</button>`).join("")}</div>
      <textarea data-note aria-label="复核备注" maxlength="1500" placeholder="补充原始记录、核对结果或需要追问的问题…" rows="2">${esc(x.note)}</textarea>
    </section>`;
}
function numberView(s) {
  const r = s.report;
  if (!r.numbers.length) return '<section class="pl-card">' + empty("暂无可索引的数值", "选择 CSV、TSV、XLSX、Word 表格或粘贴数据后重新检查。") + "</section>";
  const key = parseNumber(s.numericQuery)?.key || s.numericQuery.trim();
  const all = r.numbers.filter((x) => (!key || x.key === key || !s.exact && x.key.includes(key)) && (!s.onlyRepeat || x.n > 1));
  const size = 30, total = Math.ceil(all.length / size);
  s.numPage = Math.min(s.numPage, Math.max(0, total - 1));
  const results = all.slice(s.numPage * size, (s.numPage + 1) * size);
  return `<section class="pl-card pl-sheet">
    <h2>数字索引</h2><p class="pl-help">共 ${r.stats.numeric} 个数值，${r.stats.distinct} 个不同值，其中 ${r.stats.repeat} 个值出现多次。${r.stats.excluded} 个编号或时间数据仅计数。10% 与 0.1 按相同数值归类。</p>
    <div class="pl-toolbar">${filterInput("numericQuery", s.numericQuery, "输入数字，如 1.2345 或 10%")}${check("exact", s.exact, "精确匹配")}${check("onlyRepeat", s.onlyRepeat, "仅看重复")}</div>
    <div class="pl-pager">${btn("numprev", "上一页", "back", "compact plain", s.numPage ? "" : "disabled")}<small>共 ${all.length} 项　${total ? s.numPage + 1 : 0} / ${total} 页</small>${btn("numnext", "下一页", "arrow", "compact plain", s.numPage + 1 < total ? "" : "disabled")}</div>
    <div class="pl-table-scroll"><table><thead><tr><th>归一化值</th><th>总次数</th><th>测量列次数</th><th>原始位置</th></tr></thead><tbody>${results.map((x, i) => `<tr>
    <td><b>${esc(x.key)}</b></td><td>${x.n}</td><td>${x.n - x.excluded}</td><td>${x.refs.slice(0, 2).map((ref) => esc(cellRef(r, ref))).join("<br>")} ${x.n > 2 ? btn("allrefs", "全部 " + x.n + " 处", "", "plain compact", 'data-key="' + esc(x.key) + '"') : ""}</td></tr>`).join("")}</tbody></table></div>
    ${!all.length ? "<p>没有匹配的数值，可更改输入或取消筛选。</p>" : ""}
    <h3>列统计</h3>${tableHtml(["表格", "位置", "字段", "数量", "不同值", "均值", "中位数", "范围", "缺失"], r.tables.flatMap((t) => t.summary.map((a) => [t.name, a.column, a.header, a.n, a.unique, fmt(a.mean, 7), fmt(a.median, 7), fmt(a.min, 7) + " 至 " + fmt(a.max, 7), a.missing])))}
  </section>`;
}
function selectedImage(s, claim) {
  const images = s.report.images;
  return images.find((x) => x.id === s.chart) || images.find((x) => x.fig === claim?.fig) || images.find((x) => x.fig && rootFig(x.fig) === rootFig(claim?.fig || "")) || images[0];
}
function markedResult(s) {
  const claim = s.report.claims[s.claim];
  if (!claim || s.marks.length !== 2) return;
  const image = selectedImage(s, claim);
  const res = verifyMarks(claim, s.marks, s.axis, s.reverse, s.axis === "right" ? image.w : image.h);
  const labels2 = [claim.a || "所述组", claim.b || "参照组"];
  const detail = (s.assisted ? "柱形候选经作者选择 · " : "手动定位 · ") + image.name + " · " + (s.axis === "up" ? "纵轴" : "横轴") + (s.reverse ? "（反向）" : "") + "。标记 1 为" + labels2[0] + "，标记 2 为" + labels2[1] + "。按增大方向，两点相差 " + Number(res.difference.toFixed(1)) + " 个预览像素。";
  return { type: "作者标点", fig: claim.fig, where: claim.where, text: claim.sentence, detail, result: res.result, claim: s.claim, mark: { ...res, image: image.id } };
}
function columnBinding(s, c) {
  const sets = columnSets(s.report);
  if (!sets.length) return "";
  if (!s.binding) return btn("bind", "手动指定两列", "table", "outline compact");
  const t = sets.find((v) => String(v.id) === s.bindTable) || sets[0], record = boundResult(s);
  const items = [["", "选择一列"], ...t.columns.map((v) => [v.column, v.column + " · " + v.header + "　n=" + v.n])];
  return `<div class="pl-binding">
    <div class="pl-row"><strong>手动指定两列</strong>${btn("bind", "收起", "", "plain compact")}</div>
    <p>仅用于每组各占一整列的表格。确认两列同单位、同时间点，已排除总计行。</p>
    <label>选择表格<select data-select="bindTable">${options(sets.map((t2) => [t2.id, t2.name]), t.id)}</select></label>
    <label>${esc(c.a || "所述组")}<select data-select="bindA">${options(items, s.bindA)}</select></label>
    <label>${esc(c.b || "参照组")}<select data-select="bindB">${options(items, s.bindB)}</select></label>
    ${record ? `<p>${esc(record.detail)}</p><div class="pl-row"><span class="pl-verdict ${record.result !== "同向" ? "high" : ""}">${record.result === "相等" ? "两列均值相等" : "与文字" + record.result}</span>${btn("keepcolumns", "记录列核对", "check", "primary compact")}</div>` : s.bindA && s.bindA === s.bindB ? '<p class="pl-warn">请选择不同的两列。</p>' : ""}
  </div>`;
}
function claimView(s) {
  const r = s.report, c = r.claims[s.claim], img = selectedImage(s, c), marked = markedResult(s);
  return `<section class="pl-card pl-sheet">
    <h2>正文、图注与分组</h2>
    <p class="pl-help">识别 ${r.references.length} 处图号引用、${r.figures.length} 处图注。${r.claims.length} 条方向表述中，${r.stats.checked} 条与唯一分组均值完成比对。多指标、时间点和校正模型请人工核实。</p>
    ${c ? `<label class="pl-claim-choice">选择待核对的表述<select data-select="claim" aria-label="待核对的表述">${options(r.claims.map((x, i) => [i, (x.caption ? "图注" : "正文") + " · 图 " + x.fig + "　" + clip(x.sentence, 95)]), s.claim)}</select></label>
      <div class="pl-claim-grid"><div>
      <div class="pl-callout"><small>${esc(c.where)}</small><h3>${esc(c.sentence)}</h3><p>${c.a ? esc(c.a) + " 相比 " + esc(c.b) + "，" : ""}文字方向为${c.sign === 1 ? "升高" : "降低"}。</p></div>
      <h3>表格证据</h3><p class="pl-verdict ${c.verification === "反向" ? "high" : ""}">${esc(c.verification)}</p>
      <p>${esc(c.observation || "请检查图号与组名，或使用原图手动复核。")}</p>
      ${columnBinding(s, c)}
      <h3>匹配图注</h3><p>${esc(r.figures.find((x) => x.source === c.source && x.fig === c.fig)?.text || r.figures.find((x) => x.source === c.source && x.fig === rootFig(c.fig))?.text || "未识别对应图注")}</p>
      ${!img ? '<p class="pl-help">如需直接读图，请补充结果图。</p>' : ""}
      </div>
      ${img ? `<div class="pl-plot"><div class="pl-row"><h3>双点读图</h3>${btn("undo", "重新标点", "", "plain compact")}</div>
        <select data-select="chart" aria-label="选择结果图">${options(r.images.map((x) => [x.id, x.name]), img.id)}</select>
        ${img.fig === c.fig ? "" : '<p class="pl-warn">未精确匹配图名。先确认所选图与正文相符。</p>'}
        <p class="pl-help">仅限同一坐标轴。依次点击 <b>1 · ${esc(c.a || "所述组")}</b> 和 <b>2 · ${esc(c.b || "参照组")}</b> 的柱顶或数据点，请避开误差线。</p>
        ${img.bars ? `<div class="pl-assist"><small>检测到两个候选柱形。${img.bars.axis === "up" ? "左侧" : "上方"}对应哪一组？选定后请核对标点。</small>
        <div class="pl-buttons">${btn("autopoints", esc(c.a || "所述组"), "", "compact", 'data-key="first"')}${btn("autopoints", esc(c.b || "参照组"), "", "compact", 'data-key="second"')}</div></div>` : ""}
        <div class="pl-stage" data-mark>${markCard(img, s.urls[img.id], s.marks)}</div>
        <div class="pl-row"><select aria-label="坐标轴方向" data-select="axis">${options([["up", "纵轴 · 向上增大"], ["right", "横轴 · 向右增大"]], s.axis)}</select>${check("reverse", s.reverse, "反向轴")}</div>
        ${marked ? `<div class="pl-row"><span class="pl-verdict ${marked.result === "反向" ? "high" : ""}">${marked.result === "过于接近" ? "两点过近，无法判断" : "与文字" + marked.result}</span>${btn("keepmark", "记录结果", "check", "primary compact")}</div>` : `<p class="pl-help">已标记 ${s.marks.length} / 2 点。仅比较方向，不据此计算数值。</p>`}
      </div>` : ""}</div>` : empty("暂无可自动判断方向的句子", "请在中英文稿件中注明图号、组名与比较方向。例如“处理组高于对照组（图1A）”。")}
    ${r.checks.length ? "<h3>核对记录</h3>" + plotCheckTable(r) : ""}
    ${r.references.length ? "<h3>图号引用</h3>" + tableHtml(["图号", "位置", "对应情况", "正文片段"], r.references.map((x) => [x.fig, x.where, x.link, x.text])) : ""}
    ${r.figures.length ? "<h3>图注</h3>" + tableHtml(["图号", "位置", "文字片段"], r.figures.map((x) => [x.fig, x.where, x.text])) : ""}
  </section>`;
}
function scopeView(s) {
  const r = s.report;
  return `<section class="pl-card pl-sheet"><h2>核查范围与读取记录</h2><p>${coverage(r)}</p><p class="pl-help">${limitsText(r)} ${notice}</p>
    <h3>读取提示 · ${r.warnings.length}</h3>${warningsHtml(r)}
    <h3>输入文件</h3>${fileTable(r)}
    ${r.tables.length ? "<h3>表格范围</h3>" + tableHtml(["表格", "行数", "列数", "数字", "首行作表头", "仅计数的列"], r.tables.map((t) => [t.name, t.rows, t.width, t.n, t.hasHeader ? "是" : "否", t.excluded.join("、") || "无"])) : ""}
    ${r.images.length ? "<h3>图片来源</h3>" + tableHtml(["图片", "来源", "原始尺寸", "分析尺寸", "特征点", "图内比对", "关联图号"], r.images.map((x) => [x.name, x.source, x.width + " × " + x.height, x.w + " × " + x.h, x.enhancedFeatures ? x.features + "（增强检索）" : x.features, x.intraChecked == null ? "未开启" : x.intraChecked ? "已执行" : "未完成", x.fig || "—"])) : ""}
    <h3>判读时请留意</h3><p class="pl-help">稀疏纹理、极小裁片、低清晰度、遮挡或大幅形变可能漏检。规则不检查外部论文库，不会自动判断不端，也不执行表格公式或宏。PDF 仅提取可读文本与部分位图，扫描件不做文字识别。对照原图或原始数值确认后再修改稿件。</p>
    <small>论文核查助手 v${VERSION} · ${esc(new Date(r.createdAt).toLocaleString("zh-CN"))} · 用时 ${(r.elapsedMs / 1e3).toFixed(1)} 秒</small>
    </section>`;
}
function modal(s) {
  let content = "", title = "", wide = false;
  switch (s.modal) {
    case "studies":
      title = "图片专项演示";
      content = gallery();
      break;
    case "truth":
      title = s.report.study.type === "legend" ? "共用图例对照" : "预设复制区域";
      wide = true;
      content = answerKey(s);
      break;
    case "help":
      title = "怎样核对一篇论文";
      content = `<h3>1　选择一份稿件和配套材料</h3><p>可多选 PDF、DOCX、TXT、MD、XLSX、CSV、TSV 与常用位图。只读取你本次选择的文件。支持 120 份输入、64 幅图、25 万个表格位置、100 页 PDF。仅分析首个 GIF 帧。高位深 TIFF 按显示图比对。</p>
      <h3>2　把证据连起来</h3><p>正文示例为“处理组信号高于对照组（图 1A）”。图注另起一段，如“图 1A. 信号强度”。图片命名为“图1A.png”。表格使用以下结构，也可把组名作为列标题。</p>
      ${tableHtml(["图号", "组别", "信号"], [["1A", "对照组", "10.2"], ["1A", "处理组", "6.3"]])}
      <p>每行填一个观测值。多项结果可另加“指标”列。自动比较使用原始列的算术均值，双点读图则由你指定两组的位置。</p>
      <h3>3　复核并导出</h3><p>默认过滤疑似坐标轴、文字和图例的匹配。细线、色块或稀疏信号可能被一并过滤，可在「检查选项」关闭后复查。局部匹配框是估计范围。叠加图和差异图供核对，图像相关系数不能解释为重复面积。关闭页面、刷新或清空会丢失当前记录，请先导出。报告可能含研究数据，请妥善保管。</p>
      ${btn("template", "下载示例表格", "download", "outline")}<p class="pl-help">版本 ${VERSION} · 不向模型发送所选文件，不自动写回原件。</p>`;
      break;
    case "export":
      title = "保存本次复核";
      content = `<p class="pl-help">将保存在浏览器下载位置。导出文件可能含敏感信息，请先核对分享范围。</p>
      ${[["html", "图文报告", "证据截图、提示与复核记录，可打开打印。"], ["csv", "复核清单", "逐项记录，方便在 Excel 中分派与跟进。"], ["json", "结构化数据", "含数值索引、位置、文件摘要及备注，不含图片。"]].map(([k, t, d]) => `<button data-act="download" data-key="${k}" class="pl-export"><b>${t} · ${k.toUpperCase()}</b><span>${d}</span>${icon("download")}</button>`).join("")}`;
      break;
    case "paste":
      title = "粘贴内容";
      content = `<select data-pastetype aria-label="粘贴类型"><option value="tsv">从 Excel 复制的表格</option><option value="csv">CSV 数据</option><option value="txt">论文正文或数字列表</option></select><textarea data-pasted maxlength="1800000" rows="10" placeholder="在此粘贴…"></textarea>${btn("addpaste", "添加到材料", "plus", "primary")}`;
      break;
    case "clear":
    case "back":
      title = s.modal === "back" ? "返回材料列表？" : "清空本次材料？";
      content = `<p>${s.modal === "back" ? "会关闭本次报告和备注。试用样例会一并移除，自己的文件将保留在列表中。" : "本次选择和记录将从页面中清除，原始文件不受影响。"}${s.report ? "如需保留记录，请先导出。" : ""}</p><div class="pl-buttons">${btn("dismiss", "取消")}${btn("confirm", s.modal === "back" ? "返回材料列表" : "确认清空", "", "primary")}</div>`;
      break;
    case "expand":
      title = esc(s.report.findings.find((x) => x.id === s.active).title);
      wide = true;
      content = imageView(s, s.report.findings.find((x) => x.id === s.active), true);
      break;
    case "allrefs": {
      const x = s.report.numbers.find((n) => n.key === s.numKey), page = s.refPage;
      title = "数值 " + esc(x.key) + " 的位置";
      content = `<div class="pl-pager">${btn("refprev", "上一页", "", "compact", page ? "" : "disabled")}<small>${page + 1} / ${Math.ceil(x.n / 100)} 页 · ${x.n} 处</small>${btn("refnext", "下一页", "", "compact", (page + 1) * 100 < x.n ? "" : "disabled")}</div>` + tableHtml(["原始位置", "列标题"], x.refs.slice(page * 100, page * 100 + 100).map((v) => [cellRef(s.report, v), s.report.tables[v[0]].headers[v[2]]]));
      break;
    }
  }
  return `<dialog class="pl-dialog ${wide ? "big" : ""}" aria-labelledby="pl-modal-title"><header class="pl-row"><h2 id="pl-modal-title">${title}</h2>${btn("dismiss", "", "close", "plain compact", 'aria-label="关闭"')}</header><div class="pl-dialog-body">${content}</div></dialog>`;
}

// src/ui.css
var ui_default = `:host{all:initial;display:block;height:100%;min-height:0;min-width:0;overflow:hidden;color-scheme:light}
.pl{--ink:#132947;--quiet:#506888;--light:#627998;--line:#dbe7f7;--soft:#f3f7fd;--primary:#175fc6;--bright:#1767d5;--selected:#eaf3ff;--alert:#b13830;--shadow:0 3px 8px #3165ab05,0 14px 38px #385e9c0b;color:var(--ink);background:radial-gradient(ellipse at 84% -20%,#cfe6ff99,transparent 53%),linear-gradient(150deg,#edf5ff,#f7faff 62%,#eef5ff);display:block;position:relative;height:100%;width:100%;overflow:auto;overscroll-behavior:contain;font:14px/1.65 "Inter","Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",Arial,sans-serif;letter-spacing:.005em;text-align:left;container:paper / inline-size;scrollbar-width:thin;text-rendering:optimizeLegibility;isolation:isolate;font-variant-numeric:tabular-nums}
*,*::before,*::after{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#b8cce7 transparent}
[hidden]{display:none!important}
h1,h2,h3,p,figure{margin:0;padding:0}
h1,h2,h3,strong,b{font-weight:630}
h1{font-size:27px;line-height:1.38;letter-spacing:.01em}
h2{font-size:17px;line-height:1.5}
h3{font-size:15px;line-height:1.55}
p,small,td,b,span,strong,h1,h2,h3{overflow-wrap:anywhere}
small,.pl-subtle{font-size:12px;line-height:1.55;color:var(--quiet);font-weight:400}
p{line-height:1.75}
svg{flex:none;vertical-align:middle}
button,select,textarea,input,dialog{color:inherit;font:inherit;letter-spacing:inherit}
button{cursor:pointer;outline-offset:3px;display:inline-flex;align-items:center;justify-content:center;border:0;padding:0;background:none;transition:color .15s,background .15s,border-color .15s,box-shadow .15s}
button:disabled{opacity:.46;cursor:default}
input,textarea,select{accent-color:var(--primary);background:#fff;min-width:0}
select,textarea,input[type=search]{border:1px solid #cdddf1;border-radius:8px;padding:8px 11px;line-height:1.55;font-size:13px}
select{cursor:pointer;text-overflow:ellipsis;padding:7px 8px;max-width:100%}
textarea{display:block;width:100%;resize:vertical;min-height:60px}
::placeholder{color:#7285a0}
:focus-visible{outline:2px solid #2371d9;outline-offset:2px}
select:focus,textarea:focus,input:focus{outline:2px solid #3e88f45c;outline-offset:0;border-color:#317de3}
.pl-row,.pl-top,.pl-intro-title,.pl-summary,.pl-pager,.pl-pics-top,.pl-mixer{display:flex;align-items:center;justify-content:space-between;gap:12px}
.pl-btn{border-radius:9px;padding:9px 15px;gap:7px;line-height:20px;min-height:39px;font-size:13px;font-weight:560;background:#fff;color:#284464;border:1px solid #c9daef;white-space:nowrap}
.pl-btn:hover:enabled{background:#f0f6ff;color:#124ea5;border-color:#87b3f2}
.pl-btn.primary{background:linear-gradient(115deg,#2671e7,#1457c8);border-color:#1c63d3;color:#fff;box-shadow:inset 0 1px #ffffff40,0 4px 11px #205fca26}
.pl-btn.primary:hover:enabled{background:#104fac;color:white;border-color:#104fac}
.pl-btn.plain{background:transparent;border-color:transparent;color:#385679;padding-inline:10px}
.pl-btn.plain:enabled:hover{background:#eaf3ff;border-color:transparent;color:var(--primary)}
.pl-btn.outline{color:#1758b0;border-color:#bed7f6;background:#ffffffbd;box-shadow:0 2px 6px #2861b509}
.pl-btn.wide{width:100%;min-height:46px;font-size:15px;flex-direction:row-reverse}
.pl-btn.primary:disabled{opacity:1;background:#e3efff;border-color:#d7e7fd;color:#58769d;box-shadow:none}
.pl-btn.primary:enabled:hover{box-shadow:0 4px 14px #2066ce40}
.pl-btn.compact{padding:4px 8px;min-height:30px;font-size:12.5px;gap:5px;border-radius:7px}
.pl-buttons,.pl-top-actions,.pl-brand,.pl-private,.pl-guide>div,.pl-code,.pl-steps,.pl-tags,.pl-item-kind,.pl-toolbar,.pl-file,.pl-status,.pl-modes,.pl-search,.pl-check{display:flex;align-items:center;gap:10px}
.pl-buttons,.pl-tags,.pl-toolbar,.pl-status{flex-wrap:wrap}
.pl-top{border-bottom:1px solid var(--line);min-height:72px;padding:13px max(4%,(100% - 1180px)/2);background:#ffffffed}
.pl-brand{gap:11px}
.pl-brand>svg{width:38px;height:38px;filter:drop-shadow(0 4px 8px #1f64d821)}
.pl-brand>div{display:flex;align-items:baseline;gap:10px}
.pl-brand strong{font-size:18px;letter-spacing:.025em;font-weight:690}
.pl-brand span{color:#547297;font-size:12px;line-height:20px;font-weight:520;letter-spacing:.035em;border-left:1px solid #d1e0f2;padding-left:10px}
.pl-private{gap:6px;font-size:12px;color:#1a559a;border-radius:20px;background:#edf6ff;padding:5px 11px}
.pl-top-actions{gap:14px}
.pl-intro{width:min(1130px,92%);margin:clamp(32px,6.3vh,72px) auto 20px}
.pl-intro-title{margin:0 0 25px;align-items:center}
.pl-intro-title h1{font-size:30px;font-weight:680;letter-spacing:.02em}
.pl-intro-title p{font-size:14.5px;letter-spacing:.015em}
.pl-intro-title p,.pl-summary p{color:var(--quiet);margin-top:6px}
.pl-start-grid{display:grid;grid-template-columns:minmax(0,1.76fr) minmax(295px,1fr);align-items:stretch;gap:22px}
.pl-card{background:#fff;box-shadow:var(--shadow);border:1px solid var(--line);border-radius:20px;padding:26px;min-width:0}
.pl-files,.pl-rules{display:flex;flex-direction:column}
.pl-files h2:first-child,.pl-rules>h2{display:flex;align-items:center;gap:8px}
.pl-title-icon{display:inline-flex;color:var(--primary);align-items:center}
.pl-files>.pl-row>.pl-subtle{display:inline-flex;align-items:center;gap:6px}
.pl-private{border:1px solid #d6eaff}
.pl-opts summary:hover{color:var(--primary)}
.pl-dialog{box-shadow:0 25px 90px #132d5a38}
.pl-brand>div{align-items:center}
.pl-types div svg{stroke-width:1.65}
.pl-drop .pl-buttons>.pl-btn{min-height:42px;padding-inline:17px}
.pl-drop .pl-buttons>.pl-btn:first-child{padding-inline:22px}
.pl-btn:not(.primary):not(.plain):hover:enabled{background:#f1f7ff;border-color:#8cb6f1;color:#0c4fae}

.pl-files>.pl-row,.pl-rules>h2{margin-bottom:20px;min-height:29px}
.pl-drop{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;min-height:288px;border:1.5px dashed #93b9ef;border-radius:15px;padding:19px 12px 24px;background:radial-gradient(ellipse at 50% 37%,#dfedff99,transparent 72%),radial-gradient(#bcd8f74d .8px,transparent .9px) 0 0/15px 15px,linear-gradient(#f5faff,#f1f7ff);flex:1;text-align:center;transition:.2s}
.pl-drop.small{min-height:78px;flex:none;padding:15px 10px}
.pl-drop.hover{background:#e4f0ff;box-shadow:inset 0 0 0 1px #4187ee}
.pl-drop h2{margin:1px 0 0;font-size:19px;letter-spacing:.01em}
.pl-drop p{font-size:12.5px;color:var(--quiet)}
.pl-drop .pl-buttons{justify-content:center;gap:8px}
.pl-drop p+.pl-buttons{margin:11px 0 2px}
.pl-documents{width:238px;height:116px;max-width:80%;display:block;filter:drop-shadow(0 7px 12px #275aa810)}
.pl-types{display:grid;gap:11px;padding:20px 2px 0}
.pl-types div{display:grid;grid-template-columns:21px 76px auto;align-items:center;gap:8px;font-size:13px}
.pl-types svg{color:#377ccc}
.pl-types span{font-size:12px;color:var(--quiet)}
.pl-types b{font-weight:540}
.pl-strips{display:grid;gap:24px;margin:5px 0 29px}
.pl-strips>div{display:grid;grid-template-columns:42px auto;gap:14px;align-items:start}
.pl-strips>div>span,.pl-fileicon{display:grid;place-items:center;height:42px;background:#eaf3ff;border-radius:12px;color:#2466d1}
.pl-strips>div:nth-child(2)>span{background:#e5f6ff;color:#1071b2}
.pl-strips>div:nth-child(3)>span{background:#eef0ff;color:#5060c5}
.pl-strips b{font-weight:640;font-size:15px}
.pl-strips div p{margin-top:4px;color:var(--quiet);font-size:13px;line-height:1.65}
.pl-opts{border-top:1px solid var(--line);padding:14px 0;margin-top:auto;margin-bottom:3px;color:#3b5577;font-size:13px}
.pl-opts summary{display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:550;list-style:none;min-height:26px}
.pl-opts summary svg:last-child{margin-left:auto}
.pl-opts[open] summary svg:last-child{transform:rotate(180deg)}
.pl-opts[open] summary{margin-bottom:10px}
.pl-opts[open]>.pl-row{margin-top:6px}
.pl-check{cursor:pointer;font-size:13px;gap:7px;padding:5px 0}
.pl-check input{width:15px;height:15px;margin:0}
.pl-guide{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:20px;padding:15px 20px;background:#e7f2ffc9;color:#2d527d;border-radius:14px;border:1px solid #d7e9ff;font-size:13px}
.pl-guide>div{gap:9px}
.pl-guide .pl-btn{color:var(--primary)}
.pl-foot{font-size:12px;color:var(--quiet);text-align:center;margin:22px 0 22px}
.pl-file{padding:11px 2px;border-bottom:1px solid #e0ebf8;font-size:13px}
.pl-file b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;font-weight:520}
.pl-list-files{margin-top:8px;max-height:340px;overflow-y:auto;flex:1;min-height:120px}
.pl-fileicon{width:32px;height:32px;flex:none;border-radius:8px}
.pl-size{color:var(--quiet);font-size:12px;margin-top:13px}
.pl-running{max-width:530px;width:92%;padding:42px 36px;margin:12vh auto 0;text-align:center}
.pl-running .pl-brand{justify-content:center}
.pl-running .pl-brand svg{width:48px;height:48px}
.pl-running h1{font-size:21px;margin:18px 0 8px}
.pl-running progress{width:100%;margin:19px 0;height:8px;accent-color:var(--primary)}
.pl-running .pl-btn{margin-top:24px}
.pl-help{font-size:13px;line-height:1.75;color:var(--quiet)}
.pl-result{width:min(1470px,93%);margin:23px auto 30px}
.pl-summary{margin:0 0 15px}
.pl-summary h1{font-size:23px;display:flex;gap:11px;align-items:center}
.pl-summary p{font-size:13px;margin-top:4px}
.pl-demo-tag{font-size:11px;font-weight:550;color:#175abf;background:#e2efff;letter-spacing:.04em;padding:4px 8px;border-radius:5px}
.pl-scope{display:inline-flex;margin-left:15px;gap:4px;color:#945e13;font-size:12.5px;vertical-align:middle}
.pl-scope:hover{color:#6d3809;text-decoration:underline}
.pl-metrics{display:flex;align-items:center;padding:3px 0}
.pl-stat{display:flex;align-items:baseline;gap:8px;color:var(--quiet);font-size:13px;padding:0 20px;border-left:1px solid #d0def1;line-height:1.2}
.pl-stat:first-child{border-left:0}
.pl-stat:last-child{padding-right:0}
.pl-stat b{font-size:24px;color:var(--ink);font-weight:620}
.pl-stat.urgent b,.pl-verdict.high{color:var(--alert)}
.pl-stat.good b{color:var(--primary)}
.pl-tabs{display:flex;align-items:center;gap:26px;white-space:nowrap;overflow-x:auto;border-bottom:1px solid #d7e4f6;margin:0 0 18px}
.pl-tabs button{display:inline-flex;align-items:center;gap:7px;color:#405e80;padding:11px 2px 12px;border-bottom:2.5px solid transparent;font-weight:520;line-height:23px}
.pl-tabs button span{font-size:11px;line-height:19px;padding:0 6px;border-radius:6px;color:#4b6384;background:#e6eef9}
.pl-tabs button[aria-pressed=true]{border-color:#1b65cc;color:#154fa8;font-weight:680}
.pl-tabs button[aria-pressed=true] span{background:#dceeff;color:var(--primary)}
.pl-tabs button:hover{color:var(--primary)}
.pl-split{display:grid;grid-template-columns:minmax(288px,27.5%) minmax(0,1fr);gap:18px;align-items:start}
.pl-queue,.pl-review{min-height:480px;height:calc(100dvh - 255px);overflow:auto;overscroll-behavior:contain;border-radius:14px}
.pl-queue{padding:0;display:flex;flex-direction:column;overflow:hidden}
.pl-filters{padding:15px 14px 14px;border-bottom:1px solid var(--line)}
.pl-filters>div{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px}
.pl-filters select{padding:6px 8px;font-size:12px;color:#324968}
.pl-search{position:relative;flex:1;min-width:120px}
.pl-search>svg{position:absolute;left:11px;color:var(--quiet)}
.pl-search input{appearance:none;width:100%;padding-left:33px;background:#f7faff;border:1px solid var(--line)}
.pl-items{overflow:auto;min-height:0;padding:8px;flex:1}
.pl-item{display:block;width:100%;text-align:left;border:1px solid transparent;border-radius:10px;padding:13px 12px;position:relative}
.pl-item+.pl-item:before{content:'';position:absolute;top:-1px;left:12px;right:12px;border-top:1px solid #e8f0fb}
.pl-item.selected:before,.pl-item.selected+.pl-item:before{display:none}
.pl-item:hover{background:#f4f8ff}
.pl-item.selected{background:#eaf3ff;border-color:#86b8fa;box-shadow:inset 3px 0 #2774d7}
.pl-item-kind{font-size:12px;color:#506887;gap:5px}
.pl-item.selected .pl-item-kind,.pl-item.selected strong{color:#174e9f}
.pl-item strong{display:block;margin:6px 0 3px;font-size:14px;line-height:1.55}
.pl-item small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl-badge{display:inline-flex;border-radius:6px;color:#475f80;background:#e9f2ff;font-size:11.5px;line-height:20px;font-weight:550;padding:1px 7px}
.pl-badge.high{color:var(--alert);background:#ffebe5}
.pl-badge.medium{color:#8a5708;background:#fff2d7}
.pl-badge.done{color:var(--primary);background:#dcebff}
.pl-code,.pl-steps{gap:10px;font-size:12px;color:var(--quiet)}
.pl-steps{gap:7px}
.pl-steps button{color:var(--ink)}
.pl-review{padding:21px 25px;min-width:0}
.pl-review h2{margin:5px 0 13px;font-size:21px;letter-spacing:.007em}
.pl-pics-top{margin:7px 0 11px;flex-wrap:wrap}
.pl-modes{padding:3px;background:#eef5ff;border-radius:8px;gap:1px}
.pl-modes button{font-size:12.5px;font-weight:560;padding:3px 15px;line-height:21px;color:var(--quiet);border-radius:6px}
.pl-modes button[aria-pressed=true]{background:#fff;color:var(--primary);box-shadow:0 1px 3px #154da621}
.pl-pics-top .pl-buttons{gap:3px}
.pl-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
.pl-visual,.pl-aligned{overflow:hidden;background:#e4eefb;border-radius:10px;display:flex;justify-content:center;align-items:center}
.pl-visual svg,.pl-aligned canvas{display:block;width:100%;height:clamp(159px,25vh,310px);object-fit:contain}
.pl-aligned canvas{height:clamp(200px,32vh,340px)}
.pl-frame figcaption{margin:7px 1px 0;line-height:1.55;font-size:12px;color:#3e597c;overflow-wrap:anywhere}
.pl-frame figcaption b{display:inline-flex;align-items:center;justify-content:center;border-radius:5px;background:#fff1b2;color:#755800;font-weight:650;margin-right:4px;width:19px;height:19px}
.pl-frame+figure figcaption b{background:#cfe6ff;color:#104fa8}
.pl-mixer{margin-top:10px;font-size:12px;color:var(--quiet);flex-wrap:wrap}
.pl-mixer label{display:flex;align-items:center;gap:8px}
.pl-mixer input{width:min(210px,40cqw)}
.pl-tags,.pl-locs{gap:6px;display:flex;align-items:center;flex-wrap:wrap;margin:13px 0}
.pl-tags span,.pl-locs span{background:#f0f5fc;color:#355477;border:1px solid #e0ebf7;font-size:12px;padding:3px 9px;line-height:1.55;border-radius:7px}
.pl-locs span{font-size:13px;color:#215db3}
.pl-proof{margin:11px 0 8px}
.pl-proof p{font-size:13.5px;color:#233d60}
.pl-proof .pl-advice{display:flex;align-items:start;gap:7px;font-size:12.8px;color:#475e7e;margin:8px 0 0}
.pl-advice svg{margin-top:3px;color:var(--primary)}
.pl-record{border-top:1px solid var(--line);padding-top:15px;margin-top:17px}
.pl-status{gap:7px;margin:10px 0}
.pl-status button{border-radius:8px;border:1px solid #d4e2f4;padding:6px 12px;color:#425d7e;gap:5px;font-size:12.5px;font-weight:510}
.pl-status button:hover,.pl-status button[aria-pressed=true]{border-color:#88b4ec;background:#eaf3ff;color:var(--primary)}
.pl-empty{text-align:center;padding:48px 13px;color:var(--quiet)}
.pl-empty h3{font-size:18px;color:var(--ink);margin:14px auto 7px}
.pl-sheet{padding:25px 29px}
.pl-sheet>p{margin-top:8px}
.pl-sheet>h3,.pl-claim-grid h3{margin:23px 0 9px}
.pl-sheet h2{font-size:20px}
.pl-toolbar{margin-top:20px;gap:18px}
.pl-toolbar .pl-search{max-width:415px}
.pl-pager{justify-content:flex-end;font-size:13px;margin:9px 0}
.pl-queue .pl-pager{justify-content:center;margin:6px 0}
.pl-table-scroll{overflow:auto;max-height:520px;border:1px solid var(--line);border-radius:10px;margin:11px 0 18px}
table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px;color:#324f73;line-height:1.7}
th,td{padding:11px 12px;vertical-align:top;min-width:64px;text-align:left}
th{background:#eaf3ff;white-space:nowrap;font-weight:620;color:#253e64;position:sticky;top:0}
td{border-top:1px solid #e2ecf9}
tbody tr:hover{background:#f6faff}
td .pl-btn.plain{color:var(--primary)}
.pl-warnings{background:#fffaec;padding:14px 20px 14px 34px;margin:12px 0;color:#79520e;font-size:13px;border-radius:9px}
.pl-warnings li+li{margin-top:6px}
.pl-claim-choice{display:flex;align-items:center;gap:15px;margin:19px 0;font-size:13px;font-weight:590}
.pl-claim-choice select{flex:1;font-weight:400}
.pl-claim-grid{display:grid;grid-template-columns:1fr 1.18fr;gap:26px;align-items:start}
.pl-claim-grid>div{min-width:0}
.pl-claim-grid p{font-size:13px}
.pl-claim-grid .pl-callout{padding:18px 20px;margin:0;background:#eff6ff;border-radius:10px}
.pl-callout h3{margin-top:7px;font-size:17px}
.pl-verdict{font-weight:650;color:var(--primary);margin-bottom:3px}
.pl-plot{border:1px solid #cfdff5;border-radius:11px;padding:14px 18px}
.pl-plot h3{margin:0}
.pl-plot>select{width:100%;margin:7px 0}
.pl-plot .pl-warn{font-size:12px;color:#975c0d;margin:0 0 8px}
.pl-plot .pl-row{flex-wrap:wrap}
.pl-stage{display:grid;place-items:center;margin:8px 0;overflow:hidden}
.marker-svg{display:block;width:100%;max-height:350px;cursor:crosshair;touch-action:manipulation}
.pl-plot>.pl-row+.pl-row,.pl-plot>.pl-row+p{margin-top:10px}
.pl-dialog{color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:0;width:min(560px,92vw);max-height:89vh;box-shadow:0 15px 90px #102e573b}
.pl-dialog::backdrop{background:#142b4f66;backdrop-filter:blur(3px)}
.pl-dialog.big{width:min(1510px,95vw);max-height:96vh}
.pl-dialog.big .pl-visual svg,.pl-dialog.big .pl-aligned canvas{height:min(62vh,670px)}
.pl-dialog>header{background:#fff;border-bottom:1px solid var(--line);padding:15px 21px;position:sticky;top:0;z-index:2}
.pl-dialog-body{padding:21px 24px}
.pl-dialog-body>h3{margin:18px 0 7px}
.pl-dialog-body>h3:first-child{margin-top:0}
.pl-dialog-body>p{font-size:13.5px;margin:8px 0 13px}
.pl-dialog-body textarea{margin:14px 0}
.pl-export{width:100%;padding:14px 15px;border-radius:10px;border:1px solid var(--line);display:grid;grid-template-columns:auto 24px;text-align:left;justify-content:stretch;align-items:center;gap:4px;margin-top:10px}
.pl-export b{color:var(--primary)}
.pl-export span{font-size:13px;grid-row:2;color:var(--quiet)}
.pl-export svg{grid-row:1/3;grid-column:2;color:var(--primary)}
.pl-export:hover{background:#eaf5ff;border-color:#a3caff}
.pl-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#133c74;color:white;border-radius:10px;font-size:13px;line-height:1.5;padding:12px 18px;box-shadow:0 5px 20px #153e7323;max-width:min(540px,90vw);z-index:30;pointer-events:none}
@container paper (max-width:1040px){
 .pl-intro{margin-top:32px}.pl-start-grid{gap:15px;grid-template-columns:1.55fr 1fr}.pl-card{padding:20px}
 .pl-queue{padding:0}.pl-review{padding:19px}.pl-stat{padding:0 13px}
 .pl-drop .pl-btn{padding-inline:10px}.pl-result{width:95%}
 .pl-split{grid-template-columns:265px minmax(0,1fr);gap:13px}
 .pl-top{padding-inline:3%}.pl-top-actions{gap:6px}.pl-brand span{display:none}
 .pl-stage .marker-svg{height:auto}.pl-types div{grid-template-columns:20px 65px auto;gap:7px}
}
@container paper (max-width:790px){
 .pl-drop .pl-buttons>.pl-btn,.pl-drop .pl-buttons>.pl-btn:first-child{padding-inline:12px}
 .pl-start-grid,.pl-split,.pl-claim-grid{grid-template-columns:1fr}
 .pl-queue,.pl-review{min-height:0;height:auto}.pl-items{max-height:225px}
 .pl-queue .pl-filters{display:flex;gap:9px;flex-wrap:wrap}.pl-filters>div{margin:0}.pl-filters{padding:10px}
 .pl-result{width:93%}.pl-intro{width:93%}.pl-summary,.pl-guide{flex-wrap:wrap}
 .pl-stat:first-child{padding-left:0}.pl-private{display:none}
 .pl-top-actions .pl-btn{padding-inline:9px;font-size:12px}
 .pl-strips{gap:15px}.pl-intro-title p{font-size:13px}
 .pl-visual svg{height:clamp(135px,26cqw,245px)}
 .pl-queue .pl-item{padding:10px 12px}.pl-tabs{gap:18px}
 .pl-toolbar{flex-wrap:wrap;gap:10px}.pl-toolbar .pl-search{flex-basis:100%}
 .pl-claim-choice{display:block}.pl-claim-choice select{width:100%;margin-top:6px}
}
@container paper (max-width:550px){
 .pl-top,.pl-intro-title{flex-wrap:wrap}.pl-top{gap:8px;min-height:60px;padding:11px 13px}.pl-brand>svg{width:29px;height:29px}
 .pl-brand strong{font-size:15px}.pl-brand{gap:6px}.pl-top-actions{gap:3px;flex-wrap:wrap}
 .pl-top-actions .pl-btn{padding:5px 6px;gap:4px;min-height:31px}.pl-drop{min-height:240px}.pl-drop.small{min-height:auto}
 .pl-documents{height:88px;width:185px}.pl-drop .pl-buttons>.pl-btn,.pl-drop .pl-buttons>.pl-btn:first-child{padding-inline:9px;font-size:12px;min-height:36px;gap:5px}
 .pl-files>.pl-row>.pl-subtle{font-size:11px}.pl-intro{margin-top:21px}.pl-intro-title{margin-bottom:15px}.pl-intro-title h1{font-size:23px}
 .pl-files,.pl-rules,.pl-review,.pl-sheet{padding:15px}
 .pl-sheet h2,.pl-review h2{font-size:18px}.pl-subtle{font-size:11px}
 .pl-pair{grid-template-columns:1fr}.pl-visual svg{height:auto;max-height:300px}.pl-dialog.big .pl-visual svg{height:auto}
 .pl-summary h1{font-size:21px}.pl-summary p{font-size:12px}.pl-summary .pl-scope{margin-left:2px}
 .pl-tabs{gap:14px}.pl-tabs button{font-size:13px;gap:4px}.pl-tabs button span{display:none}.pl-modes button{padding:3px 10px}
 .pl-pics-top{gap:5px}.pl-queue .pl-filters>div{width:100%}.pl-status button{padding:5px 9px}
 .pl-dialog-body{padding:15px}.pl-table-scroll{max-height:400px}.pl-steps{gap:0}.pl-record h3{font-size:14px}
 .pl-stat{padding-inline:9px;font-size:12px}.pl-stat b{font-size:20px}
}
@container paper (max-width:375px){
 .pl-drop .pl-buttons{gap:6px}.pl-drop .pl-buttons>.pl-btn:first-child{width:100%}
 .pl-top-actions .pl-btn svg{display:none}.pl-title-icon{display:none}
}
@media (max-height:770px){
 .pl-intro{margin-top:25px}.pl-top{min-height:61px;padding-block:9px}.pl-result{margin-top:15px}
 .pl-queue,.pl-review{height:calc(100dvh - 223px)}
 .pl-tabs{margin-bottom:12px}.pl-summary{margin-bottom:6px}
 @container paper (max-width:790px){.pl-queue,.pl-review{height:auto}}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}

.pl-assist{padding:9px 11px;border-radius:9px;background:#f0f6ff;margin-top:7px}
.pl-assist .pl-buttons{margin-top:6px;gap:7px}
.pl-assist button{color:var(--primary);white-space:normal;word-break:break-word}

.pl-binding{display:grid;gap:10px;padding:14px;background:var(--pale,#f2f7ff);border:1px solid #d8e6fa;border-radius:10px;font-size:13px;grid-template-columns:minmax(0,1fr)}
.pl-binding label{display:grid;gap:4px;grid-template-columns:minmax(0,1fr)}
.pl-binding p{margin:0;overflow-wrap:anywhere}
.pl-binding select{width:100%;min-width:0;text-overflow:ellipsis}

.pl-demo-choices{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.pl-study-menu{display:grid;gap:10px;margin:18px 0}
.pl-study-menu button{display:grid;grid-template-columns:26% 1fr 17px;gap:16px;width:100%;padding:10px;align-items:center;text-align:left;border:1px solid var(--line);border-radius:12px;background:#fff}
.pl-study-menu small{display:block;color:var(--quiet);font-size:13px;line-height:1.5;margin-top:3px}
.pl-study-menu b{font-size:16px}
.pl-study-menu canvas{display:block;width:100%;height:auto;border-radius:6px;border:1px solid var(--line)}
.pl-study-menu button:hover,.pl-study-choice:hover{background:#f6faff;border-color:#86b5ef}
.pl-study{margin:0 0 10px;padding:13px 16px;border:1px solid var(--line);border-radius:13px;background:white}
.pl-study-head{display:flex;align-items:center;gap:6px 14px;flex-wrap:wrap;margin:0 0 10px}
.pl-study-head>span{font-size:13px;color:var(--quiet)}
.pl-study-head button{display:inline-flex;align-items:center;gap:5px;color:var(--primary);font-size:13px;font-weight:600;margin-left:auto}
.pl-study-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,406px),1fr));gap:9px}
.pl-study-choice{display:flex;align-items:center;justify-content:flex-start;gap:4px 16px;flex-wrap:wrap;text-align:left;padding:9px 14px;border:1px solid var(--line);border-radius:9px;font-size:13px}
.pl-study-choice svg{margin-left:auto}
.pl-study-choice[aria-pressed=true]{background:var(--selected);color:var(--primary);border-color:#4381d9}
.pl-missed{color:var(--alert);font-weight:650}
@container paper (max-width:880px){
  .pl-intro-title{flex-wrap:wrap}
  .pl-study-head button{margin:0}
}
@container paper (max-width:540px){
  .pl-demo-choices .pl-btn{font-size:12px;padding:6px 9px}
  .pl-study-menu button{grid-template-columns:24% 1fr;gap:10px}
  .pl-study-menu button svg{display:none}
  .pl-study-menu b{font-size:14px}
  .pl-study{padding:10px}
  .pl-study-choice{font-size:12px;padding:9px;gap:5px 10px}
  .pl-study-choice b{flex-basis:100%}
}
`;

// src/app.js
var valid = /\.(?:xlsx|csv|tsv|txt|md|docx|pdf|jpe?g|tiff?|png|gif|webp|bmp)$/i;
var imageLoad = async (url) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};
async function align(root, s) {
  const entry = s.report?.findings.find((x) => x.id === s.active);
  if (!entry || entry.kind !== "images") return;
  const data = entry.data, canvas = root.querySelector(".pl-dialog canvas[data-align]") || root.querySelector("canvas[data-align]");
  if (!canvas) return;
  const [a, b] = await Promise.all([imageLoad(s.urls[data.source]), imageLoad(s.urls[data.target])]);
  if (!canvas.isConnected) return;
  const ctx = canvas.getContext("2d");
  const transform = new DOMMatrix(data.matrix).inverse();
  const xs = data.areaA.map((pt) => pt[0] * a.width), ys = data.areaA.map((pt) => pt[1] * a.height);
  const left = Math.floor(Math.max(0, Math.min(...xs) - 25)), top = Math.floor(Math.max(0, Math.min(...ys) - 25));
  const w = canvas.width = Math.ceil(Math.min(a.width, Math.max(...xs) + 25) - left);
  const h2 = canvas.height = Math.ceil(Math.min(a.height, Math.max(...ys) + 25) - top);
  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h2);
    ctx.translate(-left, -top);
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = s.mode === "align" ? s.mix / 100 : 1;
    if (s.mode === "diff") ctx.globalCompositeOperation = "difference";
    ctx.transform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f);
    ctx.drawImage(b, 0, 0);
  };
  draw();
  canvas.refresh = draw;
}
var startState = () => ({
  files: [],
  report: null,
  studies: null,
  urls: [],
  working: false,
  demo: false,
  tab: "issues",
  kind: "",
  status: "",
  query: "",
  active: "",
  mode: "side",
  mix: 50,
  boxes: true,
  numericQuery: "",
  onlyRepeat: false,
  exact: true,
  numPage: 0,
  claim: 0,
  binding: false,
  bindTable: "",
  bindA: "",
  bindB: "",
  chart: null,
  axis: "up",
  reverse: false,
  marks: [],
  modal: "",
  refPage: 0,
  settings: false,
  options: { alpha: 0.05, self: true, mirrors: true, fine: true, filterAnnotations: true, includeMeta: false, outliers: true, longitudinal: false }
});
function createPaperLens(load) {
  const holder = document.createElement("div");
  holder.style.cssText = "height:100%;width:100%;min-height:0;min-width:0;overflow:hidden;display:block;";
  const root = holder.attachShadow({ mode: "open" });
  root.innerHTML = "<style>" + ui_default + '</style><div class="pl" lang="zh-CN"><div data-body></div><div data-layer></div><div role="status" aria-live="polite" class="pl-toast" hidden></div></div>';
  const $ = (selector) => root.querySelector(selector), wrap = $(".pl"), body = $("[data-body]"), layer2 = $("[data-layer]");
  let s = startState(), stopper = null, disposed = false, timer, previousFocus, ordinal = 1;
  const selected = () => s.report?.findings.find((x) => x.id === s.active);
  const revoke = () => {
    s.urls.forEach((url) => URL.revokeObjectURL(url));
    s.urls = [];
  };
  function toast(text) {
    if (disposed) return;
    const el = $(".pl-toast");
    el.textContent = text;
    el.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => {
      el.hidden = true;
    }, 4800);
  }
  function draw(keep = true) {
    if (disposed) return;
    const scroll = keep ? wrap.scrollTop : 0, listScroll = keep ? $(".pl-items")?.scrollTop : 0;
    const reviewScroll = keep ? $(".pl-review")?.scrollTop : 0;
    body.innerHTML = header(s) + (s.working ? progressView(s) : s.report ? reportView(s) : landing(s));
    wrap.scrollTop = scroll;
    if ($(".pl-items")) $(".pl-items").scrollTop = listScroll || 0;
    if ($(".pl-review")) $(".pl-review").scrollTop = reviewScroll || 0;
    align(root, s).catch(() => toast("叠加图加载失败，请切回并排查看。"));
  }
  function dismiss() {
    $("dialog")?.close();
    layer2.replaceChildren();
    s.modal = "";
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  }
  function dialog(name2) {
    if (!s.modal) previousFocus = root.activeElement;
    else $("dialog")?.close();
    s.modal = name2;
    layer2.innerHTML = modal(s);
    const el = $("dialog");
    el.addEventListener("cancel", (event) => {
      event.preventDefault();
      dismiss();
      draw();
    });
    el.showModal();
    if (name2 === "studies") paintSwatches(el);
    if (name2 === "paste") $("[data-pasted]").focus();
    if (name2 === "expand") align(root, s).catch(() => toast("无法加载图片。"));
  }
  function reset(keep = false) {
    const files = keep && !s.demo ? s.files : [], opts = s.options;
    clearTimeout(timer);
    $(".pl-toast").hidden = true;
    revoke();
    s = startState();
    s.files = files;
    s.options = opts;
    draw(false);
  }
  function choose(entries, folder = false) {
    if (s.working || s.report) return;
    const names = new Set(s.files.map((x) => x.name));
    const old = s.files.length;
    let skipped = 0, unsupported = 0;
    let sum = s.files.reduce((n, x) => n + x.file.size, 0);
    for (const file of entries) {
      let name2 = file.webkitRelativePath || file.name;
      if (folder && (!valid.test(name2) || /(^|\/)(?:~\$|\.)/.test(name2))) {
        unsupported++;
        continue;
      }
      if (s.files.length >= LIMIT.files || file.size > LIMIT.fileBytes || sum + file.size > LIMIT.totalBytes) {
        skipped++;
        continue;
      }
      if (names.has(name2)) {
        const stem = name2.replace(/(\.[^/.]+)$/, "");
        let n = 2;
        while (names.has(name2)) name2 = stem + " (" + n++ + ")" + file.name.slice(file.name.lastIndexOf(".") >= 0 ? file.name.lastIndexOf(".") : file.name.length);
      }
      names.add(name2);
      s.files.push({ name: name2, file });
      sum += file.size;
    }
    draw();
    if (skipped || unsupported || s.files.length === old) toast("已添加 " + (s.files.length - old) + " 份。" + (skipped ? "超过数量或大小限制 " + skipped + " 份。" : "") + (unsupported ? "跳过不支持的格式或隐藏文件 " + unsupported + " 份。" : ""));
  }
  async function begin(demo = false) {
    if (s.working || s.report || !demo && !s.files.length) return;
    clearTimeout(timer);
    $(".pl-toast").hidden = true;
    s.working = true;
    const type = typeof demo === "string" ? demo : "";
    s.demo = !!demo;
    const ctrl = stopper = new AbortController();
    try {
      let sample;
      if (type) {
        sample = await studyFiles(type, ctrl.signal);
        ctrl.signal.throwIfAborted();
        s.files = sample.files;
      } else if (demo) {
        s.files = (await demoFiles()).map((file) => ({ file, name: file.name }));
        ctrl.signal.throwIfAborted();
      }
      draw(false);
      const review = (options2, label2 = "") => analyze(s.files, options2, load, ({ stage, index, total }) => {
        if (disposed || stopper !== ctrl) return;
        const message = $("[data-progress]"), bar = $("progress");
        if (!bar) return;
        message.textContent = label2 + stage + (total > 1 ? " · " + index + " / " + total : "…");
        if (index > 0 && total) {
          bar.max = total;
          bar.value = index;
        } else bar.removeAttribute("value");
      }, ctrl.signal);
      let result;
      if (sample) {
        const settings = { ...s.options, self: true, mirrors: true, fine: true };
        const on = await review({ ...settings, filterAnnotations: true }, "1 / 2　开启过滤 · ");
        const off = await review({ ...settings, filterAnnotations: false }, "2 / 2　关闭过滤 · ");
        const { targets } = sample;
        const meta = { type, targets, on: scoreStudy(on, targets), off: scoreStudy(off, targets) };
        on.study = { ...meta, mode: "on" };
        off.study = { ...meta, mode: "off" };
        s.studies = { on, off };
        result = on;
      } else result = await review({ ...s.options });
      if (disposed || ctrl.signal.aborted) return;
      s.report = result;
      s.urls = result.images.map((x) => URL.createObjectURL(x.preview));
    } catch (e) {
      if (demo) s.files = [];
      s.demo = false;
      toast(e.name === "AbortError" ? "检查已取消。" : errorText(e));
    } finally {
      if (stopper === ctrl) {
        stopper = null;
        s.working = false;
        draw(false);
      }
    }
  }
  function go(id2) {
    if (!id2) return;
    s.active = id2;
    s.mode = "side";
    s.boxes = true;
    s.mix = 50;
    draw();
    if ($(".pl-review")) $(".pl-review").scrollTop = 0;
    $(".pl-item.selected")?.scrollIntoView({ block: "nearest" });
    if (wrap.clientWidth < 790) $(".pl-review")?.scrollIntoView({ block: "start" });
  }
  function tab(key) {
    s.tab = key;
    draw(false);
  }
  async function download(kind) {
    const r = s.report;
    const filename = "论文核查助手-" + (/* @__PURE__ */ new Date()).toISOString().replace(/\D/g, "").slice(0, 14) + "." + kind;
    if (kind === "html") saveFile(await exportHtml(r), filename, "text/html;charset=utf-8");
    if (kind === "csv") saveFile(exportCsv(r), filename, "text/csv;charset=utf-8");
    if (kind === "json") saveFile(exportJson(r), filename, "application/json");
    dismiss();
    toast("已生成报告，请查看浏览器或 DSH 的下载位置。");
  }
  function keepMark(columns = false) {
    const record = columns ? boundResult(s) : markedResult(s);
    if (!record) return;
    keepEvidence(s.report, record);
    draw();
    toast(columns ? "已记录指定列核对结果。再次记录可更新它。" : "已记录本次标点结果。重新标点并记录可更新它。");
  }
  function clearSelection() {
    s.chart = null;
    s.marks = [];
    s.assisted = false;
    s.axis = "up";
    s.reverse = false;
    s.binding = false;
    s.bindTable = s.bindA = s.bindB = "";
  }
  async function action(el) {
    const { act, key, index, page } = el.dataset;
    if (s.working && !["stop", "help", "dismiss", "template"].includes(act)) return;
    switch (act) {
      case "help":
      case "back":
      case "clear":
      case "export":
      case "expand":
      case "paste":
        return dialog(act);
      case "dismiss":
        dismiss();
        return draw();
      case "confirm": {
        const keep = s.modal === "back";
        dismiss();
        return reset(keep);
      }
      case "template":
        saveFile("\uFEFF图号,组别,样本编号,信号\r\n1A,对照组,C1,10.2\r\n1A,对照组,C2,9.8\r\n1A,处理组,T1,6.3\r\n1A,处理组,T2,5.7\r\n", "论文核查助手-分组示例.csv", "text/csv;charset=utf-8");
        return;
      case "addpaste": {
        const value = $("[data-pasted]").value;
        if (!value.trim()) {
          $("[data-pasted]").focus();
          return;
        }
        const f = new File([value], "粘贴材料-" + ordinal++ + "." + $("[data-pastetype]").value);
        dismiss();
        return choose([f]);
      }
      case "files":
        return $("[data-file]").click();
      case "folder":
        return $("[data-folder]").click();
      case "remove":
        s.files.splice(+index, 1);
        return draw();
      case "analyze":
        return begin();
      case "demo":
        return begin(true);
      case "studies":
      case "truth":
        return dialog(act);
      case "study":
        dismiss();
        return begin(key);
      case "study-mode": {
        if (!s.studies || !["on", "off"].includes(key) || s.report === s.studies[key]) return;
        const match = selected()?.data;
        revoke();
        s.report = s.studies[key];
        s.urls = s.report.images.map((x) => URL.createObjectURL(x.preview));
        s.active = s.report.findings.find((x) => x.data?.source === match?.source && x.data?.target === match?.target)?.id || "";
        s.query = s.kind = s.status = "";
        s.tab = "issues";
        s.mode = "side";
        s.mix = 50;
        s.boxes = true;
        draw();
        return;
      }
      case "stop":
        return stopper?.abort();
      case "download":
        return download(key);
      case "tab":
        return tab(key);
      case "scope":
        return tab("coverage");
      case "issue":
        return go(key);
      case "issuepage":
        return go(filteredIssues(s)[Number(page) * 80]?.id);
      case "next":
      case "prev": {
        const items = filteredIssues(s), i = items.findIndex((x) => x.id === s.active);
        return go(items[i + (act === "prev" ? -1 : 1)]?.id);
      }
      case "mode":
        s.mode = key;
        return s.modal ? dialog(s.modal) : draw();
      case "toggleboxes":
        s.boxes = !s.boxes;
        return s.modal ? dialog(s.modal) : draw();
      case "setstatus":
        if (selected()) {
          selected().status = key;
          draw();
        }
        return;
      case "resetfilter":
        s.query = s.kind = s.status = "";
        return draw();
      case "numprev":
        s.numPage--;
        return draw();
      case "numnext":
        s.numPage++;
        return draw();
      case "allrefs":
        s.numKey = key;
        s.refPage = 0;
        return dialog("allrefs");
      case "refprev":
        s.refPage--;
        return dialog("allrefs");
      case "refnext":
        s.refPage++;
        return dialog("allrefs");
      case "seeclaim": {
        const linked = selected()?.data?.claim ?? s.report.claims.findIndex((x) => x.fig === key);
        if (linked < 0) {
          toast("此图号暂未识别出可核对的方向表述。");
          return;
        }
        s.claim = linked;
        clearSelection();
        return tab("claims");
      }
      case "autopoints": {
        const img = selectedImage(s, s.report.claims[s.claim]);
        if (!img?.bars) return;
        s.marks = img.bars.points.map((p) => [...p]);
        if (key === "second") s.marks.reverse();
        s.assisted = true;
        s.axis = img.bars.axis;
        return draw();
      }
      case "undo":
        s.marks = [];
        s.assisted = false;
        return draw();
      case "bind":
        s.binding = !s.binding;
        return draw();
      case "keepcolumns":
        return keepMark(true);
      case "keepmark":
        return keepMark();
    }
  }
  root.addEventListener("click", (event) => {
    const el = event.target.closest("[data-act]");
    if (el) {
      event.preventDefault();
      action(el).catch((e) => {
        dismiss();
        toast(errorText(e));
      });
      return;
    }
    const chart = event.target.closest("[data-mark] svg");
    if (chart) {
      const rect = chart.getBoundingClientRect();
      const coord = new DOMPoint(event.clientX, event.clientY).matrixTransform(chart.getScreenCTM().inverse());
      const { width: width2, height: height2 } = chart.viewBox.baseVal;
      if (!rect.width || coord.x < 0 || coord.y < 0 || coord.x > width2 || coord.y > height2) return;
      if (s.marks.length >= 2) s.marks = [];
      s.assisted = false;
      s.marks.push([coord.x / width2, coord.y / height2]);
      draw();
    }
  });
  root.addEventListener("toggle", (e) => {
    if (e.target.matches(".pl-opts")) s.settings = e.target.open;
  }, true);
  root.addEventListener("change", (e) => {
    const el = e.target;
    if (el.matches("[data-file],[data-folder]")) {
      choose(Array.from(el.files || []), el.hasAttribute("data-folder"));
      return;
    }
    if (el.matches("[data-alpha]")) {
      s.options.alpha = Number(el.value);
      return;
    }
    if (el.dataset.opt) {
      const k = el.dataset.opt;
      if (Object.hasOwn(s.options, k)) s.options[k] = el.checked;
      else {
        s[k] = el.checked;
        s.numPage = 0;
        draw();
      }
      return;
    }
    if (el.dataset.select) {
      const k = el.dataset.select;
      s[k] = ["claim", "chart"].includes(k) ? Number(el.value) : el.value;
      if (k === "claim") clearSelection();
      if (k === "chart") {
        s.marks = [];
        s.assisted = false;
        s.axis = "up";
        s.reverse = false;
      }
      if (k === "bindTable") s.bindA = s.bindB = "";
      if (k === "status" || k === "kind") {
        s.active = "";
        s.mode = "side";
      }
      draw();
    }
  });
  function filter(el) {
    const key = el.dataset.filter;
    if (!key) return;
    s[key] = el.value;
    s.numPage = 0;
    const pos = el.selectionStart;
    draw();
    const input = $('[data-filter="' + key + '"]');
    if (input) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(pos, pos);
    }
  }
  root.addEventListener("compositionend", (e) => {
    if (e.target.dataset.filter) filter(e.target);
  });
  root.addEventListener("input", (e) => {
    const el = e.target;
    if (el.hasAttribute("data-note") && selected()) selected().note = el.value;
    if (el.hasAttribute("data-mix")) {
      s.mix = Number(el.value);
      const canvas = el.closest(".pl-img").querySelector("canvas");
      canvas?.refresh?.();
    }
    if (el.dataset.filter && !e.isComposing) filter(el);
  });
  for (const event of ["dragenter", "dragover", "dragleave", "drop"]) root.addEventListener(event, (e) => {
    if (!e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    e.stopPropagation();
    const drop = $("[data-drop]");
    if (!drop || s.modal) return;
    drop.classList.toggle("hover", event === "dragenter" || event === "dragover");
    if (event === "drop") choose(Array.from(e.dataTransfer.files));
  });
  root.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea,select,dialog")) e.stopPropagation();
  });
  draw(false);
  return {
    holder,
    dispose() {
      disposed = true;
      stopper?.abort();
      clearTimeout(timer);
      revoke();
      s = startState();
      root.replaceChildren();
      holder.remove();
    }
  };
}

// src/client.js
var name = "paperlens-ui";
var inject = ["slots", "layout"];
var id = "paperlens";
function PanelIcon({ size = 18 }) {
  return (0, import_react.createElement)(
    "svg",
    { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
    (0, import_react.createElement)("path", { d: "M8 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9l5 5v2M13 3v6h6M7 8h2" }),
    (0, import_react.createElement)("circle", { cx: 14, cy: 15, r: 5.1 }),
    (0, import_react.createElement)("path", { d: "m18 19 3 3m-9-7 1.5 1.5L16 14" })
  );
}
function apply(ctx) {
  let app;
  function MainPanel() {
    const ref = (0, import_react.useRef)(null);
    (0, import_react.useLayoutEffect)(() => {
      if (!app) app = createPaperLens(__paperlensLoad);
      ref.current.replaceChildren(app.holder);
      return () => {
        app?.holder.remove();
      };
    }, []);
    return (0, import_react.createElement)("div", { ref, "data-paperlens": "panel", style: { height: "100%", width: "100%", minWidth: 0, minHeight: 0, overflow: "hidden" } });
  }
  ctx.effect(() => () => {
    app?.dispose();
    app = null;
  });
  ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: id }, MainPanel));
  ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
    name: "sidebar.panellist",
    id,
    order: 20,
    label: () => "论文核查助手"
  }, PanelIcon));
}

return module.exports;}});
