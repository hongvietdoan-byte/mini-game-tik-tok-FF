import http from 'node:http';

const args = new Map(process.argv.slice(2).map((value, index, all) => {
  if (!value.startsWith('--')) return null;
  const [key, raw = 'true'] = value.slice(2).split('=', 2);
  if (raw !== 'true') return [key, raw];
  if (all[index + 1] && !all[index + 1].startsWith('--')) return [key, all[index + 1]];
  return [key, raw];
}).filter(Boolean));
const port = Number(args.get('port'));
const noMetrics = args.has('no-metrics');
const healthDelayMs = Number(args.get('health-delay-ms') ?? 0);

const server = http.createServer((request, response) => {
  if (request.url === '/health') {
    const send = () => {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end('{"ok":true}');
    };
    if (healthDelayMs > 0) setTimeout(send, healthDelayMs);
    else send();
    return;
  }
  if (request.url === '/api/program-window/metrics') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({
      windows: noMetrics ? [] : [{
        windowCode: 'af8cfa5f-31a6-4b64-9c1d-0c3ad2aab011',
        width: 1_080,
        height: 1_920,
        devicePixelRatio: 1,
        updatedAtMs: Date.now(),
      }],
    }));
    return;
  }
  response.writeHead(404);
  response.end();
});

server.listen(port, '127.0.0.1');
process.on('SIGTERM', () => server.close(() => process.exit(0)));
