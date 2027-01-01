/**
 * egressProxy.js
 *
 * A local forward proxy that the automation browser must go through. Playwright's
 * request routing does not see redirect targets, so the private-network check has
 * to happen where every connection is actually opened: here. The host is resolved
 * once, checked, and the connection is made to that exact address (no DNS rebinding).
 */
const http = require('http');
const net = require('net');
const dns = require('dns').promises;
const { isPrivateIp } = require('./urlValidator');

async function resolveAllowed(host, isBlockedIp) {
  const name = String(host).replace(/^\[|\]$/g, '');
  const records = net.isIP(name) ? [{ address: name }] : await dns.lookup(name, { all: true });
  if (!records.length || records.some((r) => isBlockedIp(r.address))) {
    throw new Error(`blocked address for host ${name}`);
  }
  return records[0].address;
}

async function startEgressProxy({ isBlockedIp = isPrivateIp } = {}) {
  const sockets = new Set();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url);
      const address = await resolveAllowed(url.hostname, isBlockedIp);
      const headers = { ...req.headers };
      delete headers['proxy-connection'];
      const upstream = http.request(
        { host: address, port: url.port || 80, path: url.pathname + url.search, method: req.method, headers },
        (up) => { res.writeHead(up.statusCode, up.headers); up.pipe(res); }
      );
      upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
      req.pipe(upstream);
    } catch (err) {
      console.warn(`[Egress] Refused: ${err.message}`);
      res.writeHead(403);
      res.end();
    }
  });

  // HTTPS (and secure WebSockets) arrive as CONNECT tunnels.
  server.on('connect', async (req, client, head) => {
    client.on('error', () => {});
    try {
      // Parsed by hand: URL() drops a default port, which would turn :80 into :443.
      const [, hostname, port] = /^(.*?)(?::(\d+))?$/.exec(req.url);
      const address = await resolveAllowed(hostname, isBlockedIp);
      const upstream = net.connect(Number(port || 443), address, () => {
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (head.length) upstream.write(head);
        upstream.pipe(client);
        client.pipe(upstream);
      });
      sockets.add(upstream);
      upstream.on('error', () => client.destroy());
      upstream.on('close', () => sockets.delete(upstream));
    } catch (err) {
      console.warn(`[Egress] Refused: ${err.message}`);
      client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    }
  });

  server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));

  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((r) => { sockets.forEach((s) => s.destroy()); server.close(r); }),
  };
}

module.exports = { startEgressProxy };
