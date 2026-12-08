import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.log('GEMINI_API_KEY not configured — skipping Cloud AI autofix.');
  process.exit(0);
}

const runCmd = (cmd) => {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    return `${err.stdout || ''}\n${err.stderr || ''}`;
  }
};

const lintOut = runCmd('npx oxlint');
const tscOut = runCmd('npx tsc -b');

const prompt = `You are a senior TypeScript/React/Node engineer maintaining TravelLedger ERP.
Review the linter and TypeScript output below and propose up to 3 small, strictly safe bug fixes or cleanups (e.g., removing unused imports/variables, fixing impure render calls, or tightening null checks).
ONLY modify files under "src/" or "server/". Never modify ".github/" or "package.json".
Return STRICT JSON only (no markdown fences) matching:
{
  "summary": "short description of fixes",
  "edits": [
    { "file": "src/...", "target": "exact existing snippet", "replacement": "exact replacement snippet" }
  ]
}
If nothing safe needs changing, return {"summary":"No changes needed","edits":[]}.

LINT OUTPUT:
${lintOut.slice(0, 6000)}

TSC OUTPUT:
${tscOut.slice(0, 3000)}
`;

const resp = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    }),
  }
);

if (!resp.ok) {
  console.error('Gemini API error:', resp.status, await resp.text());
  process.exit(1);
}

const data = await resp.json();
const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{"summary":"No output","edits":[]}';
const plan = JSON.parse(rawText);

let applied = 0;
for (const edit of plan.edits || []) {
  if (!edit?.file || !edit?.target || edit.replacement === undefined) continue;
  const rel = edit.file.replace(/\\/g, '/');
  if (!rel.startsWith('src/') && !rel.startsWith('server/')) continue;
  const abs = path.resolve(process.cwd(), rel);
  if (!fs.existsSync(abs)) continue;
  const content = fs.readFileSync(abs, 'utf8');
  if (!content.includes(edit.target)) {
    console.warn(`Target snippet not found in ${rel}, skipping.`);
    continue;
  }
  fs.writeFileSync(abs, content.replace(edit.target, edit.replacement), 'utf8');
  applied++;
  console.log(`Applied AI fix to ${rel}`);
}

console.log(`AI_AUTOFIX_DONE: ${applied} edit(s) applied. Summary: ${plan.summary}`);
