// يجمع data.js + engine.js + ui.js في index.html واحد يشتغل من غير سيرفر
import { readFileSync, writeFileSync } from 'node:fs';
const strip = (src) => src.split('\n').filter((l) => !/^\s*import\s/.test(l)).join('\n').replace(/^export\s+/gm, '');
const parts = ['app/data.js', 'app/engine.js', 'app/ui.js'].map((f) => strip(readFileSync(new URL(f, import.meta.url), 'utf8')));
const html = readFileSync(new URL('index.template.html', import.meta.url), 'utf8').replace('/*APP_JS*/', parts.join('\n\n'));
writeFileSync(new URL('index.html', import.meta.url), html);
console.log('index.html written:', html.length, 'chars');
