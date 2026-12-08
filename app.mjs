import { open, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { diff } from './audit.mjs';

const MAX_SIZE = 128 * 1024;
const raw = new Map([
  ['/', ['web/index.html', 'text/html']], ['/style.css', ['web/style.css', 'text/css']],
  ['/app.js', ['web/app.js', 'text/javascript']], ['/audit.mjs', ['audit.mjs', 'text/javascript']],
  ['/fixtures/baseline.html', ['fixtures/baseline.html', 'text/html']],
  ['/fixtures/candidate.html', ['fixtures/candidate.html', 'text/html']],
  ['/fixtures/component.css', ['fixtures/component.css', 'text/css']],
]);

function serve(port) {
  const router = createServer(async (request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    const asset = raw.get(pathname);
    if (!asset || request.method !== 'GET') {
      response.writeHead(asset ? 405 : 404).end();
      return;
    }
    try {
      const content = await readFile(new URL(asset[0], import.meta.url));
      response.writeHead(200, { 'Content-Type': asset[1] + '; charset=utf-8', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'self'; base-uri 'none'" });
      response.end(content);
    } catch {
      response.writeHead(500).end();
    }
  });
  router.listen(port, '127.0.0.1', () => console.log('AccessTrack is available at http://127.0.0.1:' + port + '/'));
}

async function explain(file) {
  const source = await open(file);
  try {
    const info = await source.stat();
    if (!info.isFile() || info.size > MAX_SIZE) throw new Error('Choose a capture JSON file up to 128 KiB.');
    const stream = source.createReadStream({ start: 0, end: MAX_SIZE, autoClose: false });
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const data = Buffer.concat(chunks);
    if (data.length > MAX_SIZE) throw new Error('The capture exceeds 128 KiB.');
    const { baseline, candidate } = JSON.parse(data.toString('utf8'));
    console.log(JSON.stringify(diff(baseline, candidate), null, 2));
  } finally {
    await source.close();
  }
}

async function main(args) {
  if (args.length <= 2 && args[0] === 'serve') {
    const port = Number(args[1] ?? '8210');
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Choose a port from 1 to 65535.');
    serve(port);
  } else if (args.length === 2 && args[0] === 'diff') {
    await explain(args[1]);
  } else {
    throw new Error('Use serve [PORT] or diff capture.json.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => { console.error('AccessTrack: ' + error.message); process.exitCode = 1; });
}
