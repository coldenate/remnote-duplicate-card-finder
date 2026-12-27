import './validate.mjs';
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { zipSync } from 'fflate';

const files = {};
for (const name of ['manifest.json', 'logo.svg', 'logo.png', 'index.html', 'App.css']) {
  files[name] = await readFile(`public/${name}`);
}
// Preserve the README's repository-relative image paths alongside the root plugin icon.
files['public/logo.svg'] = files['logo.svg'];
for (const name of ['LICENSE.txt', 'README.md', 'public/screenshot.png', 'THIRD-PARTY-NOTICES.txt']) {
  files[name] = await readFile(name);
}
for (const name of ['index', 'finder']) {
  const { outputFiles: [bundle] } = await build({
    entryPoints: [`src/widgets/${name}.tsx`],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2020',
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    legalComments: 'inline',
  });
  files[`${name}-sandbox.js`] = bundle.contents;
  // RemNote's template supplies import metadata only in non-iframe entry points.
  files[`${name}.js`] = Buffer.from(`const IMPORT_META=import.meta;\n${bundle.text}`);
}
await writeFile('PluginZip.zip', zipSync(files, { level: 9 }));
console.log('Built PluginZip.zip');
