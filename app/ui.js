// واجهة التطبيق — جافاسكريبت عادي، بتشتغل من غير سيرفر ومن غير أي مكتبة
const $ = (id) => document.getElementById(id);
const S = {
  get() { try { return JSON.parse(localStorage.getItem('t77') || '{}'); } catch { return {}; } },
  set(v) { localStorage.setItem('t77', JSON.stringify(v)); },
};
let biz = S.get();
const fields = ['name', 'product', 'price', 'shipping', 'returns', 'wa'];
const val = (id) => $(id).value;

function saveBiz() {
  fields.forEach((f) => { biz[f] = $(f).value; });
  S.set(biz);
  renderQueue();
}
fields.forEach((f) => {
  const el = $(f);
  el.value = biz[f] || (f === 'shipping' ? '٢-٤ أيام عمل' : f === 'returns' ? '١٤' : '');
  el.addEventListener('input', saveBiz);
});

function tab(name) {
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('on', p.id === 'p-' + name));
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
}
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab)));

const copy = async (text, btn) => {
  try { await navigator.clipboard.writeText(text); btn.textContent = 'اتنسخ ✓'; }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); btn.textContent = 'اتنسخ ✓'; }
  setTimeout(() => { btn.textContent = 'انسخ'; }, 1500);
};
function copyBtn(text) {
  const b = document.createElement('button');
  b.className = 'ghost';
  b.textContent = 'انسخ';
  b.onclick = () => copy(text, b);
  return b;
}

// كاتب
$('write-go').onclick = () => {
  const r = generatePost({
    platform: $('platform').value, goal: $('goal').value, tone: $('tone').value,
    product: val('product'), offer: val('offer'), price: val('price'), shipping: val('shipping'), wa: val('wa'),
  });
  const box = $('write-out');
  box.innerHTML = '';
  const pre = document.createElement('pre'); pre.textContent = r.text; box.appendChild(pre);
  const meta = document.createElement('p'); meta.className = 'meta';
  meta.textContent = `${r.count} حرف من ${r.platform.limit} · ${r.platform.label}`; box.appendChild(meta);
  if (r.warnings.length) { const w = document.createElement('ul'); w.className = 'warn'; r.warnings.forEach((x) => { const li = document.createElement('li'); li.textContent = x; w.appendChild(li); }); box.appendChild(w); }
  const add = document.createElement('button'); add.className = 'primary'; add.textContent = 'ضيفه للخطة';
  add.onclick = () => { const q = S.get(); q.queue = q.queue || []; q.queue.push({ text: r.text, platform: r.platform.label }); S.set(q); renderQueue(); add.textContent = 'اتضاف ✓'; };
  box.appendChild(add);
  box.appendChild(copyBtn(r.text));
};

// ردود
$('reply-go').onclick = () => {
  const pack = replyPack($('comment').value, { product: val('product'), price: val('price'), shipping: val('shipping'), returns: val('returns'), wa: val('wa'), name: '' });
  const box = $('reply-out'); box.innerHTML = '';
  const head = document.createElement('p'); head.className = 'meta';
  head.textContent = `${pack.c.label} · أولوية ${pack.c.priority} · ${pack.c.sla}`; box.appendChild(head);
  const next = document.createElement('p'); next.className = 'key'; next.textContent = pack.note; box.appendChild(next);
  if (pack.c.spam) { const w = document.createElement('p'); w.className = 'danger'; w.textContent = 'متردش — ده سبام أو نصب. أخفيه.'; box.appendChild(w); return; }
  pack.variants.forEach((v) => {
    const d = document.createElement('div'); d.className = 'rep';
    const t = document.createElement('p'); t.className = 'tone'; t.textContent = v.label;
    const p = document.createElement('p'); p.dir = 'auto'; p.textContent = v.text;
    d.append(t, p, copyBtn(v.text)); box.appendChild(d);
  });
};

// مودريشن
$('mod-go').onclick = () => {
  const r = moderate($('modtext').value, (S.get().rules || []));
  const box = $('mod-out'); box.innerHTML = '';
  const h = document.createElement('p'); h.className = 'key';
  h.textContent = `الإجراء: ${r.actionLabel} · درجة الخطر ${r.score} من ١٠٠`; box.appendChild(h);
  if (!r.reasons.length) { const p = document.createElement('p'); p.textContent = 'مفيش حاجة مريبة. سيبه عادي.'; box.appendChild(p); return; }
  const ul = document.createElement('ul'); ul.className = 'warn';
  r.reasons.forEach((x) => { const li = document.createElement('li'); li.textContent = `${x.label} — ${x.why} (${x.actionLabel})`; ul.appendChild(li); });
  box.appendChild(ul);
};

// أفكار
$('ideas-go').onclick = () => {
  const list = ideaBank(val('product'), Number($('ideas-count').value));
  const box = $('ideas-out'); box.innerHTML = '';
  list.forEach((i, n) => {
    const d = document.createElement('div'); d.className = 'row';
    const t = document.createElement('p'); t.textContent = `${n + 1}. [${i.label}] ${i.title}`;
    d.append(t, copyBtn(i.title)); box.appendChild(d);
  });
};

// صور وفيديو
$('img-go').onclick = () => {
  const r = imagePrompt(val('product') || 'product', $('imgstyle').value, Math.floor(Math.random() * 9999));
  const box = $('img-out'); box.innerHTML = '';
  const p = document.createElement('pre'); p.dir = 'ltr'; p.textContent = r.en; box.appendChild(p);
  const a = document.createElement('a'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; a.className = 'btn'; a.textContent = 'افتح الصورة المجانية';
  box.append(a, copyBtn(r.en));
  const note = document.createElement('p'); note.className = 'meta'; note.textContent = 'الصورة بتتولد مجانًا من غير حساب، وفيها لوجو صغير، وصورة واحدة كل ٤٥ ثانية.'; box.appendChild(note);
};
$('video-go').onclick = () => {
  const v = videoScript(val('product'), val('wa'), null);
  const box = $('video-out'); box.innerHTML = '';
  v.shots.forEach((s) => { const p = document.createElement('p'); p.className = 'meta'; p.textContent = `${s.at} — ${s.shot} · على الشاشة: ${s.text}`; box.appendChild(p); });
  const pre = document.createElement('pre'); pre.textContent = v.caption; box.appendChild(pre);
  box.appendChild(copyBtn(v.caption));
};

// خطة
function renderQueue() {
  const q = (S.get().queue || []);
  const box = $('queue'); if (!box) return;
  box.innerHTML = '';
  if (!q.length) { const p = document.createElement('p'); p.className = 'meta'; p.textContent = 'مفيش بوستات في الخطة.'; box.appendChild(p); return; }
  q.forEach((item, i) => {
    const d = document.createElement('div'); d.className = 'row';
    const pre = document.createElement('pre'); pre.textContent = `${i + 1}. [${item.platform}] ${item.text}`;
    const del = document.createElement('button'); del.className = 'ghost'; del.textContent = 'امسح';
    del.onclick = () => { const s = S.get(); s.queue.splice(i, 1); S.set(s); renderQueue(); };
    d.append(pre, copyBtn(item.text), del); box.appendChild(d);
  });
}

// برومت
$('prompt-text').value = PROMPT;
$('prompt-copy').onclick = (e) => copy(PROMPT, e.target);
renderQueue();
tab('ideas');
