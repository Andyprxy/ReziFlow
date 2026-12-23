import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { once } from 'node:events'
import directory from '../directory.json' with { type: 'json' }

const active = '/cjstudents/portal/'
const directories = Object.keys(directory.residences).map((id) => '/' + id + '/')
const roles = Object.keys(directory.portals)
const pages = [
  '/',
  '/cjstudents/signin/',
  '/cjstudents/signup/',
  ...directories,
  ...directories.flatMap((dir) => roles.map((role) => dir + role + '/')),
]

test('Checked-in directories, clean links, local assets and static project paths', () => {
  execFileSync(process.execPath, ['scripts/directory.js', '--check'])
  for (const page of pages) {
    const html = readFileSync('.' + page + 'index.html', 'utf8')
    const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1])
    for (const link of links) {
      assert(!link.includes('index.html'), page + ' → ' + link)
      const path = new URL(link, 'https://example.org/RezFlow' + page).pathname
      assert(path.startsWith('/RezFlow/'), page + ' → ' + link)
      const local = path.substring('/RezFlow/'.length)
      assert(existsSync(resolve(local + (path.endsWith('/') ? 'index.html' : ''))), page + ' → ' + path)
    }
    if (page === '/')
      assert.deepEqual(
        links.filter((x) => x.endsWith('/')),
        directories.map((d) => '.' + d),
      )
    if (directories.includes(page)) {
      assert.deepEqual(
        links.filter((x) => x.startsWith('./')),
        roles.map((role) => './' + role + '/'),
      )
      assert.equal((html.match(/class="active"/g) || []).length, page === '/cjstudents/' ? 1 : 0)
    }
    if (roles.some((role) => page.endsWith('/' + role + '/')) && page !== active) {
      assert(html.includes('We’re working on this portal'))
      assert(!html.includes('portal.js'))
    }
  }
})

test('All directories resolve on the server, aliases redirect, and only the CJ student portal requires a session', async (t) => {
  const port = 41000 + Math.floor(Math.random() * 5000)
  const origin = 'http://127.0.0.1:' + port
  const env = {
    ...process.env,
    PORT: String(port),
    HOST: '127.0.0.1',
    ORIGIN: origin,
    DATA_DIR: mkdtempSync(join(tmpdir(), 'rezflow-directory-')),
    SMTP_HOST: '',
    TEST_HOOKS: '',
    LEASE_PDF: '',
  }
  const server = spawn(process.execPath, ['server.js'], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => server.kill())
  await once(server.stdout, 'data')
  const get = (path) => fetch(origin + path, { redirect: 'manual' })
  for (const page of pages) {
    const r = await get(page)
    if (page === active) {
      assert.equal(r.status, 303)
      assert.equal(r.headers.get('location'), '/cjstudents/signin/')
      continue
    }
    assert.equal(r.status, 200, page)
    assert.equal(await r.text(), readFileSync('.' + page + 'index.html', 'utf8'))
    for (const path of [page + 'index.html', ...(page === '/' ? [] : [page.slice(0, -1)])]) {
      const alias = await get(path + '?ref=dir')
      assert.equal(alias.status, 303, path)
      assert.equal(alias.headers.get('location'), page + '?ref=dir')
    }
  }
  assert.equal((await get('/cjstudents/api/ready')).status, 200)
  assert.equal((await get('/cjstudents/api/state')).status, 401)
  for (const file of [
    'server.js',
    '.env',
    '.env.example',
    'data/residence.sqlite',
    'cjstudents/lib/store.js',
    'cjstudents/workflows/paths.json',
    'cjstudents/sheets/columns.json',
    'cjstudents/sheets/RezFlow-CJ-Template.xlsx',
    'adowa/signin/',
    'nobody/',
  ]) {
    assert.equal((await get('/' + file)).status, 404, file)
  }
})
