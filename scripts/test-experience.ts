/**
 * Checks the experience parser against real phrasings from postings.
 * Run with: npx tsx scripts/test-experience.ts
 */
import { htmlToText, parseExperience } from "../lib/experience";

const cases: [string, number | null][] = [
  // Plain wording
  ["3+ years of professional full-stack software engineering experience", 3],
  ["You bring 4+ years of experience in data science", 4],
  ["2-4 years of relevant experience", 3],
  ["2 to 5 years of experience in analytics", 3.5],
  ["Minimum of 3 years' experience", 3],
  ["Experience: 1-3 years", 2],
  ["Five or more years of experience", 5],
  ["Au moins 2 à 4 ans d'expérience", 3],
  // Requirement wording without the word "experience"
  ["Five or more years in site reliability, platform, or software engineering", 5],
  ["7+ years in reliability, platform, or infrastructure engineering", 7],
  ["3 years working with large datasets", 3],
  // HTML and entities (Workday writes + as &#43;; RBC double-encodes)
  ["<li>3&#43; years of professional experience</li>", 3],
  ["<li>2&#x2B; years of experience</li>", 2],
  ["<li>2 &ndash; 4 years of relevant experience</li>", 3],
  ["<li>Minimum of 3&nbsp;years&#39; experience</li>", 3],
  ["&lt;p&gt;&lt;b&gt;Must-have&lt;/b&gt;&lt;/p&gt;&lt;ul&gt;&lt;li&gt;7+ years in reliability engineering&lt;/li&gt;", 7],
  // Glued list items (KPMG's feed drops the spaces between bullets)
  ["Post-secondary degree required3-5 years of experience in audit", 4],
  // Not requirements
  ["Someone years ago said often", null],
  ["Version 12.5 years later", null],
  ["Founded 150 years ago, we are proud", null],
  ["Over the next 3 years in this role you will grow the team", null],
  ["We have served clients for 5 years", null],
  ["Contract length: 12 months", null],
  ["Applicants must be 18 years of age or older", null],
];

let failed = 0;
for (const [input, want] of cases) {
  const got = parseExperience(htmlToText(input))?.years ?? null;
  const ok = got === want;
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"}  want ${want}  got ${got}  ${input.slice(0, 70)}`);
}
console.log(failed ? `\n${failed} failed` : `\nall ${cases.length} passed`);
process.exit(failed ? 1 : 0);
