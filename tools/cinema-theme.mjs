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
const chibiSource = join(localAssets, 'chibi-clean-back');
const chibiManifest = JSON.parse(readFileSync(join(chibiSource, 'manifest.json'), 'utf8'));
const chibis = chibiManifest.characters.map((character) => {
  const id = basename(character.front, '.png');
  const sourcePath = resolve(localAssets, character.file);
  const relativePath = relative(chibiSource, sourcePath);
  if (!/^[a-zA-Z0-9_-]{1,80}$/u.test(id) || isAbsolute(relativePath) || relativePath === '..'
    || relativePath.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)
    || basename(relativePath) !== `${id}.png`) throw new Error(`Sprite chibi không an toàn: ${id}`);
  if (!existsSync(sourcePath)) throw new Error(`Thiếu sprite chibi: ${sourcePath}`);
  return { id, sourcePath, relativePath };
});
const frontRowIds = [
  'chibi-002-a124', 'chibi-010-dasha', 'chibi-016-iris', 'chibi-018-jota',
  'chibi-021-kapella', 'chibi-025-kla', 'chibi-027-laura', 'chibi-036-moco',
  'chibi-042-olivia', 'chibi-046-paloma', 'chibi-049-ryden', 'chibi-057-tatsuya',
];
const frontRow = frontRowIds.map((id, index) => {
  if (!chibis.some((chibi) => chibi.id === id)) throw new Error(`Thiếu nhân vật hàng trước: ${id}`);
  const sourcePath = join(source, 'front-row', `front-${String(index + 1).padStart(2, '0')}.png`);
  if (!existsSync(sourcePath)) throw new Error(`Thiếu sprite hàng trước: ${sourcePath}`);
  return { id, sourcePath, filename: `front-${String(index + 1).padStart(2, '0')}.png` };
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
const frontRowTarget = join(target, 'assets', 'cinema-front-row');
mkdirSync(frontRowTarget, { recursive: true });
for (const item of frontRow) copyFileSync(item.sourcePath, join(frontRowTarget, item.filename));
const manifest = {
  schemaVersion: 1,
  id: 'ffa-awards',
  name: 'Free Fire Awards',
  description: 'Gói Cinema dùng chibi quay lưng cùng nhân vật Quiz; ảnh hàng trước được tối ưu cục bộ.',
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
    'cinema.frontRowBank': 'assets/cinema-front-row',
  },
  cinemaSprites: chibis.map(({ id }) => id),
  fonts: [],
  assets: {},
};
writeFileSync(join(target, 'theme.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Theme ffa-awards đã được tạo tại ${target}; ảnh chỉ được sao chép cục bộ, không thuộc Git.`);
