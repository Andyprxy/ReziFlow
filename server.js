import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import directory from './directory.json' with { type: 'json' }
import { check, local, origin } from './cjstudents/lib/store.js'
import { handleCJ, json, signedIn } from './cjstudents/lib/http.js'

const host = process.env.HOST || '127.0.0.1'
if (local && !['127.0.0.1', 'localhost'].includes(host))
  throw Error('Local mail previews require loopback only.')

const pages = new Set(['/', '/cjstudents/signin/', '/cjstudents/signup/'])
for (const residence of Object.keys(directory.residences)) {
  pages.add('/' + residence + '/')
  for (const role of Object.keys(directory.portals)) pages.add('/' + residence + '/' + role + '/')
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

function redirect(res, path) {
  res.writeHead(303, { Location: path })
  res.end()
}

// Paths are limited to known page indexes and the two public asset directories.
function serve(res, path) {
  const type = types[extname(path)]
  check(type, 'Missing file.', 404)
  let file
  try {
    file = readFileSync(new URL('.' + path, import.meta.url))
  } catch {
    check(false, 'Missing file.', 404)
  }
  res.writeHead(200, { 'Content-Type': type })
  res.end(file)
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'private,no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  )
  try {
    check(req.headers.host === new URL(origin).host, 'Unexpected site address.', 400)
    const { pathname: path, search } = new URL(req.url, origin)
    if (req.method === 'GET' || req.method === 'HEAD') {
      const folder = path.replace(/\/index\.html$/, '/').replace(/([^/])$/, '$1/')
      if (pages.has(folder)) {
        if (folder === '/cjstudents/portal/' && !signedIn(req)) return redirect(res, '/cjstudents/signin/')
        if (folder !== path) return redirect(res, folder + search)
        if (folder === '/') res.removeHeader('X-Robots-Tag')
        return serve(res, folder + 'index.html')
      }
      if (/^\/(?:cjstudents\/)?assets\/(?:images\/)?[\w.-]+\.(?:js|css|svg|jpg|png|woff2)$/.test(path))
        return serve(res, path)
    }
    if (/^\/cjstudents\/(?:api|files)\//.test(path)) return await handleCJ(req, res, path)
    check(false, 'Page not found.', 404)
  } catch (err) {
    if (!err.http) console.error('Request failed', err.code || err.name)
    json(
      res,
      { error: err.http ? err.message : 'We couldn’t finish that. Please try again.' },
      err.http || 500,
    )
  }
})
server.listen(Number(process.env.PORT || 3000), host, () => console.log('RezFlow', origin + '/'))
