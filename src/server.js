/**
 * AI Brainstorming Tool — Node.js server (zero dependencies)
 * Uses Node 22 built-in fetch + http module.
 * Set ANTHROPIC_API_KEY environment variable before starting.
 */

'use strict';

import http from 'http';
import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY ?? '';
const PORT              = process.env.PORT ?? 3000;

// ── JSON Schema for structured output ─────────────────────────────────────

const SCHEMA = {
  type: 'object',
  properties: {
    understanding_summary: { type: 'string' },
    key_insights: { type: 'array', items: { type: 'string' } },
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title:          { type: 'string' },
          description:    { type: 'string' },
          why_contextual: { type: 'string' },
          priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
          effort:   { type: 'string', enum: ['High', 'Medium', 'Low'] },
          impact:   { type: 'string', enum: ['High', 'Medium', 'Low'] },
        },
        required: ['title', 'description', 'why_contextual', 'priority', 'effort', 'impact'],
        additionalProperties: false,
      },
    },
  },
  required: ['understanding_summary', 'key_insights', 'ideas'],
  additionalProperties: false,
};

// ── Claude API call ────────────────────────────────────────────────────────

async function callClaude(prompt) {
  const body = JSON.stringify({
    model:      'claude-opus-4-6',
    max_tokens: 4000,
    thinking:   { type: 'adaptive' },
    messages:   [{ role: 'user', content: prompt }],
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
  });

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method:  'POST',
    headers: {
      'Content-Type':      'application/json',
      'x-api-key':         ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API ${res.status}: ${errText}`);
  }

  const data   = await res.json();
  const block  = data.content?.find((b) => b.type === 'text');
  if (!block) throw new Error('No text block in Claude response');

  return JSON.parse(block.text);
}

// ── Brainstorm prompt ──────────────────────────────────────────────────────

function buildPrompt(company, product, focus, timeline, goals) {
  const tl = timeline ? `Timeline / Stage: ${timeline}` : '';
  const gl = goals    ? `Team Goals & Challenges: ${goals}` : '';
  return `You are a world-class innovation consultant specialising in highly contextual strategy.

A team at ${company} has requested a ${focus} brainstorming session. Here is their full context:

Company: ${company}
Product / Service: ${product}
${tl}
${gl}
Session Focus: ${focus}

Your task has two parts:

PART 1 — UNDERSTANDING
Write a 2–3 sentence paragraph that proves you genuinely understand ${company}'s specific situation — their product category, likely market position, and what makes their context unique. Reference "${company}" and "${product}" explicitly — this is NOT generic.

Then identify 3–4 key observations specific to their context (not generic industry advice).

PART 2 — 6 IDEAS
Generate exactly 6 ideas for their ${focus} session. Every idea must:
- Reference "${company}" or "${product}" by name in the description
- Be directly tied to their specific goals/timeline/challenges (if provided)
- Feel like it could ONLY have been written for THIS company, not a generic template

For each idea provide:
- A clear, specific title
- A 2–3 sentence description naming ${company} and ${product}
- One sentence explaining WHY this is specifically right for ${company} right now (why_contextual)
- Priority level: High, Medium, or Low (urgency/importance)
- Effort level: High, Medium, or Low (resources required)
- Impact level: High, Medium, or Low (expected outcome magnitude)

Goal: the reader should immediately say "yes, this was written for us" — not "this could be for any company."`;
}

// ── Fallback (when API is unavailable) ────────────────────────────────────

function fallback(company, product, focus, timeline, goals) {
  const t = timeline ? ` within ${timeline}` : '';
  const g = goals    ? ` to achieve ${goals}` : '';
  const s = (focus || '').toLowerCase();

  const sets = {
    'product development': [
      { title: `${product} Power-User Fast Track`,
        description: `Identify ${company}'s top 5% of active users and run a 2-week co-design sprint to uncover the next high-impact feature for ${product}. Turn power users into co-creators.`,
        why_contextual: `${company}'s power users already understand the product deeply — their input surfaces opportunities no market research can replicate.`,
        priority: 'High', effort: 'Low', impact: 'High' },
      { title: `${product} Onboarding Conversion Sprint`,
        description: `Redesign ${product}'s first-run experience to cut time-to-value by 50%. Map every friction point from sign-up to first success moment and eliminate the top three blockers${t}.`,
        why_contextual: `For ${company}, improving activation is the highest-leverage growth action — retained users cost nothing to acquire.`,
        priority: 'High', effort: 'Medium', impact: 'High' },
      { title: `${product} Integration Ecosystem`,
        description: `Build a prioritised integration roadmap for ${product}, starting with the top 3 tools already in ${company}'s customers' stacks. Reduce switching costs and deepen stickiness.`,
        why_contextual: `Integrations create structural lock-in for ${company} and dramatically expand the addressable use cases for ${product}.`,
        priority: 'High', effort: 'High', impact: 'High' },
      { title: `${product} Self-Serve Analytics`,
        description: `Add a self-serve analytics layer to ${product} that lets ${company}'s customers measure their own ROI. Quantified value is the strongest retention and upsell driver.`,
        why_contextual: `Customers who can prove ${product}'s value internally become champions for ${company} within their organisations.`,
        priority: 'Medium', effort: 'Medium', impact: 'High' },
      { title: `${company} Public Roadmap Programme`,
        description: `Publish ${product}'s upcoming features as a public, voteable roadmap. Collect structured feedback, set expectations, and create anticipation around every release.`,
        why_contextual: `Transparency builds trust with ${company}'s customers and turns roadmap items into marketing moments before they even ship.`,
        priority: 'Medium', effort: 'Low', impact: 'Medium' },
      { title: `${product} Mobile Companion`,
        description: `Launch a lightweight mobile experience for ${product} covering the top 3 on-the-go workflows ${company}'s customers need. Prioritise speed and offline capability.`,
        why_contextual: `Meeting ${company}'s users on mobile removes the barrier of needing a desktop to get value from ${product}.`,
        priority: 'Low', effort: 'High', impact: 'Medium' },
    ],
    'marketing': [
      { title: `${company} Customer Story Machine`,
        description: `Create a repeatable process at ${company} to source, produce, and distribute one customer success story per month for ${product}. Lead with measurable outcomes.`,
        why_contextual: `For ${company}, peer proof is the most trusted conversion signal — buyers want to see companies like them succeeding with ${product}.`,
        priority: 'High', effort: 'Medium', impact: 'High' },
      { title: `${product} SEO Ownership Strategy`,
        description: `Map the top 40 search queries ${company}'s ideal customers use when looking for a solution like ${product}. Build a content cluster that makes ${company} the definitive answer${t}.`,
        why_contextual: `Organic search is ${company}'s most compounding, cost-efficient acquisition channel — payoff grows every month.`,
        priority: 'High', effort: 'Medium', impact: 'High' },
      { title: `${company} Partner Co-Marketing Engine`,
        description: `Identify 5 tools that ${company}'s customers use alongside ${product} and launch joint webinars, guides, and newsletters.`,
        why_contextual: `Partner audiences trust the brands they already use — ${company} borrows that trust with every co-marketing activation.`,
        priority: 'High', effort: 'Low', impact: 'High' },
      { title: `${product} Viral Sharing Loop`,
        description: `Design a mechanic so every deliverable or export from ${product} carries ${company}'s branding. Make customers do the marketing just by using the product.`,
        why_contextual: `Product-led virality compounds without ad spend — ${company} grows every time a customer shares ${product}'s output.`,
        priority: 'Medium', effort: 'Medium', impact: 'High' },
      { title: `${company} State-of-the-Industry Report`,
        description: `Survey 500+ professionals in ${company}'s target market and publish a data-rich report annually. Own the narrative in your space${g}.`,
        why_contextual: `Proprietary data creates PR coverage, backlinks, and executive awareness that ${company} cannot buy with advertising.`,
        priority: 'Medium', effort: 'High', impact: 'High' },
      { title: `${company} Community-Led Growth Hub`,
        description: `Launch a community around ${product} with monthly challenges, a leaderboard, and exclusive early access. Turn the most engaged users into an outbound sales force.`,
        why_contextual: `A thriving community lowers ${company}'s support costs, increases retention, and generates authentic testimonials constantly.`,
        priority: 'Low', effort: 'Medium', impact: 'Medium' },
    ],
  };

  const matchKey = Object.keys(sets).find((k) => s.includes(k));
  const ideas = matchKey ? sets[matchKey] : [
    { title: `${company} Competitive Intelligence Sprint`,
      description: `Run a two-week deep-dive into ${company}'s top five competitors, benchmarking ${product} on pricing, features, and positioning. Translate insights into a differentiation playbook${g}.`,
      why_contextual: `Knowing exactly where ${product} leads and lags sharpens every decision ${company} makes — from roadmap to messaging.`,
      priority: 'High', effort: 'Low', impact: 'High' },
    { title: `${product} Customer Journey Audit`,
      description: `Map ${company}'s complete customer journey from first touchpoint to advocacy. Score every stage for friction and build a ranked fix list${t}.`,
      why_contextual: `Systematically removing friction compounds — each improvement lifts conversion, retention, and NPS simultaneously for ${company}.`,
      priority: 'High', effort: 'Medium', impact: 'High' },
    { title: `${company} OKR Alignment Workshop`,
      description: `Run a structured half-day workshop to cascade ${company}'s top-level goals into team-level OKRs${g}. Define leading indicators so every squad knows what "winning" looks like.`,
      why_contextual: `Aligned teams at ${company} move 2–3× faster — alignment removes the hidden tax of conflicting work.`,
      priority: 'High', effort: 'Low', impact: 'High' },
    { title: `${product} Power User Programme`,
      description: `Identify ${company}'s top 1% of ${product} users, give them early feature access and a private channel, and run monthly feedback sessions in exchange for advocacy and referrals.`,
      why_contextual: `${company}'s power users set the bar for what great looks like — investing in them creates the testimonials that close deals.`,
      priority: 'Medium', effort: 'Low', impact: 'High' },
    { title: `${company} Data & Metrics Foundation`,
      description: `Build a single source-of-truth dashboard for ${product} that connects usage data to revenue outcomes${t}. Make data-driven decisions the default at ${company}.`,
      why_contextual: `Teams at ${company} with clear metrics outperform those operating on intuition — every decision gets faster and more defensible.`,
      priority: 'Medium', effort: 'Medium', impact: 'High' },
    { title: `${product} Feedback Loop System`,
      description: `Create a systematic process at ${company} for collecting, tagging, prioritising, and acting on ${product} user feedback. Close the loop by notifying users when their input ships.`,
      why_contextual: `Showing ${company}'s customers they are heard transforms passive users into loyal advocates and surfaces the roadmap almost automatically.`,
      priority: 'Medium', effort: 'Low', impact: 'Medium' },
  ];

  return {
    understanding_summary: `${company} is developing ${product}${t}${g}. This ${focus} brainstorming session aims to surface highly actionable strategies tailored to their stage and goals. Note: these ideas come from our structured fallback — the AI service is temporarily unavailable, so results may be less specific than a live Claude response.`,
    key_insights: [
      `${company} is at a pivotal stage with ${product}`,
      timeline ? `The ${timeline} timeline creates both urgency and a clear prioritisation frame`
               : `Establishing a clear timeline will sharpen prioritisation for ${company}`,
      goals    ? `The stated goals ("${goals.slice(0, 80)}…") should filter every idea against direct impact`
               : `Formalising team goals will make every ${focus} investment easier to evaluate`,
      `${focus} is the right session focus — it maps directly to the highest-leverage bets at ${company}'s current stage`,
    ],
    ideas: ideas.slice(0, 6),
    is_fallback: true,
  };
}

