// ─────────────────────────────────────────────
// 홈 팝업 관리 API (2026-12-03) — 관리자 「팝업 배너」(/admin/popups) 화면이 부른다. index.tsx registerPopupAdmin.
// - 인증: 사이트 기존 관리자 키(adminAuthed, ?key=) — 없거나 틀리면 401.
// - 쓰기는 같은 사이트 화면에서 온 요청만(Origin 이 이 주소와 같아야 함, Sec-Fetch-Site cross-site 거절) — 403.
// - 이미지: JPG·PNG·WebP 8MB 이하, 파일 머리(서명)와 형식이 맞아야 함. 저장 이름은 서버가 만든다:
//   R2 popups/<한국 날짜 yyyymmdd>-<무작위 16자리>.<확장자> (사용자 입력이 경로에 들어가지 않음).
//   가로·세로는 브라우저가 읽은 값(사진 회전 반영)이 파일과 같거나 뒤집힌 값일 때만 쓰고, 아니면 파일 머리에서 읽는다.
// - 저장할 때마다 홈 팝업 메모리를 비운다(src/popup.ts invalidateHomePopups). 다른 작업 단위는 30초 안 반영.
// - 지운 팝업·바꾼 이미지의 R2 파일은 DB 반영이 끝난 뒤 지운다(실패해도 화면은 깨지지 않음).
// ─────────────────────────────────────────────
import type { Hono, Context } from 'hono'
import { invalidateHomePopups, popupLinkOk, POPUP_KEY_RE } from './popup'

export const POPUP_MAX_BYTES = 8 * 1024 * 1024

class PopupInputError extends Error {
  status: 400 | 404 | 413 | 415
  constructor(message: string, status: 400 | 404 | 413 | 415 = 400) {
    super(message)
    this.status = status
  }
}
const bad = (message: string, status: 400 | 404 | 413 | 415 = 400): never => {
  throw new PopupInputError(message, status)
}
const missing = () => bad('팝업을 찾을 수 없습니다. 목록을 새로 고쳐 주세요.', 404)

/** 같은 사이트 화면에서 보낸 쓰기 요청인지 (CSRF 방지) */
export function sameOriginWrite(c: Context): boolean {
  const site = c.req.header('Sec-Fetch-Site')
  if (site && site !== 'same-origin') return false
  const origin = c.req.header('Origin')
  return !!origin && origin === new URL(c.req.url).origin
}

function str(v: unknown, label: string, max: number, required = false): string {
  const s = (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/ {2,}/g, ' ').trim()
  if (required && !s) bad(`${label}를 적어 주세요.`) // 라벨은 모두 모음으로 끝남(글자·주소)
  if (s.length > max) bad(`${label}는 ${max}자 이내로 적어 주세요.`)
  return s
}

/** 한국 날짜 'YYYY-MM-DD' — 달력에 없는 날은 거절 */
export function popupDate(value: unknown, label: string, required = true): string | null {
  const s = typeof value === 'string' ? value.trim() : ''
  if (!s) {
    if (required) bad(`${label}을 골라 주세요.`) // 라벨은 모두 '날'로 끝남
    return null
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) bad(`${label}을 달력에서 골라 주세요.`)
  const d = new Date(s + 'T00:00:00Z')
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== s) bad(`${label}이 달력에 없는 날짜입니다.`)
  return s
}

function intIn(value: unknown, min: number, max: number): number | null {
  const s = String(value ?? '').trim()
  if (!/^\d{1,6}$/.test(s)) return null
  const n = Number(s)
  return n >= min && n <= max ? n : null
}
const isOn = (v: unknown) => v === '1' || v === 'on' || v === 'true' || v === true || v === 1

/** 공통 입력(기간·글자·링크·공개) */
export function popupFields(fd: FormData) {
  const start = popupDate(fd.get('start_date'), '보이기 시작하는 날') as string
  const end = popupDate(fd.get('end_date'), '마지막 날', false)
  if (end && end < start) bad('마지막 날이 시작하는 날보다 빠릅니다. 날짜를 다시 골라 주세요.')
  const alt = str(fd.get('alt'), '이미지 속 글자', 3000, true)
  const link = str(fd.get('link_url'), '누르면 이동할 주소', 500)
  if (link && !popupLinkOk(link)) bad('누르면 이동할 주소는 /facility 처럼 / 로 시작하거나 https:// 로 시작하게 적어 주세요.')
  return { start, end, alt, link: link || null, enabled: isOn(fd.get('enabled')) ? 1 : 0 }
}

