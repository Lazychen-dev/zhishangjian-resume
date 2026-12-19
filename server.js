import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import { handleAgent } from './agent/bridge.js'

// Only the compiled client and the explicit assets below are served on loopback.
if (process.argv.includes('--watch')) {
  const watcher = await build({ build: { watch: {} } })
  await new Promise((resolve, reject) => {
    watcher.on('event', (event) => {
      if (event.code === 'END') resolve()
      if (event.code === 'ERROR') reject(event.error)
    })
  })
} else {
  await build()
}

const port = Number(process.env.PORT || 5173)
let address
const assets = new Set([
  'index.html',
  'style.css',
  'paper.css',
  'dist/app.js',
  'mark.svg',
  'portrait.svg',
  'scenery.svg',
])
const types = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml',
}
let busy = false

async function printResume(resume) {
  const browser = await chromium
    .launch({ channel: 'chrome', headless: true })
    .catch(() => chromium.launch({ headless: true }))
  try {
    const page = await browser.newPage()
    await page.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(address + '/')
        ? route.continue()
        : route.abort(),
    )
    await page.goto(address + '/editor?print', { waitUntil: 'load', timeout: 12000 })
    await page.evaluate(async (data) => {
      window.renderForPrint(data)
      await Promise.all(Array.from(document.images, (img) => img.decode().catch(() => {})))
      await document.fonts.ready
    }, resume)
    return await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, tagged: true })
  } finally {
    await browser.close()
  }
}

const server = createServer(async (req, res) => {
  try {
    const path = req.url.split('?')[0]
    if (path.startsWith('/agent/') || path === '/mcp') {
      return await handleAgent(req, res, path, address)
    }
    if (req.method === 'POST' && path === '/pdf') {
      if (
        ![address, address.replace('127.0.0.1', 'localhost')].includes(req.headers.origin) ||
        req.headers['content-type'] !== 'application/json'
      )
        return res.writeHead(403).end()
      if (busy) return res.writeHead(429).end()
      const chunks = []
      let length = 0
      for await (const chunk of req) {
        length += chunk.length
        if (length > 4000000) return res.writeHead(413).end()
        chunks.push(chunk)
      }
      busy = true
      try {
        const pdf = await printResume(JSON.parse(Buffer.concat(chunks).toString()))
        return res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' }).end(pdf)
      } finally {
        busy = false
      }
    }
    const file = ['/', '/editor'].includes(path) ? 'index.html' : path.slice(1)
    if (req.method !== 'GET' || !assets.has(file)) return res.writeHead(404).end()
    const data = await readFile(fileURLToPath(new URL(file, import.meta.url)))
    res
      .writeHead(200, { 'Content-Type': types[file.split('.').pop()], 'Cache-Control': 'no-cache' })
      .end(data)
  } catch (error) {
    console.error('Request failed:', error.name)
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
})
server.listen(port, '127.0.0.1', () => {
  address = 'http://127.0.0.1:' + server.address().port
  console.log('纸上见已启动 ' + address)
})
