// 홈 팝업 배너(2026-12-03) — D1 표 popups 읽기·관리자 API·이미지 캐시 헤더 단위 시험
// DB·R2 는 가짜(메모리), 운영에 닿지 않는다. 실행: npm test
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import app from '../src/index'
import { invalidateHomePopups, kstToday, rowToHomePopup, popupLinkOk, popupRatio } from '../src/popup'
import { popupDate, imageSizeFromBytes } from '../src/popup-admin'
import { POPUPS } from '../src/data/popups'

const ADMIN_KEY = 'local-only-test-admin-key'
const origin = 'https://mgbestdc.kr'
const k = `?key=${ADMIN_KEY}`
beforeEach(() => invalidateHomePopups())

type Call = { sql: string; args: unknown[] }
function fakeDB(popupRows: any[] = [], calls: Call[] = [], opts: { changes?: number } = {}) {
  return {
    calls,
    prepare(sql: string) {
      const stmt = (args: unknown[]) => ({
        all: async () => { calls.push({ sql, args }); return { results: /FROM popups/.test(sql) ? popupRows : [] } },
        first: async () => {
          calls.push({ sql, args })
          if (/MIN\(sort_order\)/.test(sql)) return { lo: 10, hi: 40 }
          return /FROM popups/.test(sql) ? popupRows[0] || null : null
        },
        run: async () => { calls.push({ sql, args }); return { meta: { changes: opts.changes ?? 1, last_row_id: 7 } } },
      })
      return { ...stmt([]), bind: (...args: unknown[]) => stmt(args) }
    },
    async batch(list: any[]) { for (const s of list) await s.run(); return [] },
  }
}
function fakeR2() {
  const puts: { key: string; type?: string }[] = []
  const deletes: string[] = []
  return {
    puts, deletes,
    put: async (key: string, _b: unknown, o?: any) => { puts.push({ key, type: o?.httpMetadata?.contentType }) },
    delete: async (key: string) => { deletes.push(key) },
    get: async (key: string) => (key.startsWith('popups/') || key.startsWith('2026/') ? { body: new Uint8Array([1]), size: 1, httpMetadata: { contentType: 'image/webp' } } : null),
    head: async () => null,
  }
}

const live = [
  { image_key: 'popups/20261203-aaaaaaaaaaaaaaaa.webp', width: 1080, height: 1080, alt: '12월 진료안내 <25일 휴진>', link_url: null },
  { image_key: 'popups/20261203-bbbbbbbbbbbbbbbb.jpg', width: 1080, height: 1080, alt: '차세대 3D CT 장비 도입', link_url: '/facility' },
  { image_key: 'popups/20261203-cccccccccccccccc.png', width: 1080, height: 1350, alt: '네이버 예약', link_url: 'https://booking.naver.com/booking/13/bizes/359784' },
]

