import { createServer } from 'node:http'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const port = Number(process.env.PORT || 4196)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
}
// Only expose the exported site. Cache compressed text at startup, as a static host would.
const files = new Map()
function index(dir) {
  for (const file of readdirSync(join('out', dir), { withFileTypes: true })) {
    const name = join(dir, file.name)
    if (file.isDirectory()) {
      index(name)
      continue
    }
    if (!file.isFile()) continue
    const body = readFileSync(join('out', name))
    const type = types[extname(name)] || 'application/octet-stream'
    const encodings = { identity: body }
    if (type.startsWith('text/') && body.length > 512) {
      encodings.br = brotliCompressSync(body)
      encodings.gzip = gzipSync(body)
    }
    files.set('/' + name.split('\\').join('/'), { type, encodings })
  }
}
index('')
createServer((req, res) => {
  const path = req.url.split('?')[0]
  const selected = files.get(path === '/' ? '/index.html' : path)
  const { type, encodings } = selected || files.get('/404.html')
  const accept = req.headers['accept-encoding'] || ''
  const method =
    encodings.br && accept.includes('br')
      ? 'br'
      : encodings.gzip && accept.includes('gzip')
        ? 'gzip'
        : 'identity'
  const body = encodings[method]
  if (method !== 'identity') res.setHeader('Content-Encoding', method)
  res.writeHead(selected ? 200 : 404, {
    'Content-Type': type,
    'Content-Length': body.length,
    Vary: 'Accept-Encoding',
    'Cache-Control': path.startsWith('/_next/static/')
      ? 'public,max-age=31536000,immutable'
      : path.startsWith('/assets/')
        ? 'public,max-age=86400'
        : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(req.method === 'HEAD' ? undefined : body)
}).listen(port, '127.0.0.1', () => console.log(`Vyro One at http://127.0.0.1:${port}/`))