// ── MIME map ───────────────────────────────────────────────────────────────

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript',
  '.css':  'text/css',
  '.ico':  'image/x-icon',
};

// ── HTTP server ────────────────────────────────────────────────────────────

const PUBLIC = path.join(__dirname, '..', 'public');

const server = http.createServer(async (req, res) => {
  // ── POST /api/brainstorm ──
  if (req.method === 'POST' && req.url === '/api/brainstorm') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      res.setHeader('Content-Type', 'application/json');
      try {
        const { companyName, product, sessionType, timeline, teamGoals } = JSON.parse(body);
        if (!companyName || !product) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: 'Company name and product are required.' }));
          return;
        }
        if (!ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not set');

        const prompt = buildPrompt(
          companyName, product,
          sessionType || 'general brainstorming',
          timeline, teamGoals,
        );
        const result = await callClaude(prompt);
        res.writeHead(200);
        res.end(JSON.stringify(result));
      } catch (err) {
        console.error('[brainstorm] error:', err.message);
        try {
          const { companyName, product, sessionType, timeline, teamGoals } = JSON.parse(body);
          const fb = fallback(companyName, product,
            sessionType || 'general brainstorming', timeline, teamGoals);
          res.writeHead(200);
          res.end(JSON.stringify(fb));
        } catch {
          res.writeHead(500);
          res.end(JSON.stringify({ error: err.message }));
        }
      }
    });
    return;
  }

  // ── Static file serving ──
  if (req.method !== 'GET') {
    res.writeHead(405);
    res.end('Method Not Allowed');
    return;
  }

  let filePath = path.join(PUBLIC, req.url === '/' ? 'index.html' : req.url);

  // Safety: prevent path traversal
  if (!filePath.startsWith(PUBLIC)) {
    res.writeHead(403); res.end(); return;
  }

  const ext  = path.extname(filePath);
  const mime = MIME[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
    } else {
      res.writeHead(200, { 'Content-Type': mime });
      res.end(data);
    }
  });
});

server.listen(PORT, () => {
  console.log(`\n  AI Brainstorming Tool  →  http://localhost:${PORT}`);
  console.log(
    ANTHROPIC_API_KEY
      ? '  Claude Opus 4.6 connected  ✓\n'
      : '  ANTHROPIC_API_KEY not set — fallback mode active\n',
  );
});
