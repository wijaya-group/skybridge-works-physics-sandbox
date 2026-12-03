// Caps check for SKYBRIDGE WORKS: every cap from RULES.txt, one by one,
// printed PASS/FAIL with the measured value. Exits 1 on any failure.
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = '/home/hatch/workspace/makefun/physics-sandbox-20261129';
const GAME = join(REPO, 'game');
const SHOTS = join(REPO, 'screenshots');
let failures = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  if (!ok) failures += 1;
};

// game/: plain files only, <=993 files+dirs, <=48 MiB, paths <=1000 bytes.
let entries = 0;
let bytes = 0;
let nonPlain = [];
const stack = [''];
while (stack.length > 0) {
  const rel = stack.pop();
  const abs = rel === '' ? GAME : join(GAME, rel);
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    const p = rel === '' ? e.name : `${rel}/${e.name}`;
    entries += 1;
    if (Buffer.byteLength(p) > 1000) nonPlain.push(`long path: ${p}`);
    const st = statSync(join(GAME, p));
    if (st.isDirectory()) stack.push(p);
    else if (st.isFile()) bytes += st.size;
    else nonPlain.push(`not a plain file: ${p}`);
  }
}
check('game entries <=993', entries <= 993, `${entries} entries`);
check('game bytes <=48 MiB', bytes <= 48 * 1024 * 1024, `${bytes} bytes`);
check('game plain files only, paths <=1000B', nonPlain.length === 0, nonPlain.join('; ') || 'ok');
check('game/index.html <=1 MiB', statSync(join(GAME, 'index.html')).size <= 1024 * 1024, `${statSync(join(GAME, 'index.html')).size} bytes`);

// screenshots/: 3-4 images, each <=256 KiB, long side <=1280, short >=480.
const files = readdirSync(SHOTS).filter((f) => !f.startsWith('.')).sort();
check('screenshots count 3-4', files.length >= 3 && files.length <= 4, `${files.length}: ${files.join(', ')}`);
for (const f of files) {
  const p = join(SHOTS, f);
  const size = statSync(p).size;
  const buf = readFileSync(p);
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50;
  // JPEG dimensions from the SOF0 marker.
  let w = 0;
  let h = 0;
  if (isJpeg) {
    let i = 2;
    while (i < buf.length - 1) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        h = (buf[i + 5] << 8) | buf[i + 6];
        w = (buf[i + 7] << 8) | buf[i + 8];
        break;
      }
      const len = (buf[i + 2] << 8) | buf[i + 3];
      i += 2 + len;
    }
  }
  check(`screenshots/${f} <=256 KiB`, size <= 262144, `${size} bytes`);
  check(`screenshots/${f} JPEG/PNG`, isJpeg || isPng, isJpeg ? 'JPEG' : isPng ? 'PNG' : 'unknown');
  check(`screenshots/${f} long side <=1280`, Math.max(w, h) <= 1280, `${w}x${h}`);
  check(`screenshots/${f} short side >=480`, Math.min(w, h) >= 480, `${w}x${h}`);
  check(`screenshots/${f} name valid`, /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(f), f);
}

// No network requests in the game: no http/https/ws URLs in game files.
const srcFiles = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html|json)$/.test(e.name)) srcFiles.push(p);
  }
};
walk(GAME);
let netRefs = [];
for (const f of srcFiles) {
  const text = readFileSync(f, 'utf8');
  // Strip comments: a URL in a license header is not a request.
  const code = text
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
  const hits = code.match(/https?:\/\/[^\s"'`]+|wss?:\/\/[^\s"'`]+|fetch\s*\(|XMLHttpRequest|new\s+WebSocket\s*\(/g);
  if (hits) netRefs.push(`${f}: ${hits.join(', ')}`);
}
check('game has no network URLs', netRefs.length === 0, netRefs.join('; ') || 'none found');

console.log(failures === 0 ? 'ALL CAPS PASS' : `${failures} CAP(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
