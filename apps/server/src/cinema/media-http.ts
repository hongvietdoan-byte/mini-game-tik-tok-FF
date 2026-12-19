import { lookup as dnsLookup } from 'node:dns/promises';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import { isIP, type LookupFunction } from 'node:net';
import { request as httpsRequest } from 'node:https';
import { CinemaMediaError } from './media-library';

export type ResolvedAddress = { address: string; family: 4 | 6 };
export type Resolver = (hostname: string) => Promise<ResolvedAddress[]>;

function ipv4Number(address: string): number | null {
  if (isIP(address) !== 4) return null;
  return address.split('.').reduce((value, octet) => (value * 256 + Number(octet)) >>> 0, 0);
}

function ipv4In(address: number, base: string, prefix: number): boolean {
  const network = ipv4Number(base)!;
  return (address >>> (32 - prefix)) === (network >>> (32 - prefix));
}

function ipv6Groups(address: string): number[] | null {
  let value = address.toLowerCase().split('%')[0]!;
  if (value.includes('.')) {
    const splitAt = value.lastIndexOf(':');
    const ipv4 = ipv4Number(value.slice(splitAt + 1));
    if (ipv4 === null) return null;
    value = `${value.slice(0, splitAt)}:${(ipv4 >>> 16).toString(16)}:${(ipv4 & 0xffff).toString(16)}`;
  }
  const halves = value.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':').map((part) => Number.parseInt(part, 16)) : [];
  const right = halves[1] ? halves[1].split(':').map((part) => Number.parseInt(part, 16)) : [];
  if ([...left, ...right].some((part) => !Number.isInteger(part) || part < 0 || part > 0xffff)) return null;
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  return [...left, ...Array(missing).fill(0), ...right];
}

/** Public-only address policy used for every initial request and redirect. */
export function isPublicAddress(address: string, family: number): boolean {
  if (family === 4) {
    const value = ipv4Number(address);
    if (value === null) return false;
    const denied: [string, number][] = [
      ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
      ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
      ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
    ];
    return !denied.some(([base, prefix]) => ipv4In(value, base, prefix));
  }
  if (family !== 6) return false;
  const groups = ipv6Groups(address);
  if (!groups) return false;
  const globalUnicast = (groups[0]! & 0xe000) === 0x2000;
  const documentation = groups[0] === 0x2001 && groups[1] === 0x0db8;
  const special2001 = groups[0] === 0x2001 && groups[1]! <= 0x01ff;
  const sixToFour = groups[0] === 0x2002;
  const reservedDocumentation = groups[0] === 0x3fff && (groups[1]! & 0xf000) === 0;
  return globalUnicast && !documentation && !special2001 && !sixToFour && !reservedDocumentation;
}

export async function resolvePublicHost(hostname: string): Promise<ResolvedAddress[]> {
  const literalFamily = isIP(hostname);
  if (literalFamily) return [{ address: hostname, family: literalFamily as 4 | 6 }];
  return (await dnsLookup(hostname, { all: true, verbatim: true }))
    .map(({ address, family }) => ({ address, family: family as 4 | 6 }));
}

export async function openPinnedHttpRequest(url: URL, options: {
  resolver?: Resolver;
  allowPrivateAddressesInTests?: boolean;
  idleTimeoutMs?: number;
  headers?: Record<string, string>;
  range?: string;
  signal?: AbortSignal;
} = {}): Promise<IncomingMessage> {
  const hostname = url.hostname.replace(/^\[|\]$/gu, '');
  const addresses = await (options.resolver ?? resolvePublicHost)(hostname);
  if (!addresses.length || (!options.allowPrivateAddressesInTests && addresses.some(({ address, family }) => !isPublicAddress(address, family))))
    throw new CinemaMediaError('Địa chỉ liên kết không được phép.', 422, 'CINEMA_MEDIA_LINK_INVALID');
  const target = addresses[0]!;
  const lookup = ((lookupHostname: string, lookupOptions: { all?: boolean }, callback: (...args: unknown[]) => void) => {
    if (lookupHostname.replace(/^\[|\]$/gu, '') !== hostname) return callback(new Error('Unexpected hostname'));
    if (lookupOptions?.all) return callback(null, [target]);
    return callback(null, target.address, target.family);
  }) as LookupFunction;
  return new Promise((resolve, reject) => {
    const requester = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const request = requester(url, {
      method: 'GET',
      headers: { accept: 'video/mp4, video/webm, application/octet-stream', ...options.headers,
        ...(options.range ? { range: options.range } : {}) },
      agent: false,
      lookup,
      signal: options.signal,
    }, resolve);
    request.setTimeout(options.idleTimeoutMs ?? 30_000, () => request.destroy(new CinemaMediaError('Tải video bị gián đoạn do quá 30 giây không có dữ liệu.', 408, 'CINEMA_MEDIA_LINK_TIMEOUT')));
    request.once('error', reject);
    request.end();
  });
}
