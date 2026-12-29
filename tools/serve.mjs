// Local development only. Serve Groove's public directory on the loopback interface.
import {createServer} from 'node:http';
import {createReadStream, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname, join, resolve} from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg'
};

export function server() {
  return createServer((req, res) => {
    const stop = (status, extra = {}) => res.writeHead(status, extra).end();
    if (!['HEAD', 'GET'].includes(req.method)) return stop(405, {Allow: 'GET, HEAD'});
    if (req.headers.host !== '127.0.0.1:' + req.socket.localPort) return stop(403);
    const path = req.url.split('?')[0];
    const resource = path === '/' ? '/index.html' : path;
    if (!/^\/(?:assets\/)?[\w-]+\.[\w]+$/.test(resource)) return stop(404);
    const file = join(dist, resource);
    const type = types[extname(file)];
    const info = statSync(file, {throwIfNoEntry: false});
    if (!type || !info?.isFile()) return stop(404);
    const {size} = info;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Accept-Ranges', 'bytes');
    let start = 0, end = size - 1;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      if (range[1]) {
        start = Number(range[1]);
        if (range[2]) end = Math.min(Number(range[2]), end);
      } else {
        start = Math.max(0, size - Number(range[2]));
      }
      if (start > end) return stop(416, {'Content-Range': 'bytes */' + size});
      res.statusCode = 206;
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
    }
    res.setHeader('Content-Length', end - start + 1);
    if (req.method === 'HEAD') return res.end();
    const stream = createReadStream(file, {start, end});
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Choose a port from 1 to 65535.');
  const app = server();
  app.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Port ' + port + ' is busy. Stop the other server or set PORT.' : error.message);
    process.exitCode = 1;
  });
  app.listen(port, '127.0.0.1', () => console.log('Groove is ready at http://127.0.0.1:' + port + '/'));
}
