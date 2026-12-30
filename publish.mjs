#!/usr/bin/env node
// ينشر البوستات اللي في queue.json على صفحة فيسبوك، ويعلّم كل بوست اتنشر.
// محتاج متغيرين في البيئة: FB_PAGE_ID و FB_PAGE_TOKEN
// الاستخدام: node publish.mjs [--dry]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = new URL('./queue.json', import.meta.url);
const dry = process.argv.includes('--dry');
const pageId = process.env.FB_PAGE_ID;
const token = process.env.FB_PAGE_TOKEN;

if (!existsSync(FILE)) {
  console.error('مفيش queue.json — اعمل ملف فيه مصفوفة بوستات: [{"text":"...","platform":"facebook"}]');
  process.exit(1);
}
const queue = JSON.parse(readFileSync(FILE, 'utf8'));
const now = Date.now();
const due = queue.filter((p) => !p.postedAt && (!p.scheduledAt || Date.parse(p.scheduledAt) <= now));

if (!due.length) { console.log('مفيش بوستات مستحقة النشر.'); process.exit(0); }
if (!pageId || !token) {
  console.log(`محتاج FB_PAGE_ID و FB_PAGE_TOKEN. فيه ${due.length} بوست مستحق.`);
  process.exit(dry ? 0 : 1);
}

for (const post of due) {
  if (post.platform && post.platform !== 'facebook') {
    console.log(`تخطي: ${post.platform} — السكريبت بينشر فيسبوك بس حاليًا.`);
    continue;
  }
  if (dry) { console.log('تجربة (مش هنشر):', post.text.slice(0, 60)); continue; }
  const body = new URLSearchParams({ message: post.text, access_token: token });
  const res = await fetch(`https://graph.facebook.com/v21.0/${pageId}/feed`, { method: 'POST', body });
  const json = await res.json();
  if (json.id) {
    post.postedAt = new Date().toISOString();
    post.postId = json.id;
    console.log('اتنشر:', json.id);
  } else {
    post.error = JSON.stringify(json);
    console.error('فشل النشر:', json);
  }
}
writeFileSync(FILE, JSON.stringify(queue, null, 2));
