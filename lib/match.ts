import type { Level, RoleGroup } from "./types";

export const GROUP_LABELS: Record<RoleGroup, string> = {
  "ds-ml": "Data Science & ML",
  "quant-risk": "Model Validation & Quant",
  "data-eng": "Data Eng & Analytics",
  analyst: "Analyst & Research",
  swe: "Software Engineering",
};

/** Title patterns per role group. A job is kept if its title matches any group. */
const GROUP_PATTERNS: Record<RoleGroup, RegExp[]> = {
  "ds-ml": [
    /data scien/i,
    /scientifique des donn/i,
    /machine learning/i,
    /\bml\b/i,
    /mlops/i,
    /\bai\b/i,
    /artificial intelligence/i,
    /intelligence artificielle/i,
    /applied scien/i,
    /research scien/i,
    /\bnlp\b/i,
    /natural language/i,
    /deep learning/i,
    /gen(erative)?\s?ai/i,
    /\bllm/i,
    /computer vision/i,
  ],
  "quant-risk": [
    /model valid/i,
    /validat(eur|or|ion).{0,20}mod[eè]l/i,
    /model risk/i,
    /\bquant/i,
    /quantitative/i,
    /financial engineer/i,
    /\bmodel(l)?er\b/i,
    /model(l)?ing/i,
    /actuar/i,
  ],
  "data-eng": [
    /data engineer/i,
    /analytics engineer/i,
    /\banalytics\b/i,
    /data analyst/i,
    /business intelligence/i,
    /\bbi (developer|analyst|engineer)/i,
    /data platform/i,
    /data (solutions )?architect/i,
    /\bdata\b.*\bdeveloper/i,
    /decision scien/i,
  ],
  // Analyst and research roles that use data: research, business, risk, pricing, insights and similar.
  analyst: [
    /research (analyst|associate)|\bresearcher\b|analyste de recherche/i,
    /\b(business|risk|pricing|insights?|reporting|product|strategy|credit|fraud|portfolio|investment|market) analyst\b/i,
    /analyste (d'affaires|d’affaires|de donn[ée]es|des risques|de risque|en (risque|donn[ée]es|intelligence|tarification))/i,
    /\banalyst,? (data|analytics|research|insights|risk|strategy)\b/i,
    /\beconomist\b|[ée]conomiste/i,
  ],
  swe: [
    /software (engineer|developer)/i,
    /\b(full[- ]?stack|back[- ]?end|front[- ]?end)\b/i,
    /\bplatform engineer/i,
    /\bdeveloper\b/i,
    /d[ée]veloppeu(r|se)/i,
    /cloud engineer/i,
    /site reliability|\bsre\b/i,
  ],
};

/** Titles that are never a fit (already graduated; not people management roles). */
const EXCLUDE = [
  /\bintern(ship)?\b/i,
  /\bco-?op\b/i,
  /stagiaire|stage\b/i,
  /\bsummer (student|analyst)\b/i,
  /\bvice[- ]president\b|\bvp\b|\bsvp\b|\bmd\b|managing director/i,
  /\bdirector\b|\bdirect(eur|rice)\b/i,
  /\bhead of\b/i,
  /\bchief\b/i,
];

const SENIOR = /\b(senior|sr\.?|lead|principal|staff|manager|gestionnaire|expert|architect|associate director|avp)\b/i;
const ENTRY = /\b(junior|jr\.?|entry[- ]level|new grads?|graduates?|associate|early career)\b|\b(I|1)\s*$/i;

export function classify(title: string): { groups: RoleGroup[]; level: Level } | null {
  if (EXCLUDE.some((re) => re.test(title))) return null;
  const groups = (Object.keys(GROUP_PATTERNS) as RoleGroup[]).filter((g) =>
    GROUP_PATTERNS[g].some((re) => re.test(title)),
  );
  if (groups.length === 0) return null;
  const level: Level = SENIOR.test(title) ? "senior" : ENTRY.test(title) ? "entry" : "mid";
  return { groups, level };
}

const CANADA = [
  /canada/i,
  /\b(ON|ONT|QC|QUE|BC|AB|MB|SK|NS|NB|NL|PE)\b/,
  /ontario|qu[ée]bec|british columbia|alberta|manitoba|saskatchewan|nova scotia|new brunswick/i,
  /toronto|montr[ée]al|waterloo|ottawa|vancouver|calgary|edmonton|mississauga|halifax|winnipeg|kitchener|markham|oakville|guelph|vaughan|london, on/i,
  /\bCAN\b/,
];

/** Keep Canadian and unknown locations; drop postings clearly outside Canada. */
export function isCanada(location: string): boolean {
  if (!location.trim()) return true;
  // Workday collapses multi-city postings to "2 Locations"; keep them rather than guess.
  if (/^\s*\d+\s+locations?\s*$/i.test(location)) return true;
  return CANADA.some((re) => re.test(location));
}

/** Search terms used by fetchers whose platforms support keyword search. */
export const SEARCH_TERMS = [
  "data scientist",
  "machine learning",
  "data",
  "model",
  "quantitative",
  "analytics",
  "AI",
  "software engineer",
  "developer",
  "analyst",
  "research",
];