/** 파일 머리에서 가로·세로 읽기 (PNG·WebP·JPEG) */
export function imageSizeFromBytes(b: Uint8Array): { width: number; height: number } | null {
  const u16be = (i: number) => (b[i] << 8) | b[i + 1]
  const u32be = (i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3]
  const u16le = (i: number) => b[i] | (b[i + 1] << 8)
  const u24le = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)
  const ok = (w: number, h: number) => (w > 0 && h > 0 && w < 20000 && h < 20000 ? { width: w, height: h } : null)
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ok(u32be(16), u32be(20))
  if (b.length >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const kind = String.fromCharCode(b[12], b[13], b[14], b[15])
    if (kind === 'VP8 ') return ok(u16le(26) & 0x3fff, u16le(28) & 0x3fff)
    if (kind === 'VP8L') {
      const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)
      return ok((v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1)
    }
    if (kind === 'VP8X') return ok(u24le(24) + 1, u24le(27) + 1)
    return null
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue }
      const m = b[i + 1]
      if (m === 0xd8 || m === 0x01 || m === 0xff || (m >= 0xd0 && m <= 0xd7)) { i += m === 0xff ? 1 : 2; continue }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return ok(u16be(i + 7), u16be(i + 5))
      i += 2 + u16be(i + 2)
    }
  }
  return null
}

/** 형식(서명)·크기 검사 — 파일 내용과 형식이 맞는 JPG·PNG·WebP 만 */
export async function validatePopupImage(file: File) {
  if (file.size > POPUP_MAX_BYTES) bad(`이미지는 한 장당 ${POPUP_MAX_BYTES / 1024 / 1024}MB 이하만 올릴 수 있습니다.`, 413)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const prefix = (v: number[]) => v.every((x, i) => bytes[i] === x)
  const ascii = (a: number, z: number) => String.fromCharCode(...bytes.slice(a, z))
  let ext = ''
  if (prefix([0xff, 0xd8, 0xff])) ext = 'jpg'
  else if (prefix([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]) && bytes.length >= 33 && ascii(12, 16) === 'IHDR') ext = 'png'
  else if (bytes.length >= 30 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') ext = 'webp'
  const mime = ({ jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as Record<string, string>)[ext]
  if (!mime || file.type !== mime) bad('파일 내용과 형식이 맞는 JPG·PNG·WebP 이미지만 올릴 수 있습니다.', 415)
  const size = imageSizeFromBytes(bytes)
  if (!size) bad('이미지 크기를 읽지 못했습니다. 다른 파일로 다시 시도해 주세요.')
  return { bytes, ext, mime, size: size! }
}

type Env = { DB: D1Database; R2: R2Bucket }

async function storeImage(env: Env, file: unknown, fd: FormData) {
  if (!(file instanceof File) || !file.size) return null
  const { bytes, ext, mime, size } = await validatePopupImage(file)
  // 브라우저 값(사진 회전 반영)은 파일 크기와 같거나 가로·세로만 바뀐 경우에만 믿는다
  const w = intIn(fd.get('width'), 1, 19999)
  const h = intIn(fd.get('height'), 1, 19999)
  const swapped = w === size.height && h === size.width
  const { width, height } = w && h && (swapped || (w === size.width && h === size.height)) ? { width: w, height: h } : size
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '')
  const key = `popups/${day}-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.${ext}`
  await env.R2.put(key, bytes, { httpMetadata: { contentType: mime } })
  return { key, width, height }
}

async function dropImage(env: Env, key: string | null | undefined) {
  if (!key || !POPUP_KEY_RE.test(key)) return
  try {
    await env.R2.delete(key)
  } catch {
    console.log('[popup-admin] image cleanup failed')
  }
}

function positiveId(v: unknown): number {
  const s = String(v ?? '')
  if (!/^\d{1,9}$/.test(s) || Number(s) <= 0) missing()
  return Number(s)
}

async function readForm(c: Context): Promise<FormData> {
  const type = (c.req.header('Content-Type') || '').split(';')[0].trim().toLowerCase()
  if (type !== 'multipart/form-data') bad('지원하지 않는 요청 형식입니다.', 415)
  const len = Number(c.req.header('Content-Length') || 0)
  if (len > POPUP_MAX_BYTES + 256 * 1024) bad(`이미지는 한 장당 ${POPUP_MAX_BYTES / 1024 / 1024}MB 이하만 올릴 수 있습니다.`, 413)
  return c.req.formData()
}

async function readJson(c: Context): Promise<Record<string, unknown>> {
  const type = (c.req.header('Content-Type') || '').split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') bad('지원하지 않는 요청 형식입니다.', 415)
  if (Number(c.req.header('Content-Length') || 0) > 16 * 1024) bad('입력 내용이 너무 큽니다.', 413)
  const body = await c.req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) bad('입력 형식이 올바르지 않습니다.')
  return body as Record<string, unknown>
}

type App = Hono<any>
type Handler = (c: Context, env: Env) => Promise<Response>

