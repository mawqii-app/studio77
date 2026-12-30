// المحرك — دوال صافية بدون أي اتصال بأي حاجة، عشان تتجرب وتتكرر في التطبيق والكود
import { ACTIONS, BODY, CLASSIFY, CTAS, HOOKS, MOD_RULES, PLATFORMS, REPLIES, SPAM_REPLY, TAGS, TIPS, WEEK } from './data.js';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const ar = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);

export function norm(s) {
  return (s || '')
    .replace(/[\u064B-\u0652\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ـ/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100000;
  return h;
}
const pick = (list, seed) => list[hash(seed) % list.length];

export function classify(text) {
  const t = norm(text);
  let best = null;
  for (const rule of CLASSIFY) {
    const hits = rule.words.filter((w) => t.includes(norm(w)));
    if (hits.length && (!best || hits.length > best.hits.length)) best = { type: rule.type, hits };
  }
  const scam = MOD_RULES.find((r) => r.id === 'scam');
  const scamHit = scam.patterns.some((p) => new RegExp(p).test(text || ''));
  if (scamHit) return { type: 'spam', hits: ['تحويل/محفظة'], label: SPAM_REPLY.label, priority: SPAM_REPLY.priority, sla: SPAM_REPLY.sla, next: SPAM_REPLY.next, spam: true };
  const type = best ? best.type : 'question';
  const r = REPLIES[type];
  return { type, hits: best ? best.hits : [], label: r.label, priority: r.priority, sla: r.sla, next: r.next, spam: false };
}

export function fill(tpl, ctx) {
  let out = tpl;
  const name = (ctx.name || '').trim();
  if (name) out = out.replace(/\{name\}/g, name);
  else out = out.replace(/يا \{name\}/g, 'يا فندم').replace(/\s*\{name\}/g, '');
  const map = {
    product: ctx.product || '[اسم المنتج]',
    price: ctx.price || '[محتاج السعر]',
    shipping: ctx.shipping || '[محتاج مدة التوصيل]',
    returns: ctx.returns || '[محتاج مدة الاسترجاع]',
    wa: ctx.wa || '[محتاج رقم الواتساب]',
    offer: ctx.offer || '[التفاصيل]',
    tip: ctx.tip || '',
  };
  for (const [k, v] of Object.entries(map)) out = out.replace(new RegExp('\\{' + k + '\\}', 'g'), v);
  return out.replace(/\s+/g, ' ').trim();
}

export function replyPack(text, ctx) {
  const c = classify(text);
  if (c.spam) return { c, variants: [], note: SPAM_REPLY.next };
  const tones = ['friendly', 'formal', 'short', 'sales'];
  const labels = { friendly: 'ودي', formal: 'رسمي', short: 'مختصر', sales: 'بيعي' };
  const variants = tones.map((tone) => {
    const bank = REPLIES[c.type][tone] || REPLIES.question[tone];
    return { tone, label: labels[tone], text: fill(pick(bank, text + tone), ctx) };
  });
  return { c, variants, note: c.next };
}

export function generatePost(input) {
  const platform = PLATFORMS.find((p) => p.id === input.platform) || PLATFORMS[0];
  const goal = input.goal || 'offer';
  const tone = input.tone || 'friendly';
  const seed = (input.product || '') + (input.offer || '') + tone + platform.id;
  const hook = pick(HOOKS[goal][tone], seed);
  const tip = input.tip || pick(TIPS, seed);
  const body = fill(BODY[goal], { ...input, tip });
  const cta = fill(pick(CTAS[tone], seed + 'c'), input);
  let tags = '';
  if (input.tags !== false) {
    const words = (input.product || '').split(/[\s،,]+/).filter((w) => w.length > 2).slice(0, 2).map((w) => '#' + w.replace(/[^\u0600-\u06FF\w]/g, ''));
    const all = [...new Set([...words, ...TAGS.base, ...TAGS.extra.slice(0, 2)])].slice(0, platform.tags);
    tags = all.join(' ');
  }
  const text = [hook + (goal === 'offer' ? ' 🎯' : ''), body, cta, tags].filter(Boolean).join('\n');
  const warnings = [];
  if (text.length > platform.limit) warnings.push(`أطول من حد ${platform.label} (${ar(text.length)} من ${ar(platform.limit)} حرف) — قصّره.`);
  if (!input.product) warnings.push('مفيش اسم منتج — البوست هيطلع فيه [اسم المنتج].');
  if (goal === 'offer' && !input.price) warnings.push('عرض من غير سعر — إما تكتب السعر أو تقول إنه في الخاص.');
  if (!input.wa) warnings.push('مفيش رقم واتساب — العميل مش هيعرف يطلب.');
  if (!input.shipping) warnings.push('مفيش مدة توصيل — أكتر سؤال هيتكرر.');
  return { text, hook, body, cta, tags, platform, warnings, count: text.length };
}

export function charInfo(text, platformId) {
  const platform = PLATFORMS.find((p) => p.id === platformId) || PLATFORMS[0];
  const count = (text || '').length;
  return { count, limit: platform.limit, over: count > platform.limit, pct: Math.min(100, Math.round((count / platform.limit) * 100)) };
}

const emojiCount = (s) => (s.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length;

export function moderate(text, customRules = []) {
  const raw = text || '';
  const t = norm(raw);
  const reasons = [];
  let rank = 0;
  const bump = (action, label, why) => {
    reasons.push({ label, action, actionLabel: ACTIONS[action].label, why });
    if (ACTIONS[action].rank > rank) rank = ACTIONS[action].rank;
  };
  for (const rule of MOD_RULES) {
    const hit = rule.patterns.some((p) => new RegExp(p, 'i').test(raw)) || rule.patterns.some((p) => { try { return new RegExp(p).test(t); } catch { return false; } });
    if (hit) bump(rule.action, rule.label, rule.why);
  }
  for (const custom of customRules) {
    if (!custom.word) continue;
    if (t.includes(norm(custom.word))) bump(custom.action || 'flag', `كلمة عندك: ${custom.word}`, 'دي قاعدة أنت ضفتها بنفسك.');
  }
  if (emojiCount(raw) >= 8) bump('flag', 'إيموجي كتير', 'تعليق مليان إيموجي — غالبًا سبام.');
  if ((raw.match(/@/g) || []).length >= 4) bump('hide', 'منشن كتير', 'منشن جماعي — سبام.');
  if (raw.length > 600) bump('flag', 'تعليق طويل جدًا', 'أطول من ٦٠٠ حرف — راجعه قبل ما ترد.');
  const action = rank === 3 ? 'hide' : rank === 2 ? 'escalate' : rank === 1 ? 'flag' : 'allow';
  return { action, actionLabel: ACTIONS[action].label, reasons, score: Math.min(100, rank * 30 + reasons.length * 5) };
}

export function planWeek() {
  return WEEK.map((d) => {
    const p = PLATFORMS.find((x) => x.id === d.platform);
    return { ...d, platformLabel: p.label, best: p.best };
  });
}

export function bestTimes() {
  return PLATFORMS.map((p) => ({ id: p.id, label: p.label, best: p.best, limit: p.limit, tags: p.tags }));
}

import { IDEAS, IMAGE_STYLES, SEASON_IDEAS, VIDEO_SHOTS } from './data.js';

export function ideaBank(product, count = 12) {
    const name = product || 'المنتج';
    const out = [];
    for (const [goal, list] of Object.entries(IDEAS)) {
        for (const idea of list) out.push({ goal, title: idea.replace(/\{product\}/g, name) });
    }
    for (const idea of SEASON_IDEAS) out.push({ goal: 'season', title: idea.replace(/\{product\}/g, name) });
    const labels = { offer: 'عرض', new: 'جديد', tip: 'نصيحة', ask: 'تفاعل', behind: 'خلف الكواليس', proof: 'رأي عميل', season: 'موسمي' };
    return out.slice(0, count).map((i) => ({ ...i, label: labels[i.goal] || i.goal }));
}

export function imagePrompt(product, styleId, seed = 7) {
    const style = IMAGE_STYLES.find((s) => s.id === styleId) || IMAGE_STYLES[0];
    const name = product || 'the product';
    const en = style.en.replace(/\{product\}/g, name);
    const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(en) + '?width=768&height=768&seed=' + seed;
    return { style: style.label, en, url };
}

export function videoScript(product, wa, hook) {
    const name = product || 'المنتج';
    return {
        seconds: 15,
        shots: VIDEO_SHOTS.map((s) => ({ ...s, shot: s.shot.replace(/\{product\}/g, name), text: s.text.replace(/\{wa\}/g, wa || '[رقم الواتساب]') })),
        caption: `${hook || 'شوف الجديد'} — ${name}. اطلب على ${wa || '[رقم الواتساب]'}.`,
    };
}
