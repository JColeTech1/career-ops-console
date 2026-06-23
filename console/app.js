/* ============================================================
   Career-Ops Console
   Vanilla-JS port of the "Career-Ops Console.dc.html" design.
   All data, scoring logic and screen layouts mirror the original
   DCLogic component; the Claude Design templating runtime is
   replaced with a small render loop + event delegation.
   ============================================================ */

const state = {
  screen: 'pipeline',
  jobId: 'openstore',
  trackerView: 'dashboard',
  storyCat: 'technical_leadership',
  targetId: 'openstore',
  genTab: 'resume',
  genAts: 'workday',
  tmpl: 'referral',
  sheetTab: 'apps',
};

function setState(patch) { Object.assign(state, patch); render(); }
const go = (screen) => setState({ screen });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* Demo/real data indirection: read window.CAREER_DATA (from data.js / data.local.js),
   falling back to the inline default so the UI renders even with no data file present. */
const _DATA = (typeof window !== 'undefined' && window.CAREER_DATA) || {};
const dataset = (key, fallback) => (_DATA[key] !== undefined ? _DATA[key] : fallback);

/* ── design tokens used as color literals ── */
const okC = 'var(--ok)', warnC = 'var(--warn)', urgC = 'var(--urgent)',
      accC = 'var(--accent-hover)', mutC = 'var(--text-muted)';

/* ============================================================
   Scoring helpers
   ============================================================ */
function tone(score) {
  if (score >= 85) return { c: 'var(--ok)', bg: 'var(--ok-bg)', bd: 'var(--ok-border)' };
  if (score >= 75) return { c: 'var(--accent-hover)', bg: 'var(--accent-glow)', bd: 'rgba(0,120,212,0.35)' };
  if (score >= 65) return { c: 'var(--warn)', bg: 'var(--warn-bg)', bd: 'rgba(240,165,0,0.35)' };
  return { c: 'var(--urgent)', bg: 'var(--urgent-bg)', bd: 'var(--urgent-border)' };
}
const letterFor = (s) => s >= 90 ? 'A' : s >= 85 ? 'A-' : s >= 80 ? 'B+' : s >= 75 ? 'B' : s >= 70 ? 'B-' : s >= 65 ? 'C+' : s >= 60 ? 'C' : 'C-';
const matchOf = (j) => { const s = j.sub; return Math.round(.35 * s.skill + .25 * s.req + .25 * s.semantic + .15 * s.evidence); };

let _jobs = null;
function jobs() {
  if (_jobs) return _jobs;
  const J = dataset('jobs', [
    { id: 'openstore', company: 'OpenStore', title: 'Senior AI Engineer', loc: 'Miami, FL · Brickell', ats: 'Greenhouse', stage: 'scored', verdict: 'apply', ghost: 9, salary: '$165–195k', posted: '3d ago', account: 'primary', sub: { skill: 78, req: 80, semantic: 86, tool: 65, evidence: 90 } },
    { id: 'pipe', company: 'Pipe', title: 'Staff Software Engineer', loc: 'Miami, FL · Wynwood', ats: 'Ashby', stage: 'scored', verdict: 'apply', ghost: 11, salary: '$190–220k', posted: '5d ago', account: 'primary', sub: { skill: 82, req: 80, semantic: 88, tool: 78, evidence: 88 } },
    { id: 'citrix', company: 'Cloud Software Group', title: 'Platform Engineer', loc: 'Fort Lauderdale, FL', ats: 'Workday', stage: 'scanned', verdict: 'stretch', ghost: 18, salary: '$140–170k', posted: '1d ago', account: 'secondary', sub: { skill: 68, req: 70, semantic: 76, tool: 66, evidence: 74 } },
    { id: 'papa', company: 'Papa', title: 'Senior Full-Stack Engineer', loc: 'Miami, FL', ats: 'Greenhouse', stage: 'scanned', verdict: 'skip', ghost: 41, salary: 'undisclosed', posted: '19d ago', account: 'secondary', sub: { skill: 62, req: 60, semantic: 72, tool: 58, evidence: 70 } },
    { id: 'chewy', company: 'Chewy', title: 'Senior ML Engineer', loc: 'Plantation, FL', ats: 'Lever', stage: 'tailored', verdict: 'stretch', ghost: 14, salary: '$170–200k', posted: '8d ago', account: 'primary', sub: { skill: 76, req: 74, semantic: 86, tool: 70, evidence: 82 } },
    { id: 'kaseya', company: 'Kaseya', title: 'Backend Engineer II', loc: 'Miami, FL · Downtown', ats: 'Greenhouse', stage: 'applied', verdict: 'apply', ghost: 7, salary: '$130–155k', posted: '12d ago', account: 'secondary', sub: { skill: 90, req: 88, semantic: 88, tool: 80, evidence: 86 } },
    { id: 'ukg', company: 'UKG', title: 'DevOps Engineer', loc: 'Weston, FL', ats: 'Workday', stage: 'applied', verdict: 'apply', ghost: 6, salary: '$150–180k', posted: '15d ago', account: 'primary', sub: { skill: 92, req: 90, semantic: 88, tool: 84, evidence: 90 } },
  ]);
  J.forEach(j => { j.match = matchOf(j); });
  _jobs = J; return J;
}

function content(id) {
  const C = {
    openstore: {
      matched: [
        { sim: '0.88', bullet: 'Built a retrieval-augmented assistant over 40k internal docs with FAISS + cross-encoder rerank.' },
        { sim: '0.84', bullet: 'Shipped LLM extraction pipeline using Pydantic schemas + retry-on-validation in production.' },
        { sim: '0.79', bullet: 'Cut inference cost 38% by batching embeddings and caching prompt prefixes on AWS.' },
        { sim: '0.71', bullet: 'Led a 4-engineer team migrating a monolith to event-driven services on AWS.' },
      ],
      gaps: [
        { need: 'Vector DB (Qdrant)', have: 'FAISS + Chroma in two prod systems', mitigation: 'reframe as transferable vector-search experience; note Qdrant eval in side project.' },
        { need: 'TypeScript front-end', have: 'React + JS, light TS', mitigation: 'pull the Next.js project bullet; flag TS as ramp-up, not a blocker.' },
      ],
    },
  };
  return C[id] || {
    matched: [
      { sim: '0.85', bullet: 'Designed and shipped distributed services handling 12k req/s on AWS.' },
      { sim: '0.80', bullet: 'Reduced p95 latency 42% via caching and query optimization.' },
      { sim: '0.74', bullet: 'Owned CI/CD and IaC (Terraform) for a 6-service platform.' },
      { sim: '0.69', bullet: 'Mentored 3 engineers; ran the on-call rotation and incident reviews.' },
    ],
    gaps: [
      { need: 'A required tool not in master DB', have: 'an adjacent tool used in prod', mitigation: 'substitute adjacent experience and surface the closest transferable bullet.' },
      { need: 'Domain keyword density', have: 'partial coverage', mitigation: 'rewrite skills section to add the JD’s exact entity strings.' },
    ],
  };
}

function buildScore(j) {
  const s = j.sub, t = tone(j.match);
  const sig = [
    { key: 'skill', label: 'Required-skill coverage', weight: '35%', w: 35, score: s.skill, note: 'Exact skills/titles/tools found verbatim in the master DB.' },
    { key: 'req', label: 'Requirement evidence', weight: '25%', w: 25, score: s.req, note: 'Responsibilities & qualifications with a matching evidence bullet.' },
    { key: 'semantic', label: 'Semantic responsibility match', weight: '25%', w: 25, score: s.semantic, note: 'Bi-encoder retrieve + cross-encoder rerank, bullets vs JD chunks.' },
    { key: 'evidence', label: 'Evidence strength', weight: '15%', w: 15, score: s.evidence, note: 'Quantified impact, seniority fit & recency in the top bullets.' },
  ];
  const comp = sig.map(x => { const pts = Math.round(x.w * x.score / 100); const tt = tone(x.score);
    return { label: x.label, weight: x.weight, score: x.score, pts, color: tt.c, scoreW: x.score + '%', contribW: Math.round(pts / j.match * 100) + '%', note: x.note }; });
  const mkBlock = (block, name, score, note) => { const bt = tone(score); return { block, name, grade: letterFor(score), color: bt.c, bg: bt.bg, note }; };
  const blocks = [
    mkBlock('A', 'Role summary', s.semantic, 'Core responsibilities synthesized; clear daily scope.'),
    mkBlock('B', 'CV match & gap', s.skill, content(j.id).gaps.length + ' skill gaps, each with a mitigation.'),
    mkBlock('C', 'Level strategy', Math.min(94, s.evidence + 2), j.title.match(/Staff|Principal/) ? 'Stretch on seniority — lead a referral.' : 'Seniority aligns with target band.'),
    mkBlock('D', 'Compensation', j.salary === 'undisclosed' ? 55 : 84, j.salary === 'undisclosed' ? 'No band posted — flag for research.' : 'Posted band fits target (' + j.salary + ').'),
    mkBlock('E', 'Personalization', s.req, 'Bullets to pull, re-order & rewrite are queued.'),
    mkBlock('F', 'Interview prep', s.evidence, 'STAR stories mapped to likely questions.'),
  ];
  const cc = content(j.id);
  const matched = cc.matched.map(m => { const v = parseFloat(m.sim); const mt = tone(v * 100); return { sim: m.sim, simW: Math.round(v * 100) + '%', color: mt.c, bullet: m.bullet }; });
  const verdictMap = {
    apply: { label: 'apply', color: 'var(--ok)', bg: 'var(--ok-bg)', border: 'var(--ok-border)', text: 'Strong fit. Worth a tailored resume + a referral attempt before submitting.' },
    stretch: { label: 'stretch', color: 'var(--warn)', bg: 'var(--warn-bg)', border: 'rgba(240,165,0,0.35)', text: 'Borderline. Apply only with a referral or a rewritten skills section.' },
    skip: { label: 'skip', color: 'var(--urgent)', bg: 'var(--urgent-bg)', border: 'var(--urgent-border)', text: 'Below threshold / high ghost risk. Pipeline skips it to reserve API spend for higher-yield roles.' },
  };
  const vd = verdictMap[j.verdict];
  const est = j.verdict === 'skip' ? '$0.00' : (j.verdict === 'stretch' ? '$0.31' : '$0.46');
  return {
    score: j.match, letter: letterFor(j.match), color: t.c, comp,
    verdictLabel: vd.label, verdictColor: vd.color, verdictBg: vd.bg, verdictBorder: vd.border, verdictText: vd.text,
    ghost: j.ghost, ghostColor: tone(100 - j.ghost).c, estCost: est, tool: s.tool, blocks,
    matched, gaps: cc.gaps, traceCount: 5,
    trace: [
      'scanned JD → extracted 14 requirements, 9 tools, 1 seniority signal',
      'embedded JD chunks + 142 master bullets (all-MiniLM-L6-v2)',
      'retrieved top-20 bullets → cross-encoder rerank → kept 8',
      'graded coverage / evidence / semantic / strength → ' + j.match,
      'ghost-likelihood scan: ' + (j.ghost > 30 ? 'reposting + vague client → flag' : 'clean posting'),
    ],
  };
}