test('home renders live DB popups in order, sized, escaped, with the KST date window (end date optional)', async () => {
  const calls: Call[] = []
  const res = await app.request(origin + '/', {}, { DB: fakeDB(live, calls) } as any)
  assert.equal(res.status, 200)
  const body = await res.text()
  const q = calls.find((c) => /FROM popups/.test(c.sql))!
  assert.match(q.sql, /enabled = 1 AND start_date <= \?1 AND \(end_date IS NULL OR end_date >= \?1\)/)
  assert.match(q.sql, /ORDER BY sort_order ASC, id ASC/)
  assert.deepEqual(q.args, [kstToday()])
  const order = [...body.matchAll(/<img data-src="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(order, live.map((r) => '/media/' + r.image_key))
  assert.match(body, /width="1080" height="1080"/)
  assert.match(body, /alt="12월 진료안내 &lt;25일 휴진&gt;"/)
  assert.match(body, /<a href="\/facility" title="자세히 보기">/)
  assert.match(body, /<a href="https:\/\/booking.naver.com\/booking\/13\/bizes\/359784" target="_blank" rel="noopener"/)
  assert.match(body, /<a href="\/media\/popups\/20261203-aaaaaaaaaaaaaaaa.webp" target="_blank" rel="noopener" title="크게 보기\(새 창\)">/)
  assert.match(body, /role="dialog" aria-modal="true"/)
  assert.match(body, /오늘 하루 보지 않기/)
  assert.match(body, /1 \/ 3/)
  assert.match(body, /--mp-ratio:1.2500/)
  // 팝업은 hidden 으로 시작(스크립트가 load 뒤에 연다) — 첫 화면을 막지 않음
  assert.match(body, /<div class="mp-overlay" id="mb-popup" hidden data-lenis-prevent>/)
  assert.equal(res.headers.get('Cache-Control'), 'no-cache, must-revalidate')
})

test('home has no popup markup when nothing is live, and survives a database failure', async () => {
  const none = await app.request(origin + '/', {}, { DB: fakeDB([]) } as any)
  assert.equal(none.status, 200)
  assert.doesNotMatch(await none.text(), /id="mb-popup"/)
  invalidateHomePopups()
  assert.equal(POPUPS.length, 0)
  const DB = { prepare: () => { throw new Error('D1 unavailable') } }
  const res = await app.request(origin + '/', {}, { DB } as any)
  assert.equal(res.status, 200)
  assert.doesNotMatch(await res.text(), /id="mb-popup"/)
})

test('row filter, link rule and dates refuse anything that is not a popup image, https or a same-site path', () => {
  assert.equal(rowToHomePopup({ image_key: '2026/12/a.jpg', width: 1, height: 1, alt: 'x' }), null)
  assert.equal(rowToHomePopup({ image_key: 'popups/../x.webp', width: 1, height: 1, alt: 'x' }), null)
  assert.equal(rowToHomePopup({ image_key: 'popups/a.b.webp', width: 1, height: 1, alt: 'x' }), null)
  assert.equal(rowToHomePopup({ image_key: 'popups/a.webp', width: 0, height: 1, alt: 'x' }), null)
  assert.equal(rowToHomePopup({ image_key: 'popups/a.webp', width: 1, height: 1, alt: ' ' }), null)
  assert.equal(rowToHomePopup({ image_key: 'popups/a.webp', width: 10, height: 10, alt: 'x', link_url: 'javascript:alert(1)' })!.link, null)
  for (const bad of ['//evil.test', 'javascript:alert(1)', 'data:text/html,x', 'http://mgbestdc.kr/', 'tel:0220936545', '/a b', '/\\evil', 'https://x.test/"onmouseover', 'https://', 'facility'])
    assert.equal(popupLinkOk(bad), false, bad)
  for (const good of ['/facility', '/reservation?from=popup', 'https://mgbestdc.kr/facility', 'https://booking.naver.com/booking/13/bizes/359784'])
    assert.equal(popupLinkOk(good), true, good)
  assert.equal(popupDate('2026-12-25', '날'), '2026-12-25')
  assert.equal(popupDate('', '날', false), null)
  for (const bad of ['2026-02-30', '2026-13-01', '26-12-01', '']) assert.throws(() => popupDate(bad, '날'))
  assert.equal(popupRatio([{ src: '', width: 1080, height: 1080, alt: 'a', link: null }]), 1)
  assert.equal(popupRatio([{ src: '', width: 100, height: 1000, alt: 'a', link: null }]), 1.8)
})

test('popup admin page and API are closed without the admin key', async () => {
  const env = { DB: fakeDB(), R2: fakeR2(), ADMIN_KEY } as any
  const page = await app.request(origin + '/admin/popups', {}, env)
  assert.equal(page.status, 302)
  assert.equal(page.headers.get('location'), '/admin')
  const wrong = await app.request(origin + '/admin/popups?key=nope', {}, env)
  assert.equal(wrong.status, 302)
  for (const [path, method] of [['/api/admin/popups', 'POST'], ['/api/admin/popups/1', 'PUT'], ['/api/admin/popups/1/enabled', 'PUT'], ['/api/admin/popups/1', 'DELETE'], ['/api/admin/popups-order', 'PUT']]) {
    const res = await app.request(origin + path, { method, headers: { Origin: origin, 'Content-Type': 'application/json' }, body: method === 'DELETE' ? undefined : '{}' }, env)
    assert.equal(res.status, 401, path + ' ' + method)
    assert.equal(res.headers.get('Cache-Control'), 'no-store')
  }
})

test('writes from another site (or without Origin) are refused even with the key', async () => {
  const env = { DB: fakeDB(), R2: fakeR2(), ADMIN_KEY } as any
  const body = JSON.stringify({ enabled: 0 })
  const cross = await app.request(origin + '/api/admin/popups/1/enabled' + k, { method: 'PUT', headers: { Origin: 'https://evil.test', 'Content-Type': 'application/json' }, body }, env)
  assert.equal(cross.status, 403)
  const noOrigin = await app.request(origin + '/api/admin/popups/1/enabled' + k, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body }, env)
  assert.equal(noOrigin.status, 403)
  const fetchSite = await app.request(origin + '/api/admin/popups/1/enabled' + k, { method: 'PUT', headers: { Origin: origin, 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' }, body }, env)
  assert.equal(fetchSite.status, 403)
  const ok = await app.request(origin + '/api/admin/popups/1/enabled' + k, { method: 'PUT', headers: { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json' }, body }, env)
  assert.equal(ok.status, 200)
})

function fakeWebp(bytes: number, width = 1080, height = 1350) {
  const b = new Uint8Array(bytes)
  b.set([0x52, 0x49, 0x46, 0x46], 0); new DataView(b.buffer).setUint32(4, bytes - 8, true)
  b.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58], 8)
  const w = width - 1, h = height - 1
  b.set([w & 255, (w >> 8) & 255, (w >> 16) & 255, h & 255, (h >> 8) & 255, (h >> 16) & 255], 24)
  return new File([b], 'popup.webp', { type: 'image/webp' })
}
function fakeJpeg(width = 1080, height = 1080, type = 'image/jpeg') {
  const head = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]
  const b = new Uint8Array(head.length + 64 + 2)
  b.set(head, 0); b.set([0xff, 0xd9], b.length - 2)
  return new File([b], 'banner.jpeg', { type })
}

test('image size is read from PNG/WebP/JPEG headers', async () => {
  assert.deepEqual(imageSizeFromBytes(new Uint8Array(await fakeJpeg(1080, 1080).arrayBuffer())), { width: 1080, height: 1080 })
  assert.deepEqual(imageSizeFromBytes(new Uint8Array(await fakeWebp(64, 1080, 1350).arrayBuffer())), { width: 1080, height: 1350 })
})

function form(fields: Record<string, string | File>) {
  const f = new FormData()
  for (const [key, v] of Object.entries(fields)) f.set(key, v as any)
  return f
}
const post = (env: any, body: FormData, path = '/api/admin/popups', method = 'POST') =>
  app.request(origin + path + k, { method, headers: { Origin: origin }, body }, env)

test('admin can create a popup: server-made key under popups/, optional end date, validation errors in plain words', async () => {
  const calls: Call[] = []
  const R2 = fakeR2()
  const env = { DB: fakeDB([], calls), R2, ADMIN_KEY } as any
  const res = await post(env, form({ image: fakeJpeg(), start_date: '2026-12-03', end_date: '', alt: '  차세대 3D CT\n장비 도입 ', link_url: '/facility', enabled: '1', position: 'last', width: '1080', height: '1080' }))
  assert.equal(res.status, 200, await res.clone().text())
  assert.equal(R2.puts.length, 1)
  assert.match(R2.puts[0].key, /^popups\/\d{8}-[0-9a-f]{16}\.jpg$/)
  assert.equal(R2.puts[0].type, 'image/jpeg')
  const insert = calls.find((c) => /INSERT INTO popups/.test(c.sql))!
  assert.deepEqual(insert.args, [R2.puts[0].key, 1080, 1080, '차세대 3D CT 장비 도입', '/facility', '2026-12-03', null, 1, 50])

  // 브라우저가 보낸 크기가 파일과 다르면 파일 머리 값을 쓴다
  const calls2: Call[] = []
  const r2 = await post({ ...env, DB: fakeDB([], calls2) }, form({ image: fakeWebp(2048, 1080, 1350), start_date: '2026-12-03', end_date: '2026-12-31', alt: 'x', position: 'first', width: '9999', height: '10' }))
  assert.equal(r2.status, 200)
  assert.deepEqual(calls2.find((c) => /INSERT INTO popups/.test(c.sql))!.args.slice(1, 3), [1080, 1350])
  assert.equal(calls2.find((c) => /INSERT INTO popups/.test(c.sql))!.args[7], 0) // enabled 없음 → 숨김
  assert.equal(calls2.find((c) => /INSERT INTO popups/.test(c.sql))!.args[8], 0) // 맨 앞 = 최소 10 - 10

  const base = { start_date: '2026-12-03', end_date: '2026-12-31', alt: '안내' }
  const cases: [Record<string, string | File>, number, RegExp][] = [
    [{ ...base, image: fakeWebp(8 * 1024 * 1024 + 16) }, 413, /8MB/],
    [{ ...base, image: fakeJpeg(1080, 1080, 'image/png') }, 415, /JPG·PNG·WebP/],
    [{ ...base, image: new File([new Uint8Array([0x3c, 0x73, 0x76, 0x67])], 'x.svg', { type: 'image/svg+xml' }) }, 415, /JPG·PNG·WebP/],
    [{ ...base, image: fakeJpeg(), start_date: '2026-12-31', end_date: '2026-12-03' }, 400, /마지막 날/],
    [{ ...base, image: fakeJpeg(), alt: '   ' }, 400, /이미지 속 글자/],
    [{ ...base, image: fakeJpeg(), link_url: 'javascript:alert(1)' }, 400, /https:\/\//],
    [{ ...base, image: fakeJpeg(), start_date: '' }, 400, /시작하는 날/],
    [{ ...base }, 400, /이미지를 골라/],
  ]
  for (const [fields, status, msg] of cases) {
    const before = R2.puts.length
    const r = await post(env, form(fields))
    assert.equal(r.status, status, JSON.stringify(Object.keys(fields)))
    const j: any = await r.json()
    assert.equal(j.ok, false)
    assert.match(j.error, msg)
    assert.equal(R2.puts.length, before, 'nothing stored on a refused upload')
  }
  // JSON 으로 이미지 올리기 시도 → 형식 거절
  const asJson = await app.request(origin + '/api/admin/popups' + k, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: '{}' }, env)
  assert.equal(asJson.status, 415)
})

test('edit keeps the image unless a new one is chosen; replacing deletes the old R2 file; delete removes row and file', async () => {
  const existing = { id: 3, image_key: 'popups/20261201-0000000000000000.webp' }
  const calls: Call[] = []
  const R2 = fakeR2()
  const env = { DB: fakeDB([existing], calls), R2, ADMIN_KEY } as any
  const keep = await post(env, form({ start_date: '2026-12-03', end_date: '', alt: '고친 글자', enabled: '1' }), '/api/admin/popups/3', 'PUT')
  assert.equal(keep.status, 200)
  assert.equal(R2.puts.length, 0)
  assert.deepEqual(calls.find((c) => /^UPDATE popups SET alt=/.test(c.sql))!.args, ['고친 글자', null, '2026-12-03', null, 1, 3])
  const swap = await post(env, form({ image: fakeWebp(4096, 1080, 1080), start_date: '2026-12-03', end_date: '', alt: '새 이미지', enabled: '1' }), '/api/admin/popups/3', 'PUT')
  assert.equal(swap.status, 200)
  assert.equal(R2.puts.length, 1)
  assert.deepEqual(R2.deletes, [existing.image_key])
  const del = await app.request(origin + '/api/admin/popups/3' + k, { method: 'DELETE', headers: { Origin: origin } }, env)
  assert.equal(del.status, 200)
  assert.ok(calls.some((c) => /DELETE FROM popups WHERE id = \?/.test(c.sql) && c.args[0] === 3))
  assert.equal(R2.deletes.length, 2)
  const gone = await app.request(origin + '/api/admin/popups/9' + k, { method: 'DELETE', headers: { Origin: origin } }, { ...env, DB: fakeDB([]) })
  assert.equal(gone.status, 404)
  const badId = await app.request(origin + '/api/admin/popups/abc' + k, { method: 'DELETE', headers: { Origin: origin } }, env)
  assert.equal(badId.status, 404)
})

test('order and show/hide write the expected rows', async () => {
  const calls: Call[] = []
  const env = { DB: fakeDB([], calls), R2: fakeR2(), ADMIN_KEY } as any
  const json = (path: string, body: unknown) => app.request(origin + path + k, { method: 'PUT', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, env)
  assert.equal((await json('/api/admin/popups-order', { ids: [5, 2, 9] })).status, 200)
  assert.deepEqual(calls.filter((c) => /SET sort_order=/.test(c.sql)).map((c) => c.args), [[10, 5], [20, 2], [30, 9]])
  assert.equal((await json('/api/admin/popups-order', { ids: [5, 5] })).status, 400)
  assert.equal((await json('/api/admin/popups-order', { ids: [] })).status, 400)
  assert.equal((await json('/api/admin/popups/2/enabled', { enabled: 0 })).status, 200)
  assert.deepEqual(calls.find((c) => /SET enabled=/.test(c.sql))!.args, [0, 2])
  assert.equal((await json('/api/admin/popups/2/enabled', { enabled: 'yes' })).status, 400)
})

test('admin page lists popups with plain-language status and is not cached', async () => {
  const today = kstToday()
  const rows = [
    { id: 1, image_key: 'popups/a.webp', width: 1080, height: 1080, alt: '지금 <b>', link_url: '/facility', start_date: '2000-01-01', end_date: null, enabled: 1, sort_order: 10 },
    { id: 2, image_key: 'popups/b.webp', width: 1080, height: 1080, alt: '숨김', link_url: null, start_date: '2000-01-01', end_date: '2999-12-31', enabled: 0, sort_order: 20 },
    { id: 3, image_key: 'popups/c.webp', width: 1080, height: 1080, alt: '끝남', link_url: null, start_date: '2000-01-01', end_date: '2000-01-02', enabled: 1, sort_order: 30 },
    { id: 4, image_key: 'popups/d.webp', width: 1080, height: 1080, alt: '예정', link_url: null, start_date: '2999-01-01', end_date: null, enabled: 1, sort_order: 40 },
  ]
  const page = await app.request(origin + '/admin/popups' + k, {}, { DB: fakeDB(rows), ADMIN_KEY } as any)
  assert.equal(page.status, 200)
  assert.equal(page.headers.get('Cache-Control'), 'no-store')
  const html = await page.text()
  assert.match(html, /<title>팝업 배너 \| 마곡베스트치과 관리자<\/title>/)
  assert.match(html, /class="adm-tab on" href="\/admin\/popups\?key=/)
  assert.match(html, /새 팝업 올리기/)
  assert.match(html, /지금 홈에 보이는 중/)
  assert.match(html, /숨김 — 홈에 안 보임/)
  assert.match(html, /기간 끝남/)
  assert.match(html, /예정 — 1월 1일/)
  assert.match(html, /끝 날짜 없음 \(숨길 때까지\)/)
  assert.match(html, /기준 홈에 보이는 팝업: 1장/)
  assert.match(html, /지금 &lt;b&gt;/)
  assert.doesNotMatch(html, /지금 <b>/)
  assert.match(html, /src="\/media\/popups\/a.webp"/)
  assert.ok(today.length === 10)
})

test('popup images come from R2 /media with a long browser cache and a one-day CDN cache; other media unchanged', async () => {
  const R2 = fakeR2()
  const pop = await app.request(origin + '/media/popups/20261203-aaaaaaaaaaaaaaaa.webp', {}, { R2 } as any)
  assert.equal(pop.status, 200)
  assert.equal(pop.headers.get('Cache-Control'), 'public, max-age=31536000, s-maxage=86400, immutable')
  const other = await app.request(origin + '/media/2026/12/x.webp', {}, { R2 } as any)
  assert.equal(other.headers.get('Cache-Control'), 'public, max-age=31536000, immutable')
})
