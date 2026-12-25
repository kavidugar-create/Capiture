import { createServer } from 'node:https'
import { readFileSync, writeFileSync, existsSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { X509Certificate } from 'node:crypto'
import { openAccounts, RequestError } from './accounts.mjs'

process.umask(0o077)
const directory = resolve(process.env.CAPITURE_DATA_DIR || join(homedir(), '.capiture-local'))
const app = resolve(dirname(fileURLToPath(import.meta.url)), '../dist')
const accounts = openAccounts(directory)
const command = process.argv[2] ?? 'serve'
if (command === 'invite') {
  console.log(accounts.invite())
  accounts.close()
} else if (command === 'requests') {
  for (const row of accounts.requests()) console.log(row.alias)
  accounts.close()
} else if (command === 'serve' || command === 'start') {
  if (!existsSync(join(app, 'index.html'))) throw Error('Build the website first with npm run build.')
  const cert = join(directory, 'capiture-server.pem')
  const key = join(directory, 'localhost-key.pem')
  // An expired certificate is replaced; the browser will ask to trust the new one.
  if (!existsSync(cert) || new X509Certificate(readFileSync(cert)).validToDate < new Date()) {
    if (!existsSync(key)) {
      writeFileSync(key, execFileSync('openssl', ['genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:3072'], { stdio: ['ignore', 'pipe', 'ignore'] }), { mode: 0o600, flag: 'wx' })
    }
    const pem = execFileSync('openssl', ['req', '-new', '-x509', '-key', key, '-sha256', '-days', '180',
      '-subj', '/CN=Capiture Local Preview', '-addext', 'subjectAltName=IP:127.0.0.1',
      '-addext', 'basicConstraints=critical,CA:FALSE', '-addext', 'keyUsage=critical,digitalSignature,keyEncipherment',
      '-addext', 'extendedKeyUsage=serverAuth'])
    writeFileSync(cert, pem, { mode: 0o600 })
  }
  const port = Number(process.env.CAPITURE_PORT || 8443)
  const origin = 'https://127.0.0.1:' + port
  const prefix = '/Capiture/'
  const api = prefix + 'account/'
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain' }
  const server = createServer({ cert: readFileSync(cert), key: readFileSync(key), minVersion: 'TLSv1.2' }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    try {
      if (req.headers.host !== new URL(origin).host) throw new RequestError(403, 'Invalid host.')
      const path = new URL(req.url, origin).pathname
      if (path.startsWith(api)) {
        res.setHeader('Content-Type', 'application/json')
        if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') throw new RequestError(403, 'Invalid request.')
        let size = 0
        const parts = []
        for await (const part of req) {
          size += part.length
          if (size > 2 * 1024 * 1024) throw new RequestError(413, 'Save is too large.')
          parts.push(part)
        }
        let input
        try { input = JSON.parse(Buffer.concat(parts).toString()) } catch { throw new RequestError(400, 'Invalid request.') }
        if (!input || Array.isArray(input) || typeof input !== 'object') throw new RequestError(400, 'Invalid request.')
        const cookie = req.headers.cookie?.match(/(?:^|;\s*)__Host-capiture=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1]
        const result = await accounts.handle(path.slice(api.length), input, cookie, req.headers['x-capiture-session'])
        if ('cookie' in result) res.setHeader('Set-Cookie', '__Host-capiture=' + result.cookie + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (result.cookie ? 86400 : 0))
        res.end(JSON.stringify(result.data))
      } else {
        if (req.method !== 'GET' && req.method !== 'HEAD') throw new RequestError(405, 'Method unavailable.')
        if (path === '/' || path === '/Capiture') { res.writeHead(302, { Location: prefix }).end(); return }
        if (!path.startsWith(prefix)) throw new RequestError(404, 'Page unavailable.')
        const file = resolve(app, decodeURIComponent(path.slice(prefix.length)) || 'index.html')
        if (!file.startsWith(app + sep) || !existsSync(file) || !realpathSync(file).startsWith(realpathSync(app) + sep) || !statSync(file).isFile()) throw new RequestError(404, 'File unavailable.')
        res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
        let bytes = readFileSync(file)
        if (file === join(app, 'index.html')) bytes = bytes.toString().replace('<head>', '<head><meta name="capiture-accounts" content="local">')
        res.end(req.method === 'HEAD' ? undefined : bytes)
      }
    } catch (e) {
      res.statusCode = e instanceof RequestError ? e.status : 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: e instanceof RequestError ? e.message : 'The request could not be completed.' }))
    }
  })
  server.requestTimeout = 15000
  server.on('error', err => {
    if (err.code !== 'EADDRINUSE') throw err
    console.error('The local port is already in use. Close the previous server or choose a different CAPITURE_PORT.')
    accounts.close()
    process.exitCode = 1
  })
  server.listen(port, '127.0.0.1', () => {
    console.log('Open ' + origin + prefix + ' on this Mac.')
    if (command === 'start') console.log('Local testing invitation (single use, expires in 24 hours): ' + accounts.invite())
    console.log('Keep this window open while playing. Press Ctrl+C to stop.')
  })
} else { throw Error('Use serve, invite, or requests.') }

