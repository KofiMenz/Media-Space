// Downloads real billboard photos from Unsplash into public/boards/
// Usage: node scripts/download-images.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SLUGS = [
  '1C1IpmFa_g8', 'dl43xjlt4BI', 'tMAPg8nDtFU', 'pHMNRYy6TQk', 'jd-ts66bqcY',
  'HS5XEwndvsM', 'U5ulBg_DeLI', 'r2Pmvr_7Dec', 'Tavh8gKJQB4', '4ph6hXppgpQ',
  '6VBVp-V0txQ', 'wvyUPUPvYoI', 'csDVMvtsS50', 'jKgqH9IczVM', 'ARUMVNDtH5U',
  '_9dSF0Hwitw', 'Dnkr_lmdKi8', 'gLU8GZpHtRA', 'psEW2WyIS0g', '8KLIipGfYo4',
];

const OUT = path.resolve('public/boards');
await mkdir(OUT, { recursive: true });

for (let i = 0; i < SLUGS.length; i++) {
  const slug = SLUGS[i];
  const name = `${String(i + 1).padStart(2, '0')}.jpg`;
  try {
    // Resolve the /download redirect to the images.unsplash.com CDN URL
    const head = await fetch(`https://unsplash.com/photos/${slug}/download?force=true`, { redirect: 'manual' });
    const loc = head.headers.get('location');
    if (!loc || !loc.includes('images.unsplash.com')) throw new Error(`bad redirect: ${loc}`);
    const cdn = loc.replace(/([?&])ixid=[^&]*/g, '$1').replace(/([?&])ixlib=[^&]*/g, '$1')
      + (loc.includes('?') ? '&' : '?') + 'auto=format&fit=crop&w=1400&q=80&fm=jpg';
    const res = await fetch(cdn);
    if (!res.ok) throw new Error(`cdn ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(path.join(OUT, name), buf);
    console.log(`${name}  ${(buf.length / 1024).toFixed(0)} KB  ${slug}`);
  } catch (e) {
    console.error(`FAIL ${name} ${slug}: ${e.message}`);
  }
}
console.log('done');