/* small style helpers */
const tabStyle = (on) => `cursor:pointer;border:1px solid ${on ? 'var(--accent)' : 'var(--border)'};background:${on ? 'var(--accent-glow)' : 'var(--surface-3)'};color:${on ? 'var(--text-primary)' : 'var(--text-secondary)'};font-size:11px;font-weight:600;border-radius:20px;padding:5px 12px;transition:all .15s`;
const act = (a, arg) => `data-act="${a}"${arg !== undefined ? ` data-arg="${arg}"` : ''}`;

/* ============================================================
   Chrome: header crumb + left nav
   ============================================================ */
function renderChrome() {
  const sc = state.screen;
  document.getElementById('crumb').textContent = ({
    pipeline: 'Job pipeline', job: 'Job pipeline  ›  score sheet', career: 'Career database',
    rubric: 'Bullet rubric', outreach: 'Outreach workspace', generate: 'Generate',
    tracker: 'Tracker', settings: 'Settings & inboxes',
  })[sc] || '';

  const navItems = [
    { id: 'pipeline', label: 'Pipeline', glyph: '☷', count: '7' },
    { id: 'career', label: 'Career DB', glyph: '▦', count: '' },
    { id: 'rubric', label: 'Bullet rubric', glyph: '✓', count: '' },
    { id: 'outreach', label: 'Outreach', glyph: '✉', count: '3' },
    { id: 'generate', label: 'Generate', glyph: '⎙', count: '' },
    { id: 'tracker', label: 'Tracker', glyph: '▤', count: '' },
  ];
  const activeNav = sc === 'job' ? 'pipeline' : sc;
  const navBtn = (on) => `display:flex;align-items:center;gap:9px;width:100%;border:none;cursor:pointer;border-radius:8px;padding:8px 10px;font-size:12.5px;font-weight:600;margin-bottom:2px;background:${on ? 'var(--surface-4)' : 'none'};color:${on ? 'var(--text-primary)' : 'var(--text-secondary)'};box-shadow:${on ? 'inset 2px 0 0 var(--accent)' : 'none'}`;

  document.getElementById('nav').innerHTML = navItems.map(n => {
    const on = activeNav === n.id;
    const countStyle = `font-size:10px;font-weight:600;font-family:var(--mono);color:var(--text-secondary);background:${on ? 'var(--surface-3)' : 'var(--surface)'};border-radius:20px;padding:1px 7px;min-width:18px;text-align:center`;
    return `<button class="co-navbtn" ${act('nav', n.id)} style="${navBtn(on)}">
      <span style="width:18px;text-align:center;font-size:13px;opacity:.92">${n.glyph}</span>
      <span style="flex:1;text-align:left">${n.label}</span>
      ${n.count ? `<span style="${countStyle}">${n.count}</span>` : ''}
    </button>`;
  }).join('');

  const sOn = sc === 'settings';
  document.getElementById('navSettings').setAttribute('style', navBtn(sOn));
  document.getElementById('navSettings').dataset.act = 'nav';
  document.getElementById('navSettings').dataset.arg = 'settings';
  document.getElementById('navSettings').innerHTML =
    `<span style="width:18px;text-align:center;font-size:13px;opacity:.92">⚙</span><span style="flex:1;text-align:left">Settings &amp; inboxes</span>`;
}

/* ============================================================
   Reusable bits
   ============================================================ */
const eyebrow = (t) => `<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-muted);font-weight:600">${t}</div>`;
const cardLabel = (t, mb) => `<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-muted);font-weight:600;margin-bottom:${mb || 0}px">${t}</div>`;

/* ============================================================
   Screen: PIPELINE
   ============================================================ */
function renderPipeline() {
  const J = jobs();
  const stats = [
    { value: '7', label: 'in pipeline', color: 'var(--text-primary)' },
    { value: '4', label: 'apply-grade', color: 'var(--ok)' },
    { value: '2', label: 'applied', color: 'var(--accent-hover)' },
    { value: '1', label: 'ghost-flagged', color: 'var(--urgent)' },
  ];
  const stages = [['scanned', 'Scanned', 'var(--text-muted)'], ['scored', 'Scored', 'var(--warn)'], ['tailored', 'Tailored', 'var(--accent)'], ['applied', 'Applied', 'var(--ok)']];

  const statHtml = stats.map(s => `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:9px 15px;min-width:92px">
    <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em;color:${s.color};line-height:1.1">${s.value}</div>
    <div style="font-size:11px;color:var(--text-secondary);margin-top:1px">${s.label}</div></div>`).join('');

  const board = stages.map(([key, label, dot]) => {
    const cards = J.filter(j => j.stage === key).map(j => {
      const t = tone(j.match);
      const vmap = { apply: ['apply', 'var(--ok)', 'var(--ok-bg)'], stretch: ['stretch', 'var(--warn)', 'var(--warn-bg)'], skip: ['skip', 'var(--urgent)', 'var(--urgent-bg)'] }[j.verdict];
      const loc = j.loc.split(' · ')[0].replace(', FL', '');
      const accountDot = j.account === 'primary' ? '●' : '○';
      const accountTitle = j.account === 'primary' ? 'apply from primary inbox' : 'apply from secondary inbox';
      return `<button class="co-jobcard" ${act('openJob', j.id)} style="text-align:left;cursor:pointer;background:var(--surface-3);border:1px solid var(--border);border-radius:10px;padding:11px 11px 10px;display:block;width:100%">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div style="font-size:13px;font-weight:600;color:var(--text-primary);line-height:1.3">${esc(j.title)}</div>
          <span style="font-size:13px;font-weight:700;letter-spacing:-0.02em;color:${t.c};font-family:var(--mono);flex-shrink:0">${j.match}</span>
        </div>
        <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px">${esc(j.company)} · ${esc(loc)}</div>
        <div style="display:flex;align-items:center;gap:6px;margin-top:9px;flex-wrap:wrap">
          <span style="font-size:9.5px;font-weight:600;font-family:var(--mono);color:var(--text-secondary);background:var(--surface-4);border-radius:20px;padding:2px 7px">${j.ats.toLowerCase()}</span>
          <span style="font-size:10px;font-weight:600;border-radius:20px;padding:2px 8px;color:${vmap[1]};background:${vmap[2]}">${vmap[0]}</span>
          ${j.ghost > 30 ? `<span style="font-size:9.5px;font-weight:600;color:var(--urgent);font-family:var(--mono)">⚠ ghost ${j.ghost}%</span>` : ''}
          <span style="margin-left:auto;font-size:13px" title="${accountTitle}">${accountDot}</span>
        </div>
      </button>`;
    }).join('');
    return `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:11px;min-height:120px">
      <div style="display:flex;align-items:center;gap:8px;padding:2px 4px 11px">
        <span style="width:7px;height:7px;border-radius:50%;background:${dot}"></span>
        <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.07em;color:var(--text-secondary);font-weight:600">${label}</span>
        <span style="margin-left:auto;font-size:11px;color:var(--text-muted);font-family:var(--mono)">${cards ? J.filter(j => j.stage === key).length : 0}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:9px">${cards}</div>
    </div>`;
  }).join('');

  return `<div class="co-fade" style="padding:22px 26px">
    <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:18px">
      <div>${eyebrow('South Florida · tech roles')}<h1 style="font-size:20px;font-weight:700;letter-spacing:-0.01em;margin:5px 0 0">Job pipeline</h1></div>
      <div style="display:flex;gap:10px">${statHtml}</div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;align-items:start">${board}</div>
  </div>`;
}

/* ============================================================
   Screen: JOB DETAIL / SCORE SHEET
   ============================================================ */
