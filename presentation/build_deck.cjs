// Builds presentation/Telangana-Crime-Early-Warning.pptx in the website's "Civic Atlas" style.
// Run from the repo root: node presentation/build_deck.cjs
// Needs pptxgenjs + sharp (set NODE_PATH to a folder where they are installed) and
// frontend/node_modules (react, react-dom, lucide-react) for icons.
// Every number on the slides comes from docs/PITCH.md, docs/evaluation.md or data/app.db.
const path = require("path");
const fs = require("fs");
const ROOT = path.resolve(__dirname, "..");
const FE = path.join(ROOT, "frontend", "node_modules");
const React = require(path.join(FE, "react"));
const ReactDOMServer = require(path.join(FE, "react-dom", "server"));
const L = require(path.join(FE, "lucide-react"));
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");

const A = (f) => path.join(__dirname, "assets", f);
const OUT = path.join(__dirname, "Telangana-Crime-Early-Warning.pptx");

const THEME = {
  name: "Civic Atlas",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "0F1B2D", lt1: "FFFFFF", dk2: "323C4F", lt2: "F4F5F2",
    accent1: "1D4ED8", accent2: "15924A", accent3: "D07A06", accent4: "D42F2F",
    accent5: "5F6A7C", accent6: "EEF3FE", hlink: "1D4ED8", folHlink: "1A3FA8",
  },
};
// Hex copies for hex-only options (shadows, table borders).
const HEX = { ink: "0F1B2D", muted: "5F6A7C", line: "DCE1E5", paper: "F4F5F2", cobalt: "1D4ED8", tint: "EEF3FE", ink2: "1F2939" };

