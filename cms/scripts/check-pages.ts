// Snapshot check of the public pages ("golden master"): renders every page and JSON answer a
// visitor gets from fixed test data (scripts/pages/fixture.ts) and compares it with the stored
// snapshot in scripts/pages/snapshots/. A refactoring must not change a single byte of them.
//
//   cd cms && npm run test:pages              compare (exit code 1 on any difference)
//   cd cms && npm run test:pages -- --update  write the snapshots anew (after an intended change;
//                                             read the diff before committing it)
//
// Runs against a TEMPORARY database like the access checks (scripts/access/context.ts) and calls
// the route handlers directly, so no server is needed.
import fs from 'fs'
import path from 'path'

import { createContext, finish } from './access/context'
import { PAGE_REQUESTS } from './pages/requests'
import { seedFixture } from './pages/fixture'

const SNAPSHOT_DIR = path.join(process.cwd(), 'scripts', 'pages', 'snapshots')
const update = process.argv.includes('--update')

// Today as the pages write it: "2026-12-20" and "20 December 2026", in Vienna and in UTC
const TODAY_PATTERN = new RegExp(
  [...new Set(['Europe/Vienna', 'UTC'])]
    .flatMap((timeZone) => [
      new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date()),
      new Intl.DateTimeFormat('en-GB', { timeZone, dateStyle: 'long' }).format(new Date()),
    ])
    .join('|'),
  'g',
)

// What changes between two runs without anybody changing the code
function normalize(text: string): string {
  // Ids of array rows (gallery, prints …) are random: numbered in the order they appear
  const rowIds = new Map<string, string>()

  return (
    text
      .replace(/\b[0-9a-f]{24}\b/g, (id) => {
        if (!rowIds.has(id)) {
          rowIds.set(id, `ROW-${rowIds.size + 1}`)
        }

        return rowIds.get(id)!
      })
      // The asset version (commit or server start, src/web/render-template.ts)
      .replace(/\?v=[a-z0-9]+/g, '?v=VERSION')
      .replace(/\/(css|js)\/v-[a-z0-9]+\//g, '/$1/v-VERSION/')
      // createdAt / updatedAt (sitemap lastmod, JSON answers)
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, 'TIMESTAMP')
      // The day of the run: the test data is created today ("Last updated …", sitemap lastmod)
      .replace(TODAY_PATTERN, 'TODAY')
  )
}

async function describe(response: Response): Promise<string> {
  const headers = ['content-type', 'cache-control', 'location', 'content-security-policy']
    .map((name) => [name, response.headers.get(name)] as const)
    .filter(([, value]) => value !== null)
    .map(([name, value]) => `${name}: ${value}`)
  const body = await response.text()
  const type = response.headers.get('content-type') || ''
  const shown = type.includes('application/json') ? JSON.stringify(JSON.parse(body), null, 2) : body

  return normalize([`status: ${response.status}`, ...headers, '', shown].join('\n')) + '\n'
}

async function run() {
  const t = await createContext()
  const fixture = await seedFixture(t)

  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true })

  // Differences of an earlier run
  for (const old of fs.readdirSync(path.dirname(SNAPSHOT_DIR))) {
    if (old.startsWith('actual-')) {
      fs.rmSync(path.join(path.dirname(SNAPSHOT_DIR), old))
    }
  }

  const seen = new Set<string>()

  console.log(update ? 'Writing page snapshots' : 'Page snapshots')

  for (const request of PAGE_REQUESTS) {
    const file = path.join(SNAPSHOT_DIR, request.name + '.snap')
    const actual = await describe(await request.run(t, fixture))

    seen.add(path.basename(file))

    if (update) {
      fs.writeFileSync(file, actual)
      console.log('  ✎ ' + request.name)
      continue
    }

    const expected = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null

    if (expected === actual) {
      t.check(request.name, true)
    } else {
      const actualFile = path.join(SNAPSHOT_DIR, '..', 'actual-' + request.name + '.snap')

      fs.writeFileSync(actualFile, actual)
      t.check(request.name, false, expected === null ? 'no snapshot yet' : 'differs: ' + actualFile)
    }
  }

  // Snapshots of requests that no longer exist
  for (const stored of fs.readdirSync(SNAPSHOT_DIR)) {
    if (!seen.has(stored)) {
      if (update) {
        fs.rmSync(path.join(SNAPSHOT_DIR, stored))
      } else {
        t.check('no stale snapshot ' + stored, false)
      }
    }
  }
}

run().then(() => finish(), finish)
