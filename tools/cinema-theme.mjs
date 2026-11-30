import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const force = args.includes('--force');
const outputAt = args.find((value) => value.startsWith('--out='))?.slice('--out='.length);
const destination = resolve(repo, outputAt ?? 'data/themes');
const target = join(destination, 'ffa-awards');
function findLocalAssetRoot() {
  if (process.env.CINEMA_ASSETS_DIR) return resolve(process.env.CINEMA_ASSETS_DIR);
  let current = repo;
  while (true) {
    try {
      if (statSync(join(current, '.git')).isDirectory()) return join(current, 'assets-local');
    } catch { /* Worktree .git is a file; the shared checkout is an ancestor. */ }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return join(repo, 'assets-local');
}
const localAssets = findLocalAssetRoot();
const source = join(localAssets, 'cinema-ffa');
const chibiSource = join(localAssets, 'chibi');
const chibiManifest = JSON.parse(readFileSync(join(chibiSource, 'manifest.json'), 'utf8'));
const chibis = chibiManifest.characters.map((character) => {
  const id = character.id;
  const sourcePath = resolve(localAssets, character.file);
  const relativePath = relative(chibiSource, sourcePath);
  if (!/^[a-zA-Z0-9_-]{1,80}$/u.test(id) || isAbsolute(relativePath) || relativePath === '..'
    || relativePath.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)
    || basename(relativePath) !== `${id}.png`) throw new Error(`Sprite chibi không an toàn: ${id}`);
  if (!existsSync(sourcePath)) throw new Error(`Thiếu sprite chibi: ${sourcePath}`);
  return { id, sourcePath, relativePath };
});
const files = [
  ['logo-ffa-tach-nen.png', join(source, 'logo-ffa-tach-nen.png'), 'assets/logo.png'],
  ['nen-lua-vang-3840x2160.png', join(source, 'nguon', 'nen-lua-vang-3840x2160.png'), 'assets/waiting.png'],
];

for (const [, path] of files) {
  if (!existsSync(path)) throw new Error(`Thiếu asset Cinema: ${path}`);
}
if (existsSync(target) && !force) throw new Error(`Gói ${target} đã tồn tại. Dùng --force nếu muốn ghi đè.`);

mkdirSync(join(target, 'assets'), { recursive: true });
for (const [, sourcePath, relativePath] of files) {
  const output = join(target, relativePath);
  mkdirSync(dirname(output), { recursive: true });
  copyFileSync(sourcePath, output);
}
const chibiTarget = join(target, 'assets', 'chibi');
mkdirSync(chibiTarget, { recursive: true });
for (const chibi of chibis) copyFileSync(chibi.sourcePath, join(chibiTarget, `${chibi.id}.png`));
const manifest = {
  schemaVersion: 1,
  id: 'ffa-awards',
  name: 'Free Fire Awards',
  description: 'Gói Cinema: logo và nền chờ cục bộ; bố cục luôn do ứng dụng cố định.',
  tokens: { gold: '#E5BD65', ink: '#090806', 'font-display': 'Georgia, "Times New Roman", serif' },
  cinemaTokens: {
    'cinema.background': '#090806',
    'cinema.screen': 'radial-gradient(ellipse at 50% 105%, #79541c, #241a0e 52%, #0a0907)',
    'cinema.frame': 'linear-gradient(105deg, #825315, #ffe9a4 21%, #9b681d 49%, #f9db88 72%, #7e4f15)',
    'cinema.floor': 'linear-gradient(180deg, #22170a, #100d09 38%, #090908)',
    'cinema.lighting': 'rgba(0, 0, 0, .48)',
    'cinema.crowd': '#d4a644',
    'cinema.text': '#f8f0da',
    'cinema.gold': '#f2cc73',
  },
  cinemaAssets: {
    'cinema.logo': 'assets/logo.png',
    'cinema.waitingBackground': 'assets/waiting.png',
    'cinema.chibiBank': 'assets/chibi',
  },
  cinemaSprites: chibis.map(({ id }) => id),
  fonts: [],
  assets: {},
};
writeFileSync(join(target, 'theme.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Theme ffa-awards đã được tạo tại ${target}; ảnh chỉ được sao chép cục bộ, không thuộc Git.`);