async function icon(Comp, color, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(
    React.createElement(Comp, { size, color: "#" + color, strokeWidth: 1.75 })
  );
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + png.toString("base64");
}
async function svgFile(file, size = 512) {
  const png = await sharp(fs.readFileSync(file)).resize(size, size).png().toBuffer();
  return "image/png;base64," + png.toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
  pres.title = "Telangana Crime Early-Warning";
  pres.subject = "Problem statement 1702: spatio-temporal pattern detection and early warning";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;
  const W = 13.333;

  const shadow = () => ({ type: "outer", color: HEX.ink, opacity: 0.12, blur: 8, offset: 2, angle: 90 });

  // ---------- layouts ----------
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: HEX.paper },
    objects: [
      { text: { text: "Telangana Crime Early-Warning  ·  Problem 1702", options: { x: 0.6, y: 7.02, w: 7, h: 0.3, fontSize: 10, color: C.accent5, margin: 0 } } },
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.38, w: 12.1, h: 0.85, fontFace: THEME.headFontFace, fontSize: 34, bold: true, color: C.text1, valign: "middle", align: "left", margin: 0 }, text: "" } },
    ],
    slideNumber: { x: 12.33, y: 7.02, w: 0.4, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
  });
  pres.defineSlideMaster({ title: "COVER", background: { color: HEX.paper } });
  pres.defineSlideMaster({
    title: "CONTENT_DARK",
    background: { color: HEX.ink },
    objects: [
      { text: { text: "Telangana Crime Early-Warning  ·  Problem 1702", options: { x: 0.6, y: 7.02, w: 7, h: 0.3, fontSize: 10, color: "9BB6F7", margin: 0 } } },
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.38, w: 12.1, h: 0.85, fontFace: THEME.headFontFace, fontSize: 34, bold: true, color: C.background1, valign: "middle", align: "left", margin: 0 }, text: "" } },
    ],
    slideNumber: { x: 12.33, y: 7.02, w: 0.4, h: 0.3, fontSize: 10, color: "9BB6F7", align: "right" },
  });

  const card = (s, x, y, w, h, name, fill = C.background1) =>
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: HEX.line, width: 0.75 }, shadow: shadow(), objectName: name });
  const iconBadge = async (s, Comp, x, y, d, name, bg = C.accent6, fg = HEX.cobalt) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: bg }, line: { color: bg }, objectName: name + " badge" });
    const pad = d * 0.24;
    s.addImage({ data: await icon(Comp, fg), x: x + pad, y: y + pad, w: d - 2 * pad, h: d - 2 * pad, objectName: name + " icon", altText: name });
  };
  const tx = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, valign: "top", color: C.text1, fontSize: 14, ...o });

  // ---------- 1. Cover ----------
  pres.addSection({ title: "Introduction" });
  {
    const s = pres.addSlide({ masterName: "COVER", sectionTitle: "Introduction" });
    s.addImage({ path: A("civic-atlas-hero.png"), x: 6.55, y: 0, w: W - 6.55, h: 7.5, sizing: { type: "cover", w: W - 6.55, h: 7.5 }, objectName: "Hero: paper contour map of Telangana", altText: "Layered paper contour map with a cobalt river, the website's hero art" });
    s.addImage({ data: await svgFile(path.join(ROOT, "frontend", "public", "favicon.svg")), x: 0.75, y: 0.75, w: 0.62, h: 0.62, objectName: "Logo", altText: "Telangana Crime Early-Warning logo" });
    tx(s, [{ text: "Telangana", options: { bold: true, breakLine: true } }, { text: "Crime Early-Warning", options: { color: C.accent5 } }], { x: 1.5, y: 0.74, w: 4, h: 0.66, fontSize: 14, valign: "middle" });
    tx(s, "DATANYX  ·  PROBLEM STATEMENT 1702  ·  URBANTECH", { x: 0.75, y: 1.95, w: 5.6, h: 0.3, fontSize: 12, bold: true, color: C.accent1, charSpacing: 1 });
    tx(s, "Crime news, checked and mapped", { x: 0.75, y: 2.3, w: 5.6, h: 2.45, fontFace: THEME.headFontFace, fontSize: 42, bold: true, valign: "top" });
    tx(s, "A spatio-temporal early-warning system that turns Telangana crime news into a live, evidence-checked safety map.", { x: 0.75, y: 4.85, w: 5.4, h: 0.95, fontSize: 17, color: C.text2 });
    const chips = [["Live safety map", L.Map], ["Evidence-checked", L.BadgeCheck], ["Early-warning alerts", L.Radar]];
    let cx = 0.75;
    for (const [label, Comp] of chips) {
      const w = 0.62 + label.length * 0.072;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: cx, y: 5.95, w, h: 0.42, rectRadius: 0.21, fill: { color: C.background1 }, line: { color: HEX.line, width: 0.75 }, objectName: "Chip " + label });
      s.addImage({ data: await icon(Comp, HEX.cobalt), x: cx + 0.13, y: 6.05, w: 0.22, h: 0.22, objectName: "Chip icon " + label, altText: label });
      tx(s, label, { x: cx + 0.42, y: 5.95, w: w - 0.42, h: 0.42, fontSize: 12, valign: "middle", bold: true });
      cx += w + 0.1;
    }
    tx(s, [{ text: "Live: ", options: { color: C.accent5 } }, { text: "datanyx-crime-prediction.onrender.com", options: { color: C.accent1, bold: true, hyperlink: { url: "https://datanyx-crime-prediction.onrender.com" } } }], { x: 0.75, y: 6.75, w: 5.6, h: 0.35, fontSize: 13 });
    s.addNotes("Problem 1702 (MJCET / IEEE SMC, UrbanTech). One line: we turn Telangana crime news into a live, evidence-checked safety map that is compared with official NCRB figures and watched for unusual spikes.");
  }

  // ---------- 2. Problem ----------
  pres.addSection({ title: "Problem" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Problem" });
    s.addText("Some crimes don't rise gradually. They surge", { placeholder: "title" });
    const stats = [
      ["25 → 451", "Organised crime cases, Telangana", "2023-24 → 2025-26"],
      ["+46.10%", "Narcotics cases, Telangana", "2,026 → 2,960"],
      ["+90.98%", "Narcotics cases, Cyberabad", "three-year review"],
      ["+142.31%", "Narcotics cases, Warangal", "three-year review"],
    ];
    stats.forEach(([, label], i) => {
      const x = 0.6 + (i % 2) * 3.2, y = 1.55 + Math.floor(i / 2) * 2.2;
      card(s, x, y, 2.95, 1.95, "Stat card " + label);
    });
    for (let i = 0; i < stats.length; i++) {
      const [big, label, sub] = stats[i];
      const x = 0.6 + (i % 2) * 3.2, y = 1.55 + Math.floor(i / 2) * 2.2;
      s.addImage({ data: await icon(L.TrendingUp, "D42F2F"), x: x + 0.3, y: y + 0.3, w: 0.34, h: 0.34, objectName: "Trend icon " + label, altText: "Rising" });
      tx(s, big, { x: x + 0.3, y: y + 0.7, w: 2.5, h: 0.6, fontFace: THEME.headFontFace, fontSize: 30, bold: true, color: C.accent4, valign: "middle" });
      tx(s, label, { x: x + 0.3, y: y + 1.3, w: 2.5, h: 0.3, fontSize: 13, bold: true });
      tx(s, sub, { x: x + 0.3, y: y + 1.58, w: 2.5, h: 0.25, fontSize: 11, color: C.accent5 });
    }
    tx(s, "Cited from the Telangana Police half-yearly crime review (28 Aug 2026), as quoted in the problem statement. Not our computation.", { x: 0.6, y: 6.08, w: 6.15, h: 0.5, fontSize: 11, italic: true, color: C.accent5 });

    tx(s, "Why the city learns too late", { x: 7.35, y: 1.55, w: 5.3, h: 0.4, fontSize: 20, bold: true, fontFace: THEME.headFontFace });
    const pains = [
      [L.Clock, "Official data lags", "NCRB's 2023 crime report came out in Sep 2025"],
      [L.Newspaper, "News is fast but noisy", "1,172 of 4,895 extracted reports were not Telangana crimes"],
      [L.Copy, "One event, many stories", "Duplicates inflate counts and spread rumours"],
      [L.MapPinOff, "No ground-level view", "Official figures stop at police-unit level, once a year"],
    ];
    for (let i = 0; i < pains.length; i++) {
      const [Comp, head, body] = pains[i];
      const y = 2.2 + i * 1.08;
      await iconBadge(s, Comp, 7.35, y, 0.62, head);
      tx(s, head, { x: 8.17, y: y - 0.02, w: 4.5, h: 0.34, fontSize: 15, bold: true });
      tx(s, body, { x: 8.17, y: y + 0.32, w: 4.5, h: 0.5, fontSize: 13, color: C.text2 });
    }
    s.addNotes("Figures on the left are from the Telangana Police half-yearly crime review reported on 28 Aug 2026 (NewsMeter, Telangana Today, Siasat, The News Trust) and quoted in problem statement 1702; stored with source links in data/reference/official_reference.csv. 1,172 of 4,895 = records with is_crime = false in data/app.db. NCRB Crime in India 2023 was released on 30 Sep 2025.");
  }

  // ---------- 3. Existing technologies ----------
  pres.addSection({ title: "Landscape" });
  const headCell = (t) => ({ text: t, options: { bold: true, color: "FFFFFF", fill: { color: HEX.ink }, fontSize: 13, valign: "middle" } });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Landscape" });
    s.addText("Existing technologies and where they fall short", { placeholder: "title" });
    const rows = [
      ["Predictive policing", "PredPol / Geolitica", "Needs internal police records; opaque; feedback loops", "Public news with a verbatim quote and reasons behind every score"],
      ["Official crime statistics", "NCRB Crime in India, CCTNS", "Yearly and released late; police-unit level only", "Daily news layer, compared against NCRB over time"],
      ["Crime-mapping portals", "CrimeMapping.com, SpotCrime", "Depend on agency data feeds; no Telangana coverage", "Telangana-first map built from open news"],
      ["Citizen-report apps", "Citizen", "Unverified posts can spread as fact", "Unverified hidden by default; multi-outlet confirmation"],
      ["News event databases", "GDELT", "Not crime-specific; coarse location; no incident dedupe", "Crime schema, locality gazetteer, duplicate merging"],
    ];
    const body = rows.map((r) => [
      { text: r[0], options: { bold: true, fontSize: 13 } },
      { text: r[1], options: { fontSize: 13, color: HEX.muted } },
      { text: r[2], options: { fontSize: 13 } },
      { text: r[3], options: { fontSize: 13, bold: true, color: HEX.cobalt, fill: { color: HEX.tint } } },
    ]);
    s.addTable([[headCell("Approach"), headCell("Examples"), headCell("Limitation"), headCell("How we differ")], ...body], {
      x: 0.6, y: 1.5, w: 12.1, colW: [2.45, 2.55, 3.45, 3.65], rowH: [0.5, 0.88, 0.88, 0.88, 0.88, 0.88],
      fontFace: THEME.bodyFontFace, color: HEX.ink, fill: { color: "FFFFFF" }, border: { type: "solid", pt: 0.75, color: HEX.line }, valign: "middle", margin: [0.06, 0.14, 0.06, 0.14], objectName: "Existing technologies table",
    });
    s.addNotes("Predictive policing limits: Ensign et al. (FAT* 2018) show runaway feedback loops. NCRB lag: Crime in India 2023 was released 30 Sep 2025. CrimeMapping.com and SpotCrime publish incidents from agency feeds; Citizen is crowd-reported; GDELT is a global news event database (Leetaru and Schrodt, 2013).");
  }

  // ---------- 4. Literature review ----------
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Landscape" });
    s.addText("Literature review", { placeholder: "title" });
    const lit = [
      ["Mohler et al. (2015)", "JASA 110(512)", "ETAS point-process forecasts; field RCTs in Los Angeles and Kent", "Predicted 1.4–2.2× more crime than analysts; patrols cut crime 7.4%", "Police records only → open news, evidence shown"],
      ["Gerber (2014)", "Decision Support Systems 61", "Twitter topics added to kernel density estimation", "Better prediction for 19 of 25 crime types", "Noisy social posts → verified news, quotes checked"],
      ["Arulanandam et al. (2014)", "AWC 2014, CRPIT 155", "CRF extraction of crime locations from newspapers (NZ, AU, India)", "News text yields usable crime locations", "Theft only, no map → 12 crime types, dedupe, map"],
      ["Hassan et al. (2017)", "ACM KDD 2017", "ClaimBuster: supervised check-worthy claim detection", "Automates spotting claims to fact-check", "Debates, not crime → reliability for crime reports"],
      ["Ensign et al. (2018)", "FAT* 2018, PMLR 81", "Urn model of predictive-policing feedback", "Runaway feedback loops over-police areas", "Bias loops → evidence, reasons, decision support"],
      ["Kounadi et al. (2020)", "Crime Science 9:7", "Systematic review of 32 spatial crime-forecasting studies", "Study reporting often unclear and inconsistent", "Unclear reporting → every score vs a fixed baseline"],
    ];
    const body = lit.map((r) => [
      { text: r[0], options: { bold: true } },
      { text: r[1], options: { color: HEX.muted, italic: true } },
      { text: r[2] }, { text: r[3] },
      { text: r[4], options: { bold: true, color: HEX.cobalt, fill: { color: HEX.tint } } },
    ]);
    const hc = (t) => ({ text: t, options: { bold: true, color: "FFFFFF", fill: { color: HEX.ink }, fontSize: 12, valign: "middle" } });
    s.addTable([[hc("Study"), hc("Venue"), hc("Method"), hc("Key finding"), hc("Gap → our response")], ...body], {
      x: 0.6, y: 1.45, w: 12.1, colW: [1.95, 1.75, 2.95, 2.75, 2.7], rowH: [0.42, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8],
      fontFace: THEME.bodyFontFace, fontSize: 12, color: HEX.ink, fill: { color: "FFFFFF" }, border: { type: "solid", pt: 0.75, color: HEX.line }, valign: "middle", margin: [0.05, 0.1, 0.05, 0.1], objectName: "Literature review table",
    });
    s.addNotes([
      "References:",
      "1. Mohler, G. O., Short, M. B., Malinowski, S., Johnson, M., Tita, G. E., Bertozzi, A. L., & Brantingham, P. J. (2015). Randomized controlled field trials of predictive policing. Journal of the American Statistical Association, 110(512), 1399–1411. doi:10.1080/01621459.2015.1077710",
      "2. Gerber, M. S. (2014). Predicting crime using Twitter and kernel density estimation. Decision Support Systems, 61, 115–125.",
      "3. Arulanandam, R., Savarimuthu, B. T. R., & Purvis, M. A. (2014). Extracting crime information from online newspaper articles. Proc. Australasian Web Conference (AWC 2014), CRPIT 155, 31–38.",
      "4. Hassan, N., Arslan, F., Li, C., & Tremayne, M. (2017). Toward automated fact-checking: Detecting check-worthy factual claims by ClaimBuster. Proc. KDD 2017, 1803–1812. doi:10.1145/3097983.3098131",
      "5. Ensign, D., Friedler, S. A., Neville, S., Scheidegger, C., & Venkatasubramanian, S. (2018). Runaway feedback loops in predictive policing. Proc. FAT* 2018, PMLR 81, 160–171.",
      "6. Kounadi, O., Ristea, A., Araujo, A., & Leitner, M. (2020). A systematic review on spatial crime forecasting. Crime Science, 9, 7. doi:10.1186/s40163-020-00116-7",
    ].join("\n"));
  }

  // ---------- 5. Solution + audience ----------
  pres.addSection({ title: "Solution" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Solution" });
    s.addText("Proposed solution and who it serves", { placeholder: "title" });
    // screenshot card (crop ratio 1776x1050)
    card(s, 0.6, 1.5, 6.75, 4.22, "Screenshot frame");
    s.addImage({ path: A("crop_map.png"), x: 0.68, y: 1.58, w: 6.59, h: 3.896, objectName: "Live Map screenshot", altText: "Live Map page: filters, reliability counts and incidents on the Telangana map" });
    tx(s, [{ text: "Live Map  ", options: { bold: true } }, { text: "3,209 incidents placed · unverified reports hidden by default", options: { color: C.accent5 } }], { x: 0.6, y: 5.9, w: 6.75, h: 0.3, fontSize: 12 });

    tx(s, "Proposed solution", { x: 7.75, y: 1.45, w: 5, h: 0.4, fontSize: 19, bold: true, fontFace: THEME.headFontFace });
    const sol = [
      "Collect Telangana crime news continuously",
      "Extract what · where · when with a verbatim quote",
      "Merge duplicate stories and score reliability",
      "Map, compare with NCRB, alert on spikes",
    ];
    for (let i = 0; i < sol.length; i++) {
      const y = 1.98 + i * 0.47;
      s.addImage({ data: await icon(L.CircleCheck, "15924A"), x: 7.75, y: y + 0.03, w: 0.28, h: 0.28, objectName: "Check " + i, altText: "Check" });
      tx(s, sol[i], { x: 8.15, y, w: 4.6, h: 0.36, fontSize: 14, valign: "middle" });
    }
    tx(s, "Target audience", { x: 7.75, y: 3.98, w: 5, h: 0.4, fontSize: 19, bold: true, fontFace: THEME.headFontFace });
    const aud = [
      [L.ShieldCheck, "Police leadership & district units", "Surge alerts, unit trends, evidence"],
      [L.Building2, "Municipal bodies & community groups", "Watch zones for their districts"],
      [L.Users, "Residents & local businesses", "Verified-only safety map"],
    ];
    for (let i = 0; i < aud.length; i++) {
      const [Comp, head, body] = aud[i];
      const y = 4.5 + i * 0.78;
      card(s, 7.75, y, 4.95, 0.66, "Audience " + head);
      await iconBadge(s, Comp, 7.87, y + 0.1, 0.46, head);
      tx(s, head, { x: 8.45, y: y + 0.08, w: 4.15, h: 0.28, fontSize: 13, bold: true });
      tx(s, body, { x: 8.45, y: y + 0.35, w: 4.15, h: 0.26, fontSize: 12, color: C.accent5 });
    }
    s.addNotes("Screenshot is the running app (Live Map). 3,209 = crime incidents with coordinates in data/app.db. Audience list is from problem statement 1702.");
  }

  // ---------- 6. Workflow ----------
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Solution" });
    s.addText("Workflow: from headline to early warning", { placeholder: "title" });
    const st = [
      ["collect", "Collect", "RSS, Google News, GDELT; full text fetched", "4,974", "articles"],
      ["verify", "Extract & verify", "LLM to a strict schema; quotes checked by code", "4,895", "validated"],
      ["merge", "Merge & score", "Dedupe across outlets; confirmed / likely / unverified", "746", "confirmed"],
      ["place", "Place", "Offline gazetteer: locality → unit → district", "3,209", "on the map"],
      ["alert", "Compare & alert", "NCRB comparison; surge and news-spike alerts", "261", "alerts"],
    ];
    const cw = 2.22, gap = 0.25, y0 = 1.5, ch = 3.75;
    for (let i = 0; i < st.length; i++) {
      const [img, name, desc, num, unit] = st[i];
      const x = 0.6 + i * (cw + gap);
      card(s, x, y0, cw, ch, "Stage " + name);
      s.addImage({ path: A(`stages_${img}.png`), x: x + (cw - 1.25) / 2, y: y0 + 0.18, w: 1.25, h: 1.25, objectName: "Stage art " + name, altText: name });
      tx(s, `0${i + 1}`, { x: x + 0.2, y: y0 + 1.55, w: 0.5, h: 0.28, fontSize: 12, bold: true, color: C.accent1 });
      tx(s, name, { x: x + 0.2, y: y0 + 1.82, w: cw - 0.35, h: 0.32, fontSize: 15, bold: true });
      tx(s, desc, { x: x + 0.2, y: y0 + 2.16, w: cw - 0.35, h: 0.75, fontSize: 12, color: C.text2 });
      tx(s, [{ text: num, options: { fontSize: 22, bold: true, color: C.accent1, fontFace: THEME.headFontFace } }, { text: "  " + unit, options: { fontSize: 12, color: C.accent5 } }], { x: x + 0.2, y: y0 + 3.05, w: cw - 0.3, h: 0.45, valign: "middle" });
      if (i < st.length - 1) s.addImage({ data: await icon(L.ChevronRight, HEX.cobalt), x: x + cw + 0.015, y: y0 + 0.6, w: 0.22, h: 0.22, objectName: "Arrow " + i, altText: "then" });
    }
    // measured accuracy band
    card(s, 0.6, 5.45, 12.1, 1.3, "Measured accuracy band", C.accent6);
    await iconBadge(s, L.FlaskConical, 0.85, 5.75, 0.68, "Measured", C.background1);
    tx(s, [{ text: "Measured on 50 unseen 2026 articles", options: { bold: true, breakLine: true } }, { text: "Reference labels from a blind two-pass model panel (κ = 1.00), not human", options: { color: C.accent5, fontSize: 11 } }], { x: 1.7, y: 5.68, w: 3.9, h: 0.85, fontSize: 14, valign: "middle" });
    const m = [["0.96", "F1, crime vs noise", "keyword baseline 0.82"], ["0.81", "accuracy, incident type", "keyword baseline 0.70"], ["0.92", "F1, our live classifier", "keyword baseline 0.82"]];
    m.forEach(([v, l, b], i) => {
      const x = 5.75 + i * 2.3;
      tx(s, [{ text: v, options: { fontSize: 24, bold: true, color: C.accent1, fontFace: THEME.headFontFace, breakLine: true } }, { text: l, options: { fontSize: 11, bold: true, breakLine: true } }, { text: b, options: { fontSize: 10, color: C.accent5 } }], { x, y: 5.58, w: 2.2, h: 1.05, valign: "middle" });
    });
    s.addNotes("Counts from data/app.db and data/processed/extraction_input (4,974 unique articles). Accuracy from docs/evaluation.md: LLM extractor F1 0.96 vs keyword filter 0.82 (n=50); incident type accuracy 0.81 vs 0.70 (n=36); live TF-IDF + logistic regression classifier F1 0.92 (n=50). Losses we also report: district placement 0.62 vs headline baseline 0.68, exact date 0.09 vs publish date 0.18, and the early-warning models lose to the trailing-mean rule (PR-AUC 0.25 XGBoost vs 0.33).");
  }

  // ---------- 7. Tech stack ----------
  pres.addSection({ title: "Build" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Build" });
    s.addText("Tech stack", { placeholder: "title" });
    const groups = [
      [L.Rss, "Data ingestion", ["Python", "feedparser", "trafilatura", "GDELT API", "APScheduler"]],
      [L.BadgeCheck, "AI extraction & verification", ["LLM extraction agents", "JSON schema", "Verbatim-quote validator", "pytest"]],
      [L.FlaskConical, "Machine learning", ["TF-IDF + logistic regression", "scikit-learn", "XGBoost", "Poisson GLM"]],
      [L.Map, "Geospatial", ["Uber H3 grid", "Offline gazetteer", "Leaflet", "react-leaflet"]],
      [L.Server, "Backend & data", ["FastAPI", "SQLAlchemy", "SQLite", "REST API"]],
      [L.LayoutDashboard, "Frontend & delivery", ["React 19", "Vite", "Tailwind CSS 4", "Recharts", "Render"]],
    ];
    const gw = 3.85, gh = 2.5, gx = 0.275, gy = 0.3;
    for (let i = 0; i < groups.length; i++) {
      const [Comp, head, items] = groups[i];
      const x = 0.6 + (i % 3) * (gw + gx), y = 1.5 + Math.floor(i / 3) * (gh + gy);
      card(s, x, y, gw, gh, "Stack " + head);
      await iconBadge(s, Comp, x + 0.28, y + 0.28, 0.62, head);
      tx(s, head, { x: x + 1.05, y: y + 0.28, w: gw - 1.25, h: 0.62, fontSize: 16, bold: true, valign: "middle" });
      // chips, wrapped manually
      let cx = x + 0.28, cy = y + 1.15;
      for (const it of items) {
        const w = 0.3 + it.length * 0.072;
        if (cx + w > x + gw - 0.2) { cx = x + 0.28; cy += 0.48; }
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: cx, y: cy, w, h: 0.36, rectRadius: 0.18, fill: { color: C.background2 }, line: { color: HEX.line, width: 0.5 }, objectName: "Chip " + it });
        tx(s, it, { x: cx, y: cy, w, h: 0.36, fontSize: 12, align: "center", valign: "middle" });
        cx += w + 0.1;
      }
    }
    s.addNotes("All listed tools are in the repository: backend/ingestion (feedparser, GDELT), scripts/fetch_full_text.py (trafilatura), scripts/validate_extraction.py, ml/ (scikit-learn, XGBoost, PoissonRegressor), backend (FastAPI, SQLAlchemy, SQLite), frontend (React 19, Vite, Tailwind 4, Recharts, react-leaflet). Hosted on Render.");
  }

  // ---------- 8. Business scope ----------
  pres.addSection({ title: "Business" });
  {
    const s = pres.addSlide({ masterName: "CONTENT_DARK", sectionTitle: "Business" });
    s.addText("Business scope", { placeholder: "title" });
    const seg = [
      [L.ShieldCheck, "Police & government", "B2G", "Command dashboard per commissionerate; annual licence"],
      [L.Building2, "Municipal & smart city", "B2G", "District insight for patrol, lighting and planning"],
      [L.Briefcase, "Businesses", "B2B", "Area-risk API for insurers, real estate, logistics, retail"],
      [L.Users, "Residents, media & NGOs", "B2C", "Free verified alerts; open data for newsrooms"],
    ];
    for (let i = 0; i < seg.length; i++) {
      const [Comp, head, tag, body] = seg[i];
      const x = 0.6 + (i % 2) * 3.95, y = 1.5 + Math.floor(i / 2) * 2.35;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 3.7, h: 2.1, rectRadius: 0.12, fill: { color: HEX.ink2 }, line: { color: "323C4F", width: 0.75 }, objectName: "Segment " + head });
      await iconBadge(s, Comp, x + 0.28, y + 0.28, 0.6, head, "1A3FA8", "FFFFFF");
      tx(s, tag, { x: x + 2.75, y: y + 0.32, w: 0.7, h: 0.3, fontSize: 11, bold: true, color: "9BB6F7", align: "right" });
      tx(s, head, { x: x + 0.28, y: y + 1.0, w: 3.2, h: 0.35, fontSize: 16, bold: true, color: C.background1 });
      tx(s, body, { x: x + 0.28, y: y + 1.38, w: 3.2, h: 0.6, fontSize: 13, color: "C3CAD3" });
    }
    // scale path
    tx(s, "Scale path", { x: 8.75, y: 1.5, w: 3.9, h: 0.4, fontSize: 19, bold: true, color: C.background1, fontFace: THEME.headFontFace });
    const steps = [
      ["Today", "Telangana: 10 districts, 36 police units"],
      ["Next", "Every Indian state: NCRB publishes for all"],
      ["Then", "Telugu, Urdu and Hindi news sources"],
    ];
    for (let i = 0; i < steps.length; i++) {
      const y = 2.1 + i * 1.02;
      s.addShape(pres.shapes.OVAL, { x: 8.75, y: y + 0.05, w: 0.36, h: 0.36, fill: { color: i === 0 ? "3E6AE6" : HEX.ink2 }, line: { color: "3E6AE6", width: 1.25 }, objectName: "Step dot " + i });
      if (i < steps.length - 1) s.addShape(pres.shapes.LINE, { x: 8.93, y: y + 0.45, w: 0, h: 0.62, line: { color: "3E6AE6", width: 1.25 }, objectName: "Step line " + i });
      tx(s, steps[i][0], { x: 9.3, y, w: 3.4, h: 0.3, fontSize: 14, bold: true, color: "9BB6F7" });
      tx(s, steps[i][1], { x: 9.3, y: y + 0.3, w: 3.4, h: 0.55, fontSize: 13, color: C.background1 });
    }
    tx(s, "Revenue", { x: 8.75, y: 5.3, w: 3.9, h: 0.3, fontSize: 14, bold: true, color: "9BB6F7" });
    const rev = ["SaaS licences", "API usage", "Free public tier"];
    let rx = 8.75;
    for (const r of rev) {
      const w = 0.3 + r.length * 0.07;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: rx, y: 5.68, w, h: 0.38, rectRadius: 0.19, fill: { color: HEX.ink2 }, line: { color: "3E6AE6", width: 0.75 }, objectName: "Revenue " + r });
      tx(s, r, { x: rx, y: 5.68, w, h: 0.38, fontSize: 12, align: "center", valign: "middle", color: C.background1 });
      rx += w + 0.12;
    }
    tx(s, [{ text: "Try it live: ", options: { color: "9BB6F7" } }, { text: "datanyx-crime-prediction.onrender.com", options: { bold: true, color: C.background1, hyperlink: { url: "https://datanyx-crime-prediction.onrender.com" } } }], { x: 0.6, y: 6.35, w: 7.5, h: 0.35, fontSize: 13 });
    s.addNotes("Business scope is a forward-looking plan, not current revenue. Today's coverage: 10 parent districts and 36 police units in the NCRB data used by the app. Telugu, Urdu and Hindi sources are on the roadmap (docs/PITCH.md section 11).");
  }

  await pres.writeFile({ fileName: OUT });
  const { applyTheme } = require(process.env.PPTX_SKILL_DIR + "/scripts/apply_theme.js");
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
