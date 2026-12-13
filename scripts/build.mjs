import { mkdir, readFile, readdir, writeFile, cp, rm } from 'node:fs/promises';
import { resolve, relative, join } from 'node:path';
import { build } from 'esbuild';
import { publicPage } from './layout.mjs';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist');
if (relative(root, output) !== 'dist') throw new Error('Unexpected build directory');
await rm(output, { recursive: true, force: true });
await mkdir(join(output, 'server'), { recursive: true });
await mkdir(join(output, '.openai'), { recursive: true });
await cp(join(root, 'public'), join(output, 'client'), {
  recursive: true,
  filter: path => !path.endsWith('.html') && !path.endsWith('.docx') && !path.endsWith('reading-desk.png'),
});

const pages = {};
for (const filename of await readdir(join(root, 'public'))) {
  if (filename.endsWith('.html')) {
    const html = await readFile(join(root, 'public', filename), 'utf8');
    pages[`/${filename}`] = filename === 'admin.html' ? html : publicPage(html, filename.slice(0, -5));
  }
}
await build({
  entryPoints: [join(root, 'worker/index.js')],
  outfile: join(output, 'server/index.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  define: { __SITE_PAGES__: JSON.stringify(pages) },
});
await cp(join(root, '.openai/hosting.json'), join(output, '.openai/hosting.json'));
await cp(join(root, 'drizzle'), join(output, '.openai/drizzle'), { recursive: true });
const workerConfig = {
  name: 'shuihai-foundation',
  main: 'index.js',
  compatibility_date: '2026-12-01',
  assets: { directory: '../client', binding: 'ASSETS', run_worker_first: true },
  d1_databases: [{ binding: 'DB', database_name: 'shuihai-local', database_id: '00000000-0000-4000-8000-000000000000', migrations_dir: '../.openai/drizzle' }],
  r2_buckets: [{ binding: 'BUCKET', bucket_name: 'shuihai-local-files' }],
};
await writeFile(join(output, 'server/wrangler.json'), JSON.stringify(workerConfig, null, 2));
// Keep preview-generated middleware outside the deployable build directory.
await mkdir(join(root, '.sites-runtime'), { recursive: true });
await writeFile(join(root, '.sites-runtime/wrangler.json'), JSON.stringify({
  ...workerConfig,
  main: '../dist/server/index.js',
  d1_databases: workerConfig.d1_databases.map(database => ({ ...database, migrations_dir: '../drizzle' })),
  assets: { ...workerConfig.assets, directory: '../dist/client' },
}, null, 2));
console.log('Built website, personnel administration and database migrations.');
