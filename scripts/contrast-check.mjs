// WCAG AA contrast gate for the theme tokens in src/app/globals.css.
// Zero dependencies: oklch → OKLab → LMS → linear sRGB → WCAG relative luminance.
// Run directly (`npm run contrast`) or import checkContrast() from the vitest wrapper.
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const CSS_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "app", "globals.css");

// Text pairs: 4.5:1 (WCAG AA normal text).
const TEXT_PAIRS = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["foreground", "muted"],
  ["popover-foreground", "popover"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["card-foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary-foreground", "primary"],
  ["primary", "background"],
  ["primary", "card"],
  ["destructive", "background"],
  ["destructive", "card"],
  ["want", "background"],
  ["want", "card"],
  ["been", "background"],
  ["been", "card"],
  ["pass", "background"],
  ["pass", "card"],
  ["saved", "background"],
  ["saved", "card"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-primary-foreground", "sidebar-primary"],
  ["sidebar-accent-foreground", "sidebar-accent"],
  ["primary", "sidebar"],
];

// UI-component / large-text pairs: 3:1 (WCAG AA non-text & large text).
const UI_PAIRS = [
  ["ring", "background"],
  ["input", "background"],
  ["input", "card"],
  ["sidebar-ring", "sidebar"],
];

// Advisory only — decorative separators and chart hues never carry text.
const ADVISORY_PAIRS = [
  ["border", "background"],
  ["sidebar-border", "sidebar"],
];

function oklchToLinearSrgb(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function luminance([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(rgbA, rgbB) {
  const la = luminance(rgbA);
  const lb = luminance(rgbB);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

function parseBlock(css, selector) {
  const match = new RegExp(`(?:^|\\n)\\s*${selector.replace(".", "\\.")}\\s*\\{`).exec(css);
  if (!match) throw new Error(`Selector ${selector} not found in globals.css`);
  const open = css.indexOf("{", match.index);
  let depth = 1;
  let i = open + 1;
  while (depth > 0 && i < css.length) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") depth -= 1;
    i += 1;
  }
  const body = css.slice(open + 1, i - 1);
  const tokens = {};
  const re = /--([\w-]+):\s*oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)%?)?\)/g;
  for (const m of body.matchAll(re)) {
    tokens[m[1]] = {
      L: Number(m[2]),
      C: Number(m[3]),
      h: Number(m[4]),
      alpha: m[5] === undefined ? 1 : Number(m[5]) / (m[0].includes("%") ? 100 : 1),
    };
  }
  return tokens;
}

function resolveRgb(tokens, name, background) {
  const t = tokens[name];
  if (!t) throw new Error(`Token --${name} missing`);
  const rgb = oklchToLinearSrgb(t.L, t.C, t.h);
  if (t.alpha >= 1) return rgb;
  // Composite translucent tokens over the mode's background so ratios stay honest.
  const bg = oklchToLinearSrgb(background.L, background.C, background.h);
  return rgb.map((c, idx) => t.alpha * c + (1 - t.alpha) * bg[idx]);
}

export function checkContrast(cssText = readFileSync(CSS_PATH, "utf8")) {
  const results = [];
  const failures = [];
  const warnings = [];
  for (const [mode, selector] of [
    ["light", ":root"],
    ["dark", ".dark"],
  ]) {
    const tokens = parseBlock(cssText, selector);
    const bg = tokens.background;
    if (!bg) throw new Error(`--background missing in ${selector}`);
    const check = (fg, surface, min, advisory = false) => {
      const ratio = contrastRatio(resolveRgb(tokens, fg, bg), resolveRgb(tokens, surface, bg));
      const entry = { mode, fg, surface, ratio: Math.round(ratio * 100) / 100, min };
      results.push(entry);
      if (ratio < min) {
        if (advisory) warnings.push(entry);
        else failures.push(entry);
      }
    };
    for (const [fg, surface] of TEXT_PAIRS) check(fg, surface, 4.5);
    for (const [fg, surface] of UI_PAIRS) check(fg, surface, 3.0);
    for (const [fg, surface] of ADVISORY_PAIRS) check(fg, surface, 1.2, true);
  }
  return { results, failures, warnings };
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const { results, failures, warnings } = checkContrast();
  for (const r of results) {
    const ok = r.ratio >= r.min;
    console.log(
      `${ok ? "PASS" : "FAIL"}  ${r.mode.padEnd(5)} ${`${r.fg} / ${r.surface}`.padEnd(48)} ${r.ratio
        .toFixed(2)
        .padStart(6)}  (min ${r.min})`,
    );
  }
  for (const w of warnings) {
    console.warn(`WARN  ${w.mode} ${w.fg}/${w.surface} ${w.ratio.toFixed(2)} below advisory ${w.min}`);
  }
  if (failures.length > 0) {
    console.error(`\n${failures.length} contrast pair(s) fail WCAG AA.`);
    process.exit(1);
  }
  console.log(`\nAll ${results.length} pairs pass WCAG AA in both modes.`);
}