function renderJob() {
  const j = jobs().find(x => x.id === state.jobId) || jobs()[0];
  const J = { title: j.title, company: j.company, loc: j.loc, salary: j.salary, ats: j.ats, posted: j.posted, accountShort: j.account === 'primary' ? 'primary inbox' : 'secondary inbox' };
  const S = buildScore(j);

  const compBar = S.comp.map(c => `<div style="width:${c.contribW};background:${c.color}"></div>`).join('');
  const compBreak = S.comp.map(c => `<div>
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
      <span style="font-size:12.5px;font-weight:600;color:var(--text-primary)">${c.label}</span>
      <span style="font-size:9.5px;font-weight:600;font-family:var(--mono);color:var(--text-secondary);background:var(--surface-4);border-radius:20px;padding:2px 7px">weight ${c.weight}</span>
      <span style="margin-left:auto;font-size:13px;font-weight:700;font-family:var(--mono);color:${c.color}">${c.score}%</span>
      <span style="font-size:10.5px;color:var(--text-muted);font-family:var(--mono);width:62px;text-align:right">+${c.pts} pts</span>
    </div>
    <div style="height:7px;border-radius:5px;background:var(--surface-4);overflow:hidden"><div style="height:100%;width:${c.scoreW};background:${c.color};border-radius:5px"></div></div>
    <div style="font-size:11px;color:var(--text-muted);margin-top:5px;line-height:1.45">${c.note}</div></div>`).join('');

  const blocks = S.blocks.map(b => `<div style="display:flex;gap:11px;padding:11px;border-radius:10px;background:var(--surface-3);border:1px solid var(--border)">
    <span style="width:34px;height:34px;flex-shrink:0;border-radius:8px;display:grid;place-items:center;font-size:15px;font-weight:700;font-family:var(--mono);color:${b.color};background:${b.bg}">${b.grade}</span>
    <div style="min-width:0"><div style="font-size:11.5px;font-weight:600;color:var(--text-primary)"><span style="color:var(--text-muted);font-family:var(--mono)">${b.block}</span> ${b.name}</div>
    <div style="font-size:11px;color:var(--text-secondary);margin-top:3px;line-height:1.45">${b.note}</div></div></div>`).join('');

  const matched = S.matched.map(m => `<div style="display:flex;gap:11px;align-items:center">
    <span style="font-size:11px;font-weight:700;font-family:var(--mono);color:${m.color};width:40px;flex-shrink:0">${m.sim}</span>
    <div style="flex:1;min-width:0">
      <div style="height:5px;border-radius:4px;background:var(--surface-4);overflow:hidden;margin-bottom:5px"><div style="height:100%;width:${m.simW};background:${m.color}"></div></div>
      <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.4">${esc(m.bullet)}</div></div></div>`).join('');

  const gaps = S.gaps.map(g => `<div style="padding:11px;border-radius:10px;background:var(--surface-3);border:1px solid var(--border)">
    <div style="font-size:11.5px;font-weight:600;color:var(--warn)">needs · ${esc(g.need)}</div>
    <div style="font-size:11.5px;color:var(--text-secondary);margin-top:5px;line-height:1.45"><b style="color:var(--text-primary);font-weight:600">have:</b> ${esc(g.have)} → ${esc(g.mitigation)}</div></div>`).join('');

  const trace = S.trace.map(t => `<div style="font-size:10.5px;font-family:var(--mono);color:var(--text-secondary);line-height:1.5">${esc(t)}</div>`).join('');

  return `<div class="co-fade" style="padding:20px 26px 40px;max-width:1180px">
    <button class="co-back" ${act('nav', 'pipeline')} style="background:none;border:none;color:var(--text-secondary);font-size:12px;cursor:pointer;padding:0;margin-bottom:12px">← Pipeline</button>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:20px">
      <div>
        <h1 style="font-size:22px;font-weight:700;letter-spacing:-0.01em;margin:0">${esc(J.title)}</h1>
        <div style="font-size:13px;color:var(--text-secondary);margin-top:5px">${esc(J.company)} · ${esc(J.loc)} · ${esc(J.salary)}</div>
        <div style="display:flex;gap:7px;margin-top:11px;flex-wrap:wrap">
          <span style="font-size:10px;font-weight:600;font-family:var(--mono);color:var(--text-secondary);background:var(--surface-4);border-radius:20px;padding:3px 9px">via ${J.ats}</span>
          <span style="font-size:10px;font-weight:600;color:var(--text-secondary);background:var(--surface-4);border-radius:20px;padding:3px 9px">posted ${J.posted}</span>
          <span style="font-size:10px;font-weight:600;color:var(--text-secondary);background:var(--surface-4);border-radius:20px;padding:3px 9px">apply from ${J.accountShort}</span>
        </div>
      </div>
      <div style="display:flex;gap:9px;flex-shrink:0">
        <button class="ds-btn ds-btn--ghost" ${act('openOutreach', j.id)} style="height:38px">Find referral →</button>
        <button class="ds-btn ds-btn--primary" ${act('openGenerate', j.id)} style="height:38px">Tailor resume →</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:300px minmax(0,1fr);gap:16px;align-items:start">
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:20px;box-shadow:var(--ring-accent)">
        ${cardLabel('Match score')}
        <div style="display:flex;align-items:baseline;gap:10px;margin-top:8px">
          <span style="font-size:64px;font-weight:700;letter-spacing:-0.03em;line-height:1;color:${S.color}">${S.score}</span>
          <span style="font-size:24px;font-weight:700;color:var(--text-secondary)">${S.letter}</span>
        </div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;line-height:1.5">Calibrated internal scale — not a vendor "98% ATS" claim. Composed from four weighted signals.</div>
        <div style="display:flex;height:9px;border-radius:6px;overflow:hidden;margin-top:16px;background:var(--surface-4)">${compBar}</div>
        <div style="font-size:10.5px;color:var(--text-muted);font-family:var(--mono);margin-top:7px">contribution to ${S.score} / 100</div>
        <div style="margin-top:18px;padding:13px;border-radius:10px;background:${S.verdictBg};border:1px solid ${S.verdictBorder}">
          <div style="font-size:11px;font-weight:700;color:${S.verdictColor};text-transform:uppercase;letter-spacing:0.06em">Verdict · ${S.verdictLabel}</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:6px;line-height:1.5">${S.verdictText}</div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:14px;padding-top:13px;border-top:1px solid var(--border)">
          <div><div style="font-size:18px;font-weight:700;color:${S.ghostColor};font-family:var(--mono)">${S.ghost}%</div><div style="font-size:10.5px;color:var(--text-muted)">ghost likelihood</div></div>
          <div style="text-align:right"><div style="font-size:18px;font-weight:700;color:var(--text-primary);font-family:var(--mono)">${S.estCost}</div><div style="font-size:10.5px;color:var(--text-muted)">est. spend to apply</div></div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px">
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
          ${cardLabel('Weighted signal breakdown', 14)}
          <div style="display:flex;flex-direction:column;gap:14px">${compBreak}</div>
        </div>
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
          ${cardLabel('Six-block evaluation · A–F', 13)}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${blocks}</div>
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-top:16px">
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
        ${cardLabel('Matched master bullets · cosine relevance', 13)}
        <div style="display:flex;flex-direction:column;gap:9px">${matched}</div>
        <div style="font-size:10.5px;color:var(--text-muted);margin-top:12px;line-height:1.5;border-top:1px solid var(--border);padding-top:11px">Cosine flags <i>relevance</i>, not quality — "automated" vs "broke the deploy" score alike. Used only to rank which bullets to pull.</div>
      </div>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
        ${cardLabel('Gap mitigation · auto-proposed', 13)}
        <div style="display:flex;flex-direction:column;gap:10px">${gaps}</div>
        <details style="margin-top:13px;border-top:1px solid var(--border);padding-top:11px">
          <summary style="cursor:pointer;font-size:11px;color:var(--text-secondary);font-family:var(--mono)">▸ reasoning trace (${S.traceCount} steps)</summary>
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:10px">${trace}</div>
        </details>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   Screen: CAREER DB
   ============================================================ */
function renderCareer() {
  const careerStats = dataset('careerStats', [{ value: '142', label: 'master bullets' }, { value: '18', label: 'STAR stories' }, { value: '34', label: 'skills' }, { value: '9', label: 'projects' }]);
  const profile = dataset('profile', { name: 'Your Name', title: 'Senior Software / AI Engineer', loc: 'The Hammocks · Miami-Dade, FL', email: 'you@gmail.com', site: 'yoursite.dev' });
  const lc = (l) => l >= 3 ? okC : l >= 2 ? accC : mutC;
  const skillGroups = dataset('skillGroups', [
    { name: 'Languages', skills: [['Python', 3], ['Go', 2], ['TypeScript', 2], ['SQL', 3], ['Java', 2]] },
    { name: 'Cloud & infra', skills: [['AWS', 3], ['Terraform', 3], ['Kubernetes', 2], ['Docker', 3]] },
    { name: 'AI / ML', skills: [['LLMs', 3], ['RAG', 3], ['Pydantic', 3], ['PyTorch', 2], ['spaCy', 2]] },
    { name: 'Data', skills: [['Postgres', 3], ['FAISS', 2], ['Chroma', 2], ['Kafka', 2]] },
  ]);
  const cats = [['technical_leadership', 'technical leadership'], ['architectural_failures', 'architectural failures'], ['agile_transformations', 'agile transformations']];
  const stmap = dataset('storyMap', {
    technical_leadership: [
      { title: 'Led the RAG platform build', strength: 'excellent', s: 'Support team drowning in 40k scattered internal docs.', t: 'Stand up a grounded assistant the org could trust.', a: 'Designed FAISS + cross-encoder retrieve-and-rerank; led 4 engineers; shipped with citations.', r: 'Cut support tickets 32%; became the template for 3 other teams.', bullets: 6 },
      { title: 'Owned on-call & incident reviews', strength: 'strong', s: 'Repeat Sev-2s with no clear ownership.', t: 'Make reliability a first-class practice.', a: 'Built the rotation, blameless postmortems, and SLO dashboards.', r: 'Sev-2s down 45% over two quarters.', bullets: 4 },
    ],
    architectural_failures: [
      { title: 'The cosine false-positive', strength: 'strong', s: 'Matcher ranked "broke the deploy" near "automated the deploy".', t: 'Stop trusting similarity as quality.', a: 'Demoted cosine to a relevance filter; added a rubric grader on top.', r: 'Match precision recovered; learned to separate relevance from value.', bullets: 3 },
      { title: 'Premature microservices split', strength: 'strong', s: 'Split a monolith into 9 services too early.', t: 'Ship faster — it did the opposite.', a: 'Recombined to 4 services around real domain boundaries.', r: 'Deploy time dropped; on-call load halved.', bullets: 3 },
    ],
    agile_transformations: [
      { title: 'Two-week release → two-day', strength: 'excellent', s: 'Manual, fragile fortnightly releases.', t: 'Make shipping boring.', a: 'Built CI/CD + IaC (Terraform), trunk-based flow, feature flags.', r: 'Release cadence 2w → 2d; rollbacks one click.', bullets: 5 },
    ],
  });

  const statHtml = careerStats.map(s => `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:9px 15px;min-width:92px">
    <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em;color:var(--text-primary);line-height:1.1">${s.value}</div>
    <div style="font-size:11px;color:var(--text-secondary);margin-top:1px">${s.label}</div></div>`).join('');

  const skillsHtml = skillGroups.map(g => `<div>
    <div style="font-size:11px;color:var(--text-secondary);font-weight:600;margin-bottom:7px">${g.name}</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px">${g.skills.map(s => `<span style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:500;color:var(--text-primary);background:var(--surface-4);border:1px solid var(--border);border-radius:20px;padding:3px 9px"><span style="width:6px;height:6px;border-radius:50%;background:${lc(s[1])}"></span>${s[0]}</span>`).join('')}</div></div>`).join('');

  const tabs = cats.map(c => `<button ${act('storyCat', c[0])} style="${tabStyle(state.storyCat === c[0])}">${c[1]}</button>`).join('');

  const st = stmap[state.storyCat] || stmap.technical_leadership;
  const stories = st.map(x => {
    const strengthColor = x.strength === 'excellent' ? okC : accC;
    const strengthBg = x.strength === 'excellent' ? 'var(--ok-bg)' : 'var(--accent-glow)';
    return `<div style="border:1px solid var(--border);border-radius:10px;padding:13px 14px;background:var(--surface-3)">
      <div style="display:flex;align-items:center;gap:9px;margin-bottom:9px">
        <div style="font-size:13px;font-weight:600;color:var(--text-primary)">${esc(x.title)}</div>
        <span style="font-size:9.5px;font-weight:600;color:${strengthColor};background:${strengthBg};border-radius:20px;padding:2px 8px">${x.strength}</span>
        <span style="margin-left:auto;font-size:10px;color:var(--text-muted);font-family:var(--mono)">${x.bullets} bullets linked</span>
      </div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:11.5px;line-height:1.5">
        <span style="color:var(--accent-hover);font-family:var(--mono);font-weight:600">S</span><span style="color:var(--text-secondary)">${esc(x.s)}</span>
        <span style="color:var(--accent-hover);font-family:var(--mono);font-weight:600">T</span><span style="color:var(--text-secondary)">${esc(x.t)}</span>
        <span style="color:var(--accent-hover);font-family:var(--mono);font-weight:600">A</span><span style="color:var(--text-secondary)">${esc(x.a)}</span>
        <span style="color:var(--ok);font-family:var(--mono);font-weight:600">R</span><span style="color:var(--text-primary)">${esc(x.r)}</span>
      </div></div>`;
  }).join('');

  return `<div class="co-fade" style="padding:22px 26px 40px;max-width:1180px">
    <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:18px">
      <div>${eyebrow('JSON Resume schema · single source of truth')}<h1 style="font-size:20px;font-weight:700;letter-spacing:-0.01em;margin:5px 0 0">Master career database</h1></div>
      <div style="display:flex;gap:10px">${statHtml}</div>
    </div>
    <div style="display:grid;grid-template-columns:320px minmax(0,1fr);gap:16px;align-items:start">
      <div style="display:flex;flex-direction:column;gap:16px">
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
          ${cardLabel('Profile · basics', 12)}
          <div style="font-size:15px;font-weight:700;color:var(--text-primary)">${profile.name}</div>
          <div style="font-size:12.5px;color:var(--text-secondary);margin-top:3px">${profile.title}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:8px;line-height:1.6;font-family:var(--mono)">${profile.loc}<br>${profile.email}<br>${profile.site}</div>
        </div>
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
          ${cardLabel('Skills · keyword inventory', 13)}
          <div style="display:flex;flex-direction:column;gap:13px">${skillsHtml}</div>
        </div>
      </div>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
          ${cardLabel('Stories database · STAR / CAR')}
          <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${tabs}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:11px">${stories}</div>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   Screen: BULLET RUBRIC
   ============================================================ */
function renderRubric() {
  const criteria = [
    { n: '1', label: 'What was done', desc: 'core action or thing built' },
    { n: '2', label: 'Tools used', desc: 'languages, frameworks, cloud' },
    { n: '3', label: 'Quantifiers', desc: 'scale, volume, users' },
    { n: '4', label: 'Speed / frequency', desc: 'velocity or cadence' },
    { n: '5', label: 'Direct impact', desc: 'measurable result' },
    { n: '6', label: 'Business value', desc: 'systemic or $ outcome' },
  ];
  const dist = [
    { label: 'excellent · 5–6', count: '58', w: '41%', color: okC },
    { label: 'strong · 3–4', count: '61', w: '43%', color: warnC },
    { label: 'weak · 1–2', count: '23', w: '16%', color: urgC },
  ];
  const mk = (text, hits, rating, rewrite, source) => {
    const set = new Set(hits);
    const crit = [1, 2, 3, 4, 5, 6].map(n => ({ n: String(n), label: criteria[n - 1].label, color: set.has(n) ? okC : mutC, bg: set.has(n) ? 'var(--ok-bg)' : 'var(--surface-4)' }));
    const rc = rating === 'weak' ? urgC : rating === 'strong' ? warnC : okC;
    return { text, crit, rating, ratingColor: rc, ratingBg: rating === 'weak' ? 'var(--urgent-bg)' : rating === 'strong' ? 'var(--warn-bg)' : 'var(--ok-bg)', railColor: rc, hasRewrite: !!rewrite, rewrite: rewrite || '', source: source || '' };
  };
  const bullets = [
    mk('Managed cloud infrastructure.', [1], 'weak', 'Architected distributed AWS infrastructure with Terraform, cutting deploy latency 40% across 3 business units.', 'technical_leadership'),
    mk('Built a RAG assistant over 40k docs using FAISS + cross-encoder rerank, cutting support tickets 32% in one quarter.', [1, 2, 3, 4, 5, 6], 'excellent', null, null),
    mk('Reduced p95 latency 42% via caching and query optimization.', [1, 3, 5], 'strong', null, null),
    mk('Responsible for CI/CD pipelines.', [1], 'weak', 'Built trunk-based CI/CD + Terraform IaC for 6 services, taking releases from 2 weeks to 2 days.', 'agile_transformations'),
  ];

  const critHtml = criteria.map(c => `<div style="display:flex;gap:9px;align-items:flex-start">
    <span style="width:20px;height:20px;flex-shrink:0;border-radius:6px;background:var(--surface-4);display:grid;place-items:center;font-size:10px;font-weight:700;font-family:var(--mono);color:var(--accent-hover)">${c.n}</span>
    <div><div style="font-size:12px;font-weight:600;color:var(--text-primary)">${c.label}</div><div style="font-size:11px;color:var(--text-muted);margin-top:1px">${c.desc}</div></div></div>`).join('');

  const distHtml = dist.map(d => `<div>
    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px"><span style="color:${d.color};font-weight:600">${d.label}</span><span style="color:var(--text-secondary);font-family:var(--mono)">${d.count}</span></div>
    <div style="height:6px;border-radius:4px;background:var(--surface-4);overflow:hidden"><div style="height:100%;width:${d.w};background:${d.color}"></div></div></div>`).join('');

  const bulletsHtml = bullets.map(b => `<div style="background:var(--surface-2);border:1px solid var(--border);border-left:3px solid ${b.railColor};border-radius:10px;padding:13px 15px">
    <div style="display:flex;align-items:flex-start;gap:12px">
      <div style="flex:1;min-width:0">
        <div style="font-size:12.5px;color:var(--text-primary);line-height:1.5">${esc(b.text)}</div>
        <div style="display:flex;align-items:center;gap:5px;margin-top:9px">
          <span style="font-size:10px;color:var(--text-muted);margin-right:3px">hits</span>
          ${b.crit.map(cr => `<span title="${cr.label}" style="width:18px;height:18px;border-radius:5px;display:grid;place-items:center;font-size:9px;font-weight:700;font-family:var(--mono);color:${cr.color};background:${cr.bg}">${cr.n}</span>`).join('')}
        </div>
      </div>
      <span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${b.ratingColor};background:${b.ratingBg};border-radius:20px;padding:3px 10px;flex-shrink:0">${b.rating}</span>
    </div>
    ${b.hasRewrite ? `<div style="margin-top:11px;padding:11px 12px;border-radius:8px;background:var(--ok-bg);border:1px solid var(--ok-border)">
      <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:var(--ok);font-weight:700;margin-bottom:5px">rewrite → excellent · pulls ${b.source}</div>
      <div style="font-size:12px;color:var(--text-primary);line-height:1.5">${esc(b.rewrite)}</div></div>` : ''}
  </div>`).join('');

  return `<div class="co-fade" style="padding:22px 26px 40px;max-width:1100px">
    <div style="margin-bottom:18px">${eyebrow('Six-question proof-of-value heuristic')}<h1 style="font-size:20px;font-weight:700;letter-spacing:-0.01em;margin:5px 0 0">Bullet rubric grader</h1></div>
    <div style="display:grid;grid-template-columns:1fr 300px;gap:16px;align-items:start;margin-bottom:16px">
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
        ${cardLabel('The six criteria', 12)}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px 16px">${critHtml}</div>
        <div style="font-size:11px;color:var(--text-secondary);margin-top:13px;border-top:1px solid var(--border);padding-top:11px;line-height:1.5">Must hit <b style="color:var(--text-primary)">#1 (what was done)</b> to pass at all · 1–2 = <span style="color:var(--urgent)">weak</span> · 3–4 = <span style="color:var(--warn)">strong</span> · 5–6 = <span style="color:var(--ok)">excellent</span>.</div>
      </div>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
        ${cardLabel('Master DB distribution', 13)}
        <div style="display:flex;flex-direction:column;gap:11px">${distHtml}</div>
      </div>
    </div>
    ${cardLabel('Graded bullets · master DB sample', 10)}
    <div style="display:flex;flex-direction:column;gap:10px">${bulletsHtml}</div>
  </div>`;
}

/* ============================================================
   Screen: OUTREACH
   ============================================================ */
function renderOutreach() {
  const tdata = {
    openstore: { company: 'OpenStore', role: 'Senior AI Engineer', loc: 'Miami, FL', status: 1,
      people: [
        { initials: 'DR', name: 'Devin Ross', title: 'VP Engineering', kind: 'hiring manager', site: 'devinross.io', linkedin: '/in/devinross', email: 'devin@openstore.com', conf: 'verified' },
        { initials: 'MA', name: 'Maya Alvarez', title: 'Technical Recruiter', kind: 'recruiter', site: '—', linkedin: '/in/mayaalvarez', email: 'maya.alvarez@openstore.com', conf: 'pattern · 92%' },
      ],
      path: [['You', 'you'], ['JK', 'ex-coworker'], ['DR', 'VP Eng']],
      pathNote: 'Jordan Kim worked with you at Acme Cloud and has 2 mutual connections to Devin. Strongest intro path of the 7 targets.',
      from: 'you.primary@gmail.com' },
    pipe: { company: 'Pipe', role: 'Staff Software Engineer', loc: 'Miami, FL', status: 0,
      people: [
        { initials: 'SL', name: 'Sara Lin', title: 'Director, Platform', kind: 'hiring manager', site: '—', linkedin: '/in/saralin', email: 'sara@pipe.com', conf: 'pattern · 88%' },
        { initials: 'TR', name: 'Tom Reyes', title: 'Recruiter', kind: 'recruiter', site: '—', linkedin: '/in/tomreyes', email: 'tom.reyes@pipe.com', conf: 'pattern · 84%' },
      ],
      path: [['You', 'you'], ['—', 'no path yet']],
      pathNote: 'No 2nd-degree path found yet. Agent suggests engaging Sara’s recent post before a cold note.',
      from: 'you.primary@gmail.com' },
    chewy: { company: 'Chewy', role: 'Senior ML Engineer', loc: 'Plantation, FL', status: 2,
      people: [
        { initials: 'PG', name: 'Priya Gupta', title: 'ML Eng Manager', kind: 'hiring manager', site: 'priyagupta.ml', linkedin: '/in/priyagupta', email: 'pgupta@chewy.com', conf: 'verified' },
        { initials: 'NB', name: 'Nina Brooks', title: 'Senior Recruiter', kind: 'recruiter', site: '—', linkedin: '/in/ninabrooks', email: 'nina.brooks@chewy.com', conf: 'pattern · 90%' },
      ],
      path: [['You', 'you'], ['AM', 'grad school'], ['PG', 'manager']],
      pathNote: 'Alex Mora (grad school) reports to Priya’s peer. Warm-ish path; intro sent, awaiting reply.',
      from: 'you.primary@gmail.com' },
    kaseya: { company: 'Kaseya', role: 'Backend Engineer II', loc: 'Miami, FL', status: 3,
      people: [
        { initials: 'CV', name: 'Carlos Vega', title: 'Eng Manager', kind: 'hiring manager', site: '—', linkedin: '/in/carlosvega', email: 'cvega@kaseya.com', conf: 'verified' },
        { initials: 'DM', name: 'Dana Mills', title: 'Recruiter', kind: 'recruiter', site: '—', linkedin: '/in/danamills', email: 'dana.mills@kaseya.com', conf: 'verified' },
      ],
      path: [['You', 'you'], ['RT', 'bootcamp'], ['CV', 'manager']],
      pathNote: 'Dana replied — phone screen offered for Thursday. Move to scheduling.',
      from: 'you.secondary@gmail.com' },
  };
  const order = ['openstore', 'pipe', 'chewy', 'kaseya'];
  const stat = ['researched', 'drafted', 'sent', 'replied'];
  const statC = { researched: accC, drafted: warnC, sent: 'var(--accent-hover)', replied: okC };

  const targets = order.map(id => {
    const d = tdata[id]; const s = stat[d.status]; const on = state.targetId === id;
    const style = `text-align:left;cursor:pointer;width:100%;border:1px solid ${on ? 'var(--accent)' : 'var(--border)'};background:${on ? 'var(--surface-3)' : 'var(--surface-2)'};border-radius:10px;padding:11px 12px;transition:all .15s;box-shadow:${on ? 'var(--ring-accent)' : 'none'}`;
    return `<button ${act('targetSel', id)} style="${style}">
      <div style="display:flex;align-items:center;gap:8px"><span style="font-size:12.5px;font-weight:600;color:var(--text-primary)">${d.company}</span><span style="margin-left:auto;width:8px;height:8px;border-radius:50%;background:${statC[s]}"></span></div>
      <div style="font-size:11px;color:var(--text-secondary);margin-top:3px">${d.role}</div>
      <div style="font-size:10px;color:${statC[s]};margin-top:6px;font-weight:600">${s}</div></button>`;
  }).join('');

  const T = tdata[state.targetId] || tdata.openstore;

  const people = T.people.map(p => {
    const kindColor = p.kind === 'recruiter' ? okC : accC;
    const kindBg = p.kind === 'recruiter' ? 'var(--ok-bg)' : 'var(--accent-glow)';
    const confColor = p.conf.indexOf('verified') >= 0 ? okC : warnC;
    const confBg = p.conf.indexOf('verified') >= 0 ? 'var(--ok-bg)' : 'var(--warn-bg)';
    return `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:15px 16px">
      <div style="display:flex;align-items:center;gap:9px">
        <span style="width:34px;height:34px;border-radius:50%;background:var(--surface-4);display:grid;place-items:center;font-size:13px;font-weight:700;color:var(--text-secondary)">${p.initials}</span>
        <div><div style="font-size:13px;font-weight:600;color:var(--text-primary)">${p.name}</div><div style="font-size:11.5px;color:var(--text-secondary)">${p.title}</div></div>
        <span style="margin-left:auto;font-size:9.5px;font-weight:600;color:${kindColor};background:${kindBg};border-radius:20px;padding:2px 9px">${p.kind}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;margin-top:13px;font-size:11.5px;font-family:var(--mono)">
        <div style="display:flex;gap:8px;align-items:center"><span style="color:var(--text-muted);width:54px">site</span><a href="#" ${act('noop')} style="color:var(--accent-hover);text-decoration:none">${p.site}</a></div>
        <div style="display:flex;gap:8px;align-items:center"><span style="color:var(--text-muted);width:54px">linkedin</span><a href="#" ${act('noop')} style="color:var(--accent-hover);text-decoration:none">${p.linkedin}</a></div>
        <div style="display:flex;gap:8px;align-items:center"><span style="color:var(--text-muted);width:54px">email</span><span style="color:var(--text-primary)">${p.email}</span><span style="font-size:9px;font-weight:600;color:${confColor};background:${confBg};border-radius:20px;padding:1px 7px;font-family:var(--font)">${p.conf}</span></div>
      </div></div>`;
  }).join('');

  const referralPath = T.path.map((n, i) => {
    const arrow = i < T.path.length - 1;
    const bg = i === 0 ? 'var(--accent-glow)' : 'var(--surface-4)';
    const bd = i === 0 ? 'var(--accent)' : 'var(--border)';
    const fg = i === 0 ? 'var(--text-primary)' : 'var(--text-secondary)';
    return `<span style="display:flex;align-items:center;gap:8px">
      <span style="display:flex;flex-direction:column;align-items:center;gap:3px">
        <span style="width:30px;height:30px;border-radius:50%;background:${bg};border:1px solid ${bd};display:grid;place-items:center;font-size:11px;font-weight:700;color:${fg}">${n[0]}</span>
        <span style="font-size:9.5px;color:var(--text-muted)">${n[1]}</span>
      </span>
      ${arrow ? `<span style="color:var(--text-muted);font-size:13px;margin-bottom:14px">→</span>` : ''}
    </span>`;
  }).join('');

  const stages = ['Researched', 'Drafted', 'Sent', 'Replied'];
  const outreachStages = stages.map((label, i) => {
    const done = i < T.status, active = i === T.status;
    const fg = done ? okC : active ? 'var(--accent-hover)' : mutC;
    const bg = done ? 'var(--ok-bg)' : active ? 'var(--accent-glow)' : 'var(--surface-4)';
    const bd = done ? 'var(--ok-border)' : active ? 'var(--accent)' : 'var(--border)';
    const labelColor = (done || active) ? 'var(--text-primary)' : mutC;
    const conn = i < stages.length - 1 ? `width:34px;height:2px;margin:0 8px;background:${i < T.status ? okC : 'var(--border)'}` : 'display:none';
    return `<div style="display:flex;align-items:center"><div style="display:flex;align-items:center;gap:7px">
      <span style="width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-size:10px;font-weight:700;font-family:var(--mono);color:${fg};background:${bg};border:1px solid ${bd}">${done ? '✓' : String(i + 1)}</span>
      <span style="font-size:11.5px;font-weight:600;color:${labelColor}">${label}</span></div><span style="${conn}"></span></div>`;
  }).join('');

  const tmpls = [['referral', 'Referral ask'], ['recruiter', 'Recruiter intro'], ['followup', 'Follow-up']];
  const templates = tmpls.map(t => `<button ${act('tmpl', t[0])} style="${tabStyle(state.tmpl === t[0])}">${t[1]}</button>`).join('');
  const bodies = {
    referral: 'Hi Jordan — hope you’re well! I’m applying for the ' + T.role + ' role at ' + T.company + ' and saw you’re connected to ' + T.people[0].name + '. Would you be open to a quick intro? Happy to send a short blurb you can forward. Thanks!',
    recruiter: 'Hi ' + T.people[1].name.split(' ')[0] + ' — I just applied for the ' + T.role + ' role. I’ve shipped production RAG + LLM extraction pipelines on AWS and think it’s a strong fit. Would love 15 minutes to walk through how my background maps to the role.',
    followup: 'Hi ' + T.people[1].name.split(' ')[0] + ' — circling back on my application for ' + T.role + ' from last week. Still very interested and happy to share more on my RAG work. Any update on next steps?',
  };
  const composeBody = bodies[state.tmpl] || bodies.referral;
  const composeTo = (state.tmpl === 'referral' ? T.people[0] : T.people[1]).email;
  const composeFrom = T.from;
  const followups = [
    { what: (T.status < 2 ? 'Send ' + stages[T.status].toLowerCase() + ' message' : 'Schedule phone screen'), channel: 'gmail · ' + (T.from.indexOf('secondary') >= 0 ? 'secondary' : 'primary'), when: 'today', whenColor: warnC, dot: warnC },
    { what: 'Follow up with recruiter', channel: 'gmail · primary', when: 'in 4d', whenColor: 'var(--text-secondary)', dot: mutC },
    { what: 'Second follow-up', channel: 'gmail · primary', when: 'in 9d', whenColor: mutC, dot: mutC },
  ];
  const followHtml = followups.map(f => `<div style="display:flex;align-items:center;gap:11px">
    <span style="width:8px;height:8px;border-radius:50%;background:${f.dot};flex-shrink:0"></span>
    <div style="flex:1;min-width:0"><div style="font-size:12px;color:var(--text-primary)">${f.what}</div><div style="font-size:10.5px;color:var(--text-muted);font-family:var(--mono)">${f.channel}</div></div>
    <span style="font-size:11px;font-weight:600;color:${f.whenColor};font-family:var(--mono);flex-shrink:0">${f.when}</span></div>`).join('');

  return `<div class="co-fade" style="display:flex;height:100%;min-height:0">
    <div style="width:248px;flex-shrink:0;border-right:1px solid var(--border);background:var(--surface-2);overflow:auto;padding:16px 12px">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-muted);font-weight:600;padding:2px 6px 11px">Outreach targets</div>
      <div style="display:flex;flex-direction:column;gap:7px">${targets}</div>
    </div>
    <div style="flex:1;min-width:0;overflow:auto;padding:20px 24px 40px">
      <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:6px">
        <div><h1 style="font-size:19px;font-weight:700;letter-spacing:-0.01em;margin:0">${T.company}</h1><div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px">${T.role} · ${T.loc}</div></div>
      </div>
      <div style="display:flex;align-items:center;gap:0;margin:16px 0 18px">${outreachStages}</div>
      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start">
        <div style="display:flex;flex-direction:column;gap:14px">
          ${cardLabel('People found · agent research')}
          ${people}
          <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:15px 16px">
            ${cardLabel('Referral path · 2nd degree', 12)}
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${referralPath}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:12px;line-height:1.5">${esc(T.pathNote)}</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:14px">
          ${cardLabel('Message composer')}
          <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:15px 16px">
            <div style="display:flex;gap:6px;margin-bottom:11px;flex-wrap:wrap">${templates}</div>
            <div style="font-size:11px;color:var(--text-muted);font-family:var(--mono);margin-bottom:7px">to: ${composeTo} · from: ${composeFrom}</div>
            <div style="background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:13px;font-size:12px;color:var(--text-secondary);line-height:1.6;white-space:pre-wrap;min-height:150px">${esc(composeBody)}</div>
            <div style="display:flex;gap:9px;margin-top:12px">
              <button ${act('noop')} style="cursor:pointer;background:var(--accent);border:1px solid var(--accent);color:#fff;font-size:12px;font-weight:600;border-radius:8px;padding:8px 15px;box-shadow:0 0 18px var(--accent-glow)">Send ➤</button>
              <button ${act('noop')} style="cursor:pointer;background:var(--surface-3);border:1px solid var(--border);color:var(--text-primary);font-size:12px;font-weight:600;border-radius:8px;padding:8px 14px">Schedule</button>
            </div>
          </div>
          <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:15px 16px">
            ${cardLabel('Follow-up cadence', 12)}
            <div style="display:flex;flex-direction:column;gap:10px">${followHtml}</div>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   Screen: GENERATE
   ============================================================ */
