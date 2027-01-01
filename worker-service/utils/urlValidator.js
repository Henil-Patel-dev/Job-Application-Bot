const dns = require('dns').promises;
const net = require('net');

// Everything that is not ordinary public unicast. IPv4 rules also match the
// IPv4-mapped IPv6 form (::ffff:a.b.c.d, in either notation).
const BLOCKED = new net.BlockList();
for (const [addr, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3],
]) BLOCKED.addSubnet(addr, bits, 'ipv4');
BLOCKED.addAddress('::', 'ipv6');
BLOCKED.addAddress('::1', 'ipv6');
for (const [addr, bits] of [['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96]]) {
  BLOCKED.addSubnet(addr, bits, 'ipv6');
}

function isPrivateIp(ip) {
  const family = net.isIP(String(ip || ''));
  if (!family) return true;
  return BLOCKED.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}

function isSafeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  if (net.isIP(host) && isPrivateIp(host)) return false;
  return true;
}

async function assertSafeExternalUrl(rawUrl) {
  if (!isSafeExternalUrl(rawUrl)) {
    throw new Error('Unsafe or non-HTTPS URL rejected');
  }
  const hostname = new URL(rawUrl.trim()).hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostname)) return rawUrl.trim();
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('URL resolves to a private or loopback IP');
  }
  return rawUrl.trim();
}

module.exports = { isPrivateIp, isSafeExternalUrl, assertSafeExternalUrl };
