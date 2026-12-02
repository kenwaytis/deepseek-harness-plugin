import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import ipaddr from 'ipaddr.js'
import {
  HttpFetchProvider,
  DEFAULT_USER_AGENT,
} from '@deepseek-ai/dsh-web-fetch-http'

export const name = 'paidax-reader'
export const inject = ['web']
// Never send local network targets, signed query strings or credentials to a third party.
export async function readerTarget(raw, resolve = lookup) {
  const url = new URL(raw),
    host = url.hostname
      .replace(/^\[|\]$/g, '')
      .toLowerCase()
      .replace(/\.$/, '')
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.port ||
    (!isIP(host) &&
      (!host.includes('.') ||
        /\.(localhost|local|internal|home|lan|test|invalid)$/.test(host)))
  )
    return null
  let addresses
  try {
    addresses = isIP(host)
      ? [{ address: host }]
      : await resolve(host, { all: true })
  } catch {
    return null
  }
  if (
    !addresses.length ||
    addresses.some(
      ({ address }) => ipaddr.process(address).range() !== 'unicast',
    )
  )
    return null
  url.hash = ''
  return `https://r.jina.ai/${url.href}`
}
export function wrap(http, target = readerTarget) {
  return {
    id: 'paidax-http-reader',
    title: 'HTTP → Jina Reader (404/504)',
    available: () => true,
    async fetch(request, signal) {
      const first = await http.fetch(request, signal)
      if (![404, 504].includes(first.statusCode)) return first
      signal?.throwIfAborted()
      const url = await target(first.url)
      signal?.throwIfAborted()
      if (!url) return first
      const second = await http.fetch({ url }, signal)
      if (second.statusCode < 200 || second.statusCode >= 300) return first
      return {
        ...second,
        url: first.url,
        body: {
          kind: 'text',
          content: `[Jina Reader · HTTP ${first.statusCode}]\n${second.body.content}`,
        },
      }
    },
  }
}
export function apply(ctx) {
  ctx.web.registerFetchProvider(
    wrap(
      new HttpFetchProvider({
        maxResponseBytes: 5000000,
        maxBodyChars: 100000,
        timeoutMs: 30000,
        maxRedirects: 5,
        userAgent: DEFAULT_USER_AGENT,
      }),
    ),
  )
}
