import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const port = Number(process.env.PORT || 4319);
const { outputFiles: [script] } = await build({
  entryPoints: ['tests/demo.tsx'], bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' },
});
const routes = new Map([
  ['/', ['text/html', '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Duplicate finder demo</title><link rel="stylesheet" href="/App.css"><body><div id="root"></div><script src="/demo.js"></script></body></html>']],
  ['/App.css', ['text/css', await readFile('public/App.css')]],
  ['/demo.js', ['text/javascript', script.contents]],
]);
createServer((req, res) => {
  const resource = routes.get(req.url);
  if (!resource) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': `${resource[0]}; charset=utf-8` }).end(resource[1]);
}).listen(port, '127.0.0.1', () => console.log(`Demo: http://127.0.0.1:${port}`));