/** 관리자 인증·같은 사이트·저장소 확인 → 처리 → 오류는 쉬운 말 JSON 으로 */
function guarded(isAdmin: (c: Context) => boolean, fn: Handler) {
  return async (c: Context) => {
    c.header('Cache-Control', 'no-store')
    c.header('X-Robots-Tag', 'noindex, nofollow')
    if (!isAdmin(c)) return c.json({ ok: false, error: '로그인이 끝났습니다. 관리자 화면에 다시 로그인해 주세요.' }, 401)
    if (!sameOriginWrite(c)) return c.json({ ok: false, error: '관리자 화면에서 다시 시도해 주세요.' }, 403)
    const env = c.env as Partial<Env> | undefined
    if (!env?.DB || !env?.R2) return c.json({ ok: false, error: '저장소가 연결되지 않았습니다.' }, 500)
    try {
      return await fn(c, env as Env)
    } catch (e) {
      if (e instanceof PopupInputError) return c.json({ ok: false, error: e.message }, e.status)
      console.log('[popup-admin]', String(e))
      return c.json({ ok: false, error: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' }, 500)
    }
  }
}

export function registerPopupAdmin(app: App, isAdmin: (c: Context) => boolean) {
  // 새 팝업 (multipart) — position=first 면 맨 앞, 아니면 맨 뒤
  app.post('/api/admin/popups', guarded(isAdmin, async (c, env) => {
    const fd = await readForm(c)
    const f = popupFields(fd)
    const img = await storeImage(env, fd.get('image'), fd)
    if (!img) bad('팝업 이미지를 골라 주세요.')
    try {
      const edge: any = await env.DB.prepare('SELECT MIN(sort_order) AS lo, MAX(sort_order) AS hi FROM popups').first()
      const order = fd.get('position') === 'first' ? Number(edge?.lo ?? 10) - 10 : Number(edge?.hi ?? 0) + 10
      const r = await env.DB.prepare('INSERT INTO popups (image_key, width, height, alt, link_url, start_date, end_date, enabled, sort_order) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(img!.key, img!.width, img!.height, f.alt, f.link, f.start, f.end, f.enabled, order).run()
      invalidateHomePopups()
      return c.json({ ok: true, id: Number(r.meta.last_row_id) })
    } catch (e) {
      await dropImage(env, img!.key)
      throw e
    }
  }))

  // 수정 (multipart) — 새 이미지를 고르지 않으면 기존 이미지·크기 유지
  app.put('/api/admin/popups/:id', guarded(isAdmin, async (c, env) => {
    const id = positiveId(c.req.param('id'))
    const existing: any = await env.DB.prepare('SELECT id, image_key FROM popups WHERE id = ?').bind(id).first()
    if (!existing) missing()
    const fd = await readForm(c)
    const f = popupFields(fd)
    const img = await storeImage(env, fd.get('image'), fd)
    try {
      if (img) {
        await env.DB.prepare("UPDATE popups SET image_key=?, width=?, height=?, alt=?, link_url=?, start_date=?, end_date=?, enabled=?, updated_at=datetime('now','+9 hours') WHERE id=?")
          .bind(img.key, img.width, img.height, f.alt, f.link, f.start, f.end, f.enabled, id).run()
      } else {
        await env.DB.prepare("UPDATE popups SET alt=?, link_url=?, start_date=?, end_date=?, enabled=?, updated_at=datetime('now','+9 hours') WHERE id=?")
          .bind(f.alt, f.link, f.start, f.end, f.enabled, id).run()
      }
    } catch (e) {
      if (img) await dropImage(env, img.key)
      throw e
    }
    if (img) await dropImage(env, existing.image_key)
    invalidateHomePopups()
    return c.json({ ok: true, id })
  }))

  // 공개/숨김만 바꾸기 (JSON {enabled: 0|1})
  app.put('/api/admin/popups/:id/enabled', guarded(isAdmin, async (c, env) => {
    const id = positiveId(c.req.param('id'))
    const body = await readJson(c)
    if (![0, 1, true, false].includes(body.enabled as any)) bad('공개 여부를 올바르게 보내 주세요.')
    const r = await env.DB.prepare("UPDATE popups SET enabled=?, updated_at=datetime('now','+9 hours') WHERE id=?").bind(body.enabled ? 1 : 0, id).run()
    if (!r.meta.changes) missing()
    invalidateHomePopups()
    return c.json({ ok: true })
  }))

  // 순서 저장 (JSON {ids:[앞에서부터 id…]}) — 10, 20, 30… 으로 다시 매긴다
  app.put('/api/admin/popups-order', guarded(isAdmin, async (c, env) => {
    const body = await readJson(c)
    const ids = Array.isArray(body.ids) ? body.ids.map((v) => positiveId(v)) : bad('순서 목록이 필요합니다.')
    if (!ids.length || ids.length > 200 || new Set(ids).size !== ids.length) bad('순서 목록을 확인해 주세요.')
    const stmt = env.DB.prepare("UPDATE popups SET sort_order=?, updated_at=datetime('now','+9 hours') WHERE id=?")
    await env.DB.batch(ids.map((id, i) => stmt.bind((i + 1) * 10, id)))
    invalidateHomePopups()
    return c.json({ ok: true })
  }))

  app.delete('/api/admin/popups/:id', guarded(isAdmin, async (c, env) => {
    const id = positiveId(c.req.param('id'))
    const item: any = await env.DB.prepare('SELECT id, image_key FROM popups WHERE id = ?').bind(id).first()
    if (!item) missing()
    await env.DB.prepare('DELETE FROM popups WHERE id = ?').bind(id).run()
    await dropImage(env, item.image_key)
    invalidateHomePopups()
    return c.json({ ok: true })
  }))
}