function renderGenerate() {
  const j = jobs().find(x => x.id === state.targetId) || jobs()[0];
  const genTarget = j.company + ' · ' + j.title;
  const genTabs = [['resume', 'Resume'], ['cover', 'Cover letter']].map(t => `<button ${act('genTab', t[0])} style="${tabStyle(state.genTab === t[0])}">${t[1]}</button>`).join('');
  const genAts = [['workday', 'Workday'], ['greenhouse', 'Greenhouse']].map(t => `<button ${act('genAts', t[0])} style="${tabStyle(state.genAts === t[0])}">${t[1]}</button>`).join('');
  const genAtsNote = state.genAts === 'workday'
    ? 'Strictest parser — single column, canonical headers, no icons. Safe-Parse here passes everywhere.'
    : 'Forgiving AI parser, but penalizes thin keyword density — keep the literal skills section.';
  const isCover = state.genTab === 'cover', isResumeView = state.genTab === 'resume';
  const resume = dataset('resume', {
    name: 'Your Name',
    contact: 'Miami, FL · you@gmail.com · yoursite.dev · /in/you',
    summary: 'Senior engineer, 7+ yrs building distributed systems and production AI. Shipped RAG and LLM extraction pipelines on AWS; led teams; cut infra cost and latency.',
    exp: [
      { role: 'Senior Software Engineer', co: 'Acme Cloud', dates: '2021–Present', bullets: ['Built a retrieval-augmented assistant over 40k docs (FAISS + cross-encoder rerank), cutting support tickets 32%.', 'Architected distributed AWS infrastructure with Terraform, reducing deploy latency 40% across 3 business units.'] },
      { role: 'Software Engineer', co: 'Nimbus Data', dates: '2018–2021', bullets: ['Reduced p95 latency 42% via caching and query optimization.', 'Owned CI/CD for a 6-service platform; ran on-call and incident reviews.'] },
    ],
    skills: 'Python · Go · TypeScript · SQL · AWS · Terraform · Kubernetes · Docker · LLMs · RAG · PyTorch · Pydantic · Postgres · FAISS',
  });
  const coverBody = [
    'Dear ' + j.company + ' hiring team,',
    'I’m applying for the ' + j.title + ' role. I’ve spent the last several years building exactly the kind of production AI systems this role calls for — grounded retrieval pipelines, strict structured extraction, and the AWS infrastructure to run them reliably.',
    'At Acme Cloud I led a 4-engineer team that shipped a retrieval-augmented assistant over 40k internal documents, cutting support tickets 32%. I’d bring the same focus on measurable impact to ' + j.company + '.',
    'I’d welcome the chance to talk. Thank you for your time.',
    'Your Name',
  ];
  const checks = [
    ['Text extraction', '100% of glyphs recovered, no clipped runs', 'pass'],
    ['Section recovery', 'Summary · Experience · Skills detected', 'pass'],
    ['Field extraction', 'name, email, work, education, skills found', 'pass'],
    ['Layout risk', 'single column, no columns/icons/tables', 'pass'],
    ['Round-trip compare', state.genAts === 'greenhouse' ? 'keyword density OK · 1 minor flag' : 'rendered ↔ parsed match 98%', state.genAts === 'greenhouse' ? 'flag' : 'pass'],
  ];
  const atsChecks = checks.map(c => ({ name: c[0], note: c[1], mark: c[2] === 'pass' ? '✓' : '!', color: c[2] === 'pass' ? okC : warnC, bg: c[2] === 'pass' ? 'var(--ok-bg)' : 'var(--warn-bg)' }));
  const compat = [
    { ats: 'Workday', verdict: 'safe parse', color: okC, bg: 'var(--ok-bg)', note: 'literal fields' },
    { ats: 'Greenhouse', verdict: 'pass', color: okC, bg: 'var(--ok-bg)', note: 'semantic + entities' },
  ];

  const resumeView = `
    <div style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#222;margin-bottom:5px">Summary</div>
    <div style="font-size:11.5px;line-height:1.55;color:#333">${esc(resume.summary)}</div>
    <div style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#222;margin:16px 0 7px">Experience</div>
    ${resume.exp.map(e => `<div style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;font-size:12px"><b>${e.role} · ${e.co}</b><span style="color:#555">${e.dates}</span></div>
      <ul style="margin:5px 0 0;padding-left:18px">${e.bullets.map(b => `<li style="font-size:11px;line-height:1.5;color:#333;margin-bottom:3px">${esc(b)}</li>`).join('')}</ul></div>`).join('')}
    <div style="font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#222;margin:14px 0 6px">Skills</div>
    <div style="font-size:11px;line-height:1.6;color:#333">${resume.skills}</div>`;
  const coverView = coverBody.map(p => `<div style="font-size:11.5px;line-height:1.6;color:#333;margin-bottom:11px">${esc(p)}</div>`).join('');

  const atsHtml = atsChecks.map(c => `<div style="display:flex;align-items:center;gap:10px">
    <span style="width:18px;height:18px;border-radius:5px;flex-shrink:0;display:grid;place-items:center;font-size:10px;font-weight:700;color:${c.color};background:${c.bg}">${c.mark}</span>
    <div style="flex:1;min-width:0"><div style="font-size:12px;color:var(--text-primary)">${c.name}</div><div style="font-size:10.5px;color:var(--text-muted)">${c.note}</div></div></div>`).join('');
  const compatHtml = compat.map(p => `<div style="display:flex;align-items:center;gap:9px">
    <span style="font-size:12px;color:var(--text-primary);font-weight:600;width:88px">${p.ats}</span>
    <span style="font-size:10px;font-weight:700;color:${p.color};background:${p.bg};border-radius:20px;padding:2px 9px">${p.verdict}</span>
    <span style="font-size:10.5px;color:var(--text-muted);margin-left:auto">${p.note}</span></div>`).join('');

  return `<div class="co-fade" style="padding:20px 26px 40px">
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">
      <div>${eyebrow('Safe-Parse standard · single column')}<h1 style="font-size:20px;font-weight:700;letter-spacing:-0.01em;margin:5px 0 0">Generate · ${esc(genTarget)}</h1></div>
      <div style="margin-left:auto;display:flex;gap:6px">${genTabs}</div>
    </div>
    <div style="display:grid;grid-template-columns:210px minmax(0,1fr) 260px;gap:16px;align-items:start">
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:15px 16px">
        ${cardLabel('Render', 12)}
        <div style="display:flex;flex-direction:column;gap:11px;font-size:12px">
          <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--text-secondary)">Engine</span><span style="color:var(--text-primary);font-family:var(--mono);font-size:11px">Playwright → PDF</span></div>
          <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--text-secondary)">Layout</span><span style="color:var(--text-primary)">single column</span></div>
          <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--text-secondary)">Font</span><span style="color:var(--text-primary)">Calibri / Arial</span></div>
          <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--text-secondary)">Dates</span><span style="color:var(--text-primary);font-family:var(--mono);font-size:11px">MM/YYYY</span></div>
        </div>
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:600;margin:15px 0 9px">Target ATS</div>
        <div style="display:flex;gap:6px">${genAts}</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:11px;line-height:1.5">${genAtsNote}</div>
      </div>
      <div style="background:#fff;border:1px solid var(--border);border-radius:8px;padding:34px 38px;color:#1a1a1a;font-family:Calibri,Arial,sans-serif;min-height:560px;box-shadow:0 0 24px rgba(0,0,0,0.35)">
        <div style="font-size:22px;font-weight:700;letter-spacing:-0.01em">${resume.name}</div>
        <div style="font-size:11.5px;color:#444;margin-top:3px">${resume.contact}</div>
        <div style="height:1px;background:#ccc;margin:14px 0"></div>
        ${isResumeView ? resumeView : ''}${isCover ? coverView : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:14px">
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:15px 16px">
          ${cardLabel('ATS harness · 5 checks', 12)}
          <div style="display:flex;flex-direction:column;gap:10px">${atsHtml}</div>
        </div>
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:15px 16px">
          ${cardLabel('Parser compatibility', 12)}
          <div style="display:flex;flex-direction:column;gap:9px">${compatHtml}</div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   Screen: TRACKER
   ============================================================ */
function renderTracker() {
  const view = state.trackerView;
  const J = jobs();
  const dashStyle = `cursor:pointer;border:none;font-size:12px;font-weight:600;padding:8px 14px;background:${view === 'dashboard' ? 'var(--surface-4)' : 'transparent'};color:${view === 'dashboard' ? 'var(--text-primary)' : 'var(--text-secondary)'}`;
  const sheetStyle = `cursor:pointer;border:none;border-left:1px solid var(--border);font-size:12px;font-weight:600;padding:8px 14px;background:${view === 'sheet' ? 'var(--surface-4)' : 'transparent'};color:${view === 'sheet' ? 'var(--text-primary)' : 'var(--text-secondary)'}`;

  const trackerStats = [{ value: '7', label: 'tracked', color: 'var(--text-primary)' }, { value: '2', label: 'applied', color: accC }, { value: '1', label: 'replied', color: okC }, { value: '$18.40', label: 'API spend', color: 'var(--text-primary)' }];
  const stageInfo = { scanned: ['scanned', mutC, 'var(--surface-4)'], scored: ['scored', warnC, 'var(--warn-bg)'], tailored: ['tailored', accC, 'var(--accent-glow)'], applied: ['applied', okC, 'var(--ok-bg)'] };
  const nextBy = { scanned: 'score & decide', scored: 'tailor resume', tailored: 'find referral', applied: 'follow up' };

  let body = '';
  if (view === 'dashboard') {
    const statHtml = trackerStats.map(s => `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:11px 16px;min-width:108px">
      <div style="font-size:22px;font-weight:700;letter-spacing:-0.02em;color:${s.color};line-height:1.1">${s.value}</div>
      <div style="font-size:11px;color:var(--text-secondary);margin-top:1px">${s.label}</div></div>`).join('');
    const cols = '1.6fr 1.3fr 0.8fr 0.7fr 0.8fr 1.2fr';
    const rows = J.map(j => { const si = stageInfo[j.stage]; const t = tone(j.match);
      return `<div class="co-trow" style="display:grid;grid-template-columns:${cols};gap:0;padding:12px 16px;border-bottom:1px solid var(--border);align-items:center;font-size:12px">
        <span style="color:var(--text-primary);font-weight:600">${esc(j.title)}</span>
        <span style="color:var(--text-secondary)">${esc(j.company)}</span>
        <span><span style="font-size:10px;font-weight:600;color:${si[1]};background:${si[2]};border-radius:20px;padding:2px 8px">${si[0]}</span></span>
        <span style="color:${t.c};font-weight:700;font-family:var(--mono)">${j.match}</span>
        <span style="color:var(--text-secondary);font-family:var(--mono);font-size:11px">${j.account}</span>
        <span style="color:var(--text-secondary)">${nextBy[j.stage]}</span></div>`;
    }).join('');
    body = `<div style="flex:1;overflow:auto;padding:0 26px 30px">
      <div style="display:flex;gap:10px;margin-bottom:16px">${statHtml}</div>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;overflow:hidden">
        <div style="display:grid;grid-template-columns:${cols};gap:0;padding:10px 16px;border-bottom:1px solid var(--border);font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:600">
          <span>Role</span><span>Company</span><span>Stage</span><span>Match</span><span>Inbox</span><span>Next action</span></div>
        ${rows}
      </div></div>`;
  } else {
    const sheets = {
      apps: { cols: ['Role', 'Company', 'Stage', 'Match', 'Inbox', 'Applied', 'Status'],
        rows: J.map(j => [j.title, j.company, j.stage, String(j.match), j.account, (j.stage === 'applied' ? 'Jun ' + (j.id === 'kaseya' ? '11' : '8') + ', 2026' : '—'), (j.id === 'kaseya' ? 'replied' : j.stage === 'applied' ? 'awaiting' : j.verdict)]),
        statusCol: 6, changed: { '5-6': 1, '5-5': 1 } },
      outreach: { cols: ['Company', 'Contact', 'Role', 'Channel', 'Status', 'Last touch'],
        rows: [['OpenStore', 'Devin Ross', 'VP Eng', 'referral', 'drafted', '—'], ['Pipe', 'Sara Lin', 'Director', 'cold', 'researched', '—'], ['Chewy', 'Priya Gupta', 'ML Mgr', 'warm', 'sent', 'Jun 14'], ['Kaseya', 'Dana Mills', 'Recruiter', 'recruiter', 'replied', 'Jun 18']],
        statusCol: 4, changed: { '3-4': 1, '3-5': 1 } },
      scores: { cols: ['Role', 'Skill', 'Semantic', 'Tools', 'Evidence', 'Total'],
        rows: J.map(j => [j.title, j.sub.skill + '%', j.sub.semantic + '%', j.sub.tool + '%', j.sub.evidence + '%', String(j.match)]),
        statusCol: -1, changed: { '0-5': 1 } },
    };
    const tab = state.sheetTab, S2 = sheets[tab] || sheets.apps;
    const colLetters = S2.cols.map((_, i) => String.fromCharCode(65 + i));
    const headLetters = colLetters.map(L => `<th style="position:sticky;top:0;z-index:2;background:var(--surface);border-right:1px solid var(--border);border-bottom:1px solid var(--border);color:var(--text-muted);font-family:var(--mono);font-size:10px;font-weight:500;padding:3px 0">${L}</th>`).join('');
    const headCols = S2.cols.map(c => `<th style="position:sticky;top:22px;z-index:2;text-align:left;background:color-mix(in srgb,#217346 16%,var(--surface-3));border-right:1px solid var(--border);border-bottom:1px solid var(--border-strong);color:var(--text-primary);font-weight:600;padding:8px 12px;white-space:nowrap">${c}</th>`).join('');
    const rows = S2.rows.map((row, ri) => {
      const cells = row.map((v, ci) => {
        const isNum = /^[\$]?[\d.,%]+$/.test(String(v)) && /\d/.test(String(v));
        let color = ci === 0 ? 'var(--text-primary)' : 'var(--text-secondary)';
        if (S2.statusCol === ci) { const x = String(v).toLowerCase(); color = (x.indexOf('replied') >= 0 || x.indexOf('apply') >= 0) ? okC : (x.indexOf('await') >= 0 || x.indexOf('stretch') >= 0 || x.indexOf('sent') >= 0) ? warnC : (x.indexOf('skip') >= 0) ? urgC : 'var(--text-secondary)'; }
        const changed = S2.changed && S2.changed[ri + '-' + ci];
        const st = `border-right:1px solid var(--border);border-bottom:1px solid var(--border);padding:7px 12px;white-space:nowrap;min-width:78px;color:${color};font-weight:${ci === 0 ? 600 : 400};font-family:${isNum ? 'var(--mono)' : 'var(--font)'};background:${changed ? 'rgba(45,189,126,0.12)' : 'transparent'};box-shadow:${changed ? 'inset 0 0 0 1px var(--ok-border)' : 'none'}`;
        return `<td style="${st}">${esc(v)}</td>`;
      }).join('');
      return `<tr><td style="width:38px;text-align:center;background:var(--surface);border-right:1px solid var(--border);border-bottom:1px solid var(--border);color:var(--text-muted);font-family:var(--mono);font-size:10px">${ri + 2}</td>${cells}</tr>`;
    }).join('');
    const sheetTabs = [['apps', 'Applications'], ['outreach', 'Outreach'], ['scores', 'Scores']].map(t => {
      const a = state.sheetTab === t[0];
      const st = `display:flex;align-items:center;gap:6px;cursor:pointer;border:1px solid var(--border);border-top:${a ? '2px solid #33a06f' : '1px solid var(--border)'};border-bottom:${a ? 'none' : '1px solid var(--border)'};border-radius:7px 7px 0 0;padding:6px 13px;font-size:12px;font-weight:600;white-space:nowrap;background:${a ? 'var(--surface-2)' : 'var(--surface)'};color:${a ? 'var(--text-primary)' : 'var(--text-secondary)'};margin-bottom:${a ? '-1px' : '0'}`;
      return `<button ${act('sheetTab', t[0])} style="${st}"><span style="color:#33a06f;font-size:9px;font-weight:700;font-family:var(--mono)">▦</span> ${t[1]}</button>`;
    }).join('');

    body = `<div style="flex:1;display:flex;flex-direction:column;min-height:0;background:var(--surface-2);border-top:1px solid var(--border)">
      <div style="display:flex;align-items:center;gap:11px;padding:12px 26px;border-bottom:1px solid var(--border);flex-shrink:0">
        <span style="width:28px;height:28px;border-radius:6px;background:color-mix(in srgb,#217346 16%,transparent);border:1px solid color-mix(in srgb,#217346 40%,transparent);display:grid;place-items:center;color:#33a06f;font-size:10px;font-weight:700;font-family:var(--mono)">XLS</span>
        <div><div style="font-size:13px;font-weight:600;color:var(--text-primary)">CareerOps.xlsx</div><div style="font-size:10.5px;color:var(--text-muted);font-family:var(--mono)">~/career-system/tracker.xlsx</div></div>
        <div style="margin-left:auto;font-size:11px;color:var(--text-secondary)">cells in <span style="color:var(--ok)">green</span> changed since last sync</div>
      </div>
      <div style="flex:1;overflow:auto">
        <table style="border-collapse:collapse;font-size:12px;min-width:100%">
          <thead>
            <tr><th style="position:sticky;top:0;z-index:2;width:38px;background:var(--surface);border-right:1px solid var(--border);border-bottom:1px solid var(--border)"></th>${headLetters}</tr>
            <tr><th style="position:sticky;top:22px;z-index:2;width:38px;background:var(--surface);border-right:1px solid var(--border);border-bottom:1px solid var(--border);color:var(--text-muted);font-family:var(--mono);font-size:10px;font-weight:500">1</th>${headCols}</tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div style="display:flex;align-items:flex-end;gap:4px;padding:0 18px;border-top:1px solid var(--border);background:var(--surface);flex-shrink:0;height:38px">
        <span style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:600;align-self:center;margin-right:6px">Sheets</span>${sheetTabs}
      </div></div>`;
  }

  return `<div class="co-fade" style="display:flex;flex-direction:column;height:100%;min-height:0">
    <div style="display:flex;align-items:center;gap:14px;padding:18px 26px 14px;flex-shrink:0">
      <div>${eyebrow('Same data · two views')}<h1 style="font-size:20px;font-weight:700;letter-spacing:-0.01em;margin:5px 0 0">Application tracker</h1></div>
      <div style="margin-left:auto;display:flex;border:1px solid var(--border);border-radius:8px;overflow:hidden">
        <button ${act('trackerView', 'dashboard')} style="${dashStyle}">▦ Dashboard</button>
        <button ${act('trackerView', 'sheet')} style="${sheetStyle}">⊞ Spreadsheet</button>
      </div>
      <button ${act('noop')} style="cursor:pointer;background:var(--surface-3);border:1px solid var(--border);color:var(--text-primary);font-size:12px;font-weight:600;border-radius:8px;padding:8px 13px">Export .xlsx</button>
    </div>
    ${body}
  </div>`;
}

/* ============================================================
   Screen: SETTINGS
   ============================================================ */
function renderSettings() {
  const inboxes = [
    { email: 'you.primary@gmail.com', role: 'primary', roleColor: okC, status: 'Connected · send + read enabled', statusColor: okC, bd: 'var(--ok-border)', btn: 'Manage', btnStyle: `cursor:pointer;background:var(--surface-4);border:1px solid var(--border);color:var(--text-secondary);font-size:11.5px;font-weight:600;border-radius:8px;padding:7px 13px` },
    { email: 'you.second@gmail.com', role: 'secondary', roleColor: 'var(--text-secondary)', status: 'Not connected · grant access to apply from this inbox', statusColor: warnC, bd: 'rgba(240,165,0,0.35)', btn: 'Connect →', btnStyle: `cursor:pointer;background:var(--accent);border:1px solid var(--accent);color:#fff;font-size:11.5px;font-weight:600;border-radius:8px;padding:7px 14px;box-shadow:0 0 18px var(--accent-glow)` },
  ];
  const atsSources = [
    { name: 'Greenhouse', dot: okC, state: 'live · 312 jobs' },
    { name: 'Ashby', dot: okC, state: 'live · 88 jobs' },
    { name: 'Lever', dot: okC, state: 'live · 140 jobs' },
    { name: 'Workday', dot: warnC, state: 'manual scrape' },
  ];

  const inboxHtml = inboxes.map(b => `<div style="display:flex;align-items:center;gap:13px;padding:13px 15px;border-radius:10px;background:var(--surface-3);border:1px solid ${b.bd}">
    <span style="width:34px;height:34px;border-radius:8px;background:var(--surface-4);display:grid;place-items:center;font-size:14px">✉</span>
    <div style="flex:1;min-width:0">
      <div style="display:flex;align-items:center;gap:8px"><span style="font-size:13px;font-weight:600;color:var(--text-primary)">${b.email}</span><span style="font-size:9.5px;font-weight:600;color:${b.roleColor};background:var(--surface-4);border-radius:20px;padding:2px 8px">${b.role}</span></div>
      <div style="font-size:11px;color:${b.statusColor};margin-top:3px">${b.status}</div>
    </div>
    <button ${act('noop')} style="${b.btnStyle}">${b.btn}</button></div>`).join('');

  const srcHtml = atsSources.map(a => `<div style="display:flex;align-items:center;gap:9px;font-size:12.5px"><span style="width:8px;height:8px;border-radius:50%;background:${a.dot}"></span><span style="color:var(--text-primary)">${a.name}</span><span style="margin-left:auto;font-size:10.5px;color:var(--text-muted);font-family:var(--mono)">${a.state}</span></div>`).join('');

  return `<div class="co-fade" style="padding:22px 26px 40px;max-width:760px">
    <div style="margin-bottom:18px">${eyebrow('Workspace configuration')}<h1 style="font-size:20px;font-weight:700;letter-spacing:-0.01em;margin:5px 0 0">Settings &amp; inboxes</h1></div>
    <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px;margin-bottom:16px">
      ${cardLabel('Gmail inboxes · apply & outreach', 6)}
      <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:14px;line-height:1.5">Each application and outreach message is sent from one of these. Connect both so the agent can split sending across them.</div>
      <div style="display:flex;flex-direction:column;gap:10px">${inboxHtml}</div>
    </div>
    <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px;margin-bottom:16px">
      ${cardLabel('Claude API · cost control', 14)}
      <div style="display:flex;flex-direction:column;gap:13px">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px"><span style="color:var(--text-secondary)">Provider</span><span style="color:var(--text-primary);font-family:var(--mono);font-size:11.5px">Anthropic API · claude</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px"><span style="color:var(--text-secondary)">Monthly cap</span><span style="color:var(--text-primary)">$50.00</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px"><span style="color:var(--text-secondary)">Skip if score &lt;</span><span style="color:var(--text-primary)">65 · or ghost &gt; 30%</span></div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:6px"><span style="color:var(--text-secondary)">Spent in June</span><span style="color:var(--text-primary);font-family:var(--mono)">$18.40 / $50.00</span></div>
          <div style="height:6px;border-radius:4px;background:var(--surface-4);overflow:hidden"><div style="height:100%;width:37%;background:var(--accent)"></div></div>
          <div style="font-size:10.5px;color:var(--text-muted);margin-top:6px;font-family:var(--mono)">≈ $0.46 / application · 40 applications left this month</div>
        </div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
        ${cardLabel('Job sources', 13)}
        <div style="display:flex;flex-direction:column;gap:10px">${srcHtml}</div>
      </div>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:17px 18px">
        ${cardLabel('Data & storage', 13)}
        <div style="display:flex;flex-direction:column;gap:11px;font-size:12px">
          <div style="display:flex;justify-content:space-between"><span style="color:var(--text-secondary)">Master DB</span><span style="color:var(--text-primary);font-family:var(--mono);font-size:11px">JSON Resume + .md</span></div>
          <div style="display:flex;justify-content:space-between"><span style="color:var(--text-secondary)">Tracker</span><span style="color:var(--text-primary);font-family:var(--mono);font-size:11px">SQLite + .xlsx</span></div>
          <div style="display:flex;justify-content:space-between"><span style="color:var(--text-secondary)">Run by</span><span style="color:var(--text-primary);font-family:var(--mono);font-size:11px">Claude Code · local</span></div>
          <div style="display:flex;justify-content:space-between"><span style="color:var(--text-secondary)">Location</span><span style="color:var(--text-primary);font-family:var(--mono);font-size:11px">~/career-system</span></div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   Render loop + event delegation
   ============================================================ */
const screens = {
  pipeline: renderPipeline, job: renderJob, career: renderCareer, rubric: renderRubric,
  outreach: renderOutreach, generate: renderGenerate, tracker: renderTracker, settings: renderSettings,
};

function render() {
  renderChrome();
  const fn = screens[state.screen] || renderPipeline;
  document.getElementById('main').innerHTML = fn();
}

const actions = {
  nav: (arg) => go(arg),
  openJob: (arg) => setState({ screen: 'job', jobId: arg }),
  openOutreach: (arg) => setState({ screen: 'outreach', targetId: arg }),
  openGenerate: (arg) => setState({ screen: 'generate', targetId: arg }),
  storyCat: (arg) => setState({ storyCat: arg }),
  targetSel: (arg) => setState({ targetId: arg }),
  tmpl: (arg) => setState({ tmpl: arg }),
  genTab: (arg) => setState({ genTab: arg }),
  genAts: (arg) => setState({ genAts: arg }),
  trackerView: (arg) => setState({ trackerView: arg }),
  sheetTab: (arg) => setState({ sheetTab: arg }),
  noop: () => {},
};

document.addEventListener('click', (e) => {
  if (e.target.id === 'themeToggle') {
    const root = document.documentElement;
    root.setAttribute('data-theme', root.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    return;
  }
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const a = btn.dataset.act;
  if (a === 'noop') e.preventDefault();
  const fn = actions[a];
  if (fn) fn(btn.dataset.arg);
});

render();
