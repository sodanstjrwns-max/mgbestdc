// ============================================================
// 마곡베스트치과의원 — CMS 공개 페이지 (공지사항 / DB 칼럼 / 비포애프터)
// D1 posts·cases 테이블 기반. 관리자 페이지에서 작성한 콘텐츠 렌더링.
// ============================================================
import { html, raw } from 'hono/html'
import { columnHubNote } from '../data/hub-link'
import { CLINIC, DOCTORS } from '../data/clinic'
import { isClinicPublishedDbPost, CLINIC_GENERAL_INFO_NOTE } from '../data/authorship'

export const esc = (s: string) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const fmtDate = (d: string) => (d || '').slice(0, 10).replace(/-/g, '.')

// 카테고리명(한글) → 진료 slug — 사례·칼럼에서 진료 페이지로 역링크 (토픽 허브)
const CAT_TO_TX: Record<string, string> = {
  '임플란트': 'implant',
  '충치·신경치료': 'cavity',
  '충치치료': 'cavity',
  '심미치료': 'cosmetic',
  '교정': 'ortho',
  '교정치료': 'ortho',
  '턱관절': 'tmj',
  '턱관절치료': 'tmj',
  '잇몸치료': 'gum',
  '보철치료': 'prosthesis',
  '발치·사랑니': 'extraction',
  '예방·검진': 'preventive',
  '구강 관리': 'preventive'
}
export const txSlugOfCategory = (cat: string) => CAT_TO_TX[(cat || '').trim()] || null


// ============================================================
// 칼럼·사례 SEO/AEO 헬퍼 — PFWE-COLUMN-CASE-SEO.md (2026-10-03). 본문·DB 값만 사용, 새 문장 생성 없음
// ============================================================
const stripTags = (h: string) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()

/** posts.published_at/updated_at 은 datetime('now','+9 hours') = KST 값 → ISO 8601(+09:00) */
export const kstIso = (d?: string | null) => {
  const s = String(d || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return undefined
  return s.length >= 19 ? `${s.slice(0, 10)}T${s.slice(11, 19)}+09:00` : s.slice(0, 10)
}

/** 핵심 답변: 작성자 요약(excerpt) 우선, 없으면 본문 첫 문단 앞 2~3문장 */
export function answerSummary(excerpt: string | null | undefined, html: string): string {
  const ex = String(excerpt || '').trim()
  if (ex.length >= 20) return ex
  const re = /<p(?:\s[^>]*)?>((?:(?!<\/p>)[\s\S])*)<\/p>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html || '')) !== null) {
    const t = stripTags(m[1])
    if (t.length < 40) continue
    const parts = t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t]
    let out = ''
    for (const x of parts.slice(0, 3)) { if (out && (out + x).length > 220) break; out += x }
    return out.trim()
  }
  return ''
}

/** 질문형 H3 → FAQ. 'Q? 짧은 답' 형식 H3 는 '?'까지를 질문, 나머지 + 다음 문단을 답으로 (모두 화면 문장) */
export function faqsFromArticleHtml(html: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = []
  const re = /<h3[^>]*>((?:(?!<\/h3>)[\s\S])*)<\/h3>\s*(?:<p(?:\s[^>]*)?>((?:(?!<\/p>)[\s\S])*)<\/p>)?/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html || '')) !== null) {
    const h = stripTags(m[1]).replace(/^Q[.:]?\s*/i, '')
    const qi = h.search(/[?？]/)
    if (qi < 5) continue
    const q = h.slice(0, qi + 1).replace(/^["“'‘]+/, '').trim()
    const a = [h.slice(qi + 1).replace(/^["”'’]+/, '').trim(), stripTags(m[2] || '')].filter(Boolean).join(' ').trim()
    if (a.length >= 10 && !out.some((x) => x.q === q)) out.push({ q, a: a.length > 500 ? a.slice(0, 497) + '…' : a })
  }
  return out.slice(0, 10)
}

/** 본문 이미지: alt 없으면 제목 기반, 첫 이미지 제외 loading=lazy, decoding=async */
/** 본문 원고 속 <h1> → <h2> (페이지 제목 H1 은 템플릿이 하나만 둔다 — 2026-12-06 서치어드바이저 H1 중복) */
export function demoteBodyH1(html: string): string {
  return String(html || '').replace(/<(\/?)h1(\b[^>]*)>/gi, '<$1h2$2>')
}

/** 본문 원고의 제목 태그 정리 (2026-12-09 구조 점검) — 문구·모양은 그대로, 태그만 맞춘다
 *  1) 글자 없는 제목 태그(<h3><br></h3> 등) → 같은 자리·같은 높이의 div (.cms-hx{원래 단계})
 *  2) 페이지 H1 바로 아래가 h3·h4 로 시작하거나 중간에 단계를 건너뛰면 h2 부터 차례로 다시 매긴다.
 *     바뀐 제목에는 .cms-as-h{원래 단계} 를 붙여 원래 모양을 유지한다 (style.css "CMS 본문" 참고) */
export function normalizeBodyHeadings(html: string): string {
  const stack: number[] = []
  return String(html || '').replace(/<h([1-6])(\b[^>]*)>([\s\S]*?)<\/h\1>/gi, (m, lv: string, attrs: string, inner: string) => {
    const L = Number(lv)
    const addClass = (a: string, cls: string) =>
      /\sclass\s*=\s*"/i.test(a) ? a.replace(/(\sclass\s*=\s*")/i, `$1${cls} `) : /\sclass\s*=\s*'/i.test(a) ? a.replace(/(\sclass\s*=\s*')/i, `$1${cls} `) : `${a} class="${cls}"`
    const text = inner.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;|&#xa0;|[\s\u00a0\u200b\ufeff]/gi, '')
    if (!text) return `<div${addClass(attrs, `cms-hx cms-hx${L}`)}>${inner}</div>`
    while (stack.length && stack[stack.length - 1] >= L) stack.pop()
    const N = stack.length + 2
    stack.push(L)
    if (N === L) return m
    return `<h${N}${addClass(attrs, `cms-as-h${L}`)}>${inner}</h${N}>`
  })
}

export function enhanceContentImages(html: string, title: string): string {
  let n = 0
  return String(html || '').replace(/<img\b([^>]*)>/gi, (_m, attrs: string) => {
    let a = attrs.replace(/\s*\/\s*$/, '')
    n++
    if (!/\salt\s*=\s*["'][^"']+["']/i.test(a)) a = a.replace(/\salt\s*=\s*["']\s*["']/i, '') + ` alt="${esc(title)} 관련 이미지 ${n}"`
    if (n > 1 && !/\sloading\s*=/i.test(a)) a += ' loading="lazy"'
    if (!/\sdecoding\s*=/i.test(a)) a += ' decoding="async"'
    return `<img${a}>`
  })
}

/** 작성자 박스 — 대표원장(칼럼 작성자) → /doctors/{slug}, 최종 업데이트일
 *  clinic=true: 원장 작성 근거 없는 글(data/authorship.ts) → 병원 발행 + 일반 건강정보 안내 */
export function postAuthorBox(updated: string, clinic = false) {
  const d = DOCTORS[0]
  if (clinic) {
    return `<aside class="post-author" aria-label="발행">
    <a href="/about"><img src="/static/img/apple-touch-icon.png" alt="${esc(CLINIC.shortName)} 로고" width="72" height="72" loading="lazy" decoding="async" style="object-fit:contain;background:#fff" /></a>
    <div>
      <div class="pa-role">발행</div>
      <a href="/about" class="pa-name">${esc(CLINIC.shortName)}</a>
      <div class="pa-cred">${CLINIC_GENERAL_INFO_NOTE}</div>
      ${updated ? `<div class="pa-date">최종 업데이트 <time datetime="${esc(updated)}">${esc(updated.replace(/-/g, '.'))}</time></div>` : ''}
    </div>
  </aside>`
  }
  return `<aside class="post-author" aria-label="작성 의료진">
    <a href="/doctors/${d.slug}"><img src="/static/img/p2612/dr-kim-stool-720.webp" alt="${esc(d.name)} ${esc(d.title)}" width="72" height="72" loading="lazy" decoding="async" /></a>
    <div>
      <div class="pa-role">작성·감수</div>
      <a href="/doctors/${d.slug}" class="pa-name">${esc(d.name)} ${esc(d.title)}</a>
      <div class="pa-cred">${esc(d.credential || '')}</div>
      ${updated ? `<div class="pa-date">최종 업데이트 <time datetime="${esc(updated)}">${esc(updated.replace(/-/g, '.'))}</time></div>` : ''}
    </div>
  </aside>`
}

export type DbPost = {
  id: number
  type: string
  slug: string
  title: string
  excerpt: string
  content_html: string
  category: string
  thumbnail: string
  status: string
  pinned: number
  views: number
  published_at: string
  created_at: string
  updated_at: string
}

export type DbCase = {
  id: number
  title: string
  category: string
  age_group: string
  gender: string
  area: string
  description: string
  before_img: string
  after_img: string
  status: string
  created_at: string
  updated_at?: string
}

// ============================================================
// 공지사항 목록
// ============================================================
export function NoticeListPage(posts: DbPost[]) {
  const pinned = posts.filter((p) => p.pinned)
  const normal = posts.filter((p) => !p.pinned)
  const ordered = [...pinned, ...normal]
  return html`
    <section class="page-hero" data-ghost="NOTICE">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>공지사항</span></nav>
        <span class="eyebrow">NOTICE</span>
        <h1>공지<span class="grad">사항</span></h1>
        <p class="ph-sub">진료 일정 변경, 병원 소식, 안내 말씀을 전해드립니다.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container" style="max-width:860px">
        ${ordered.length === 0
          ? html`<p style="text-align:center;color:var(--ink-3);padding:80px 0"><i class="fa-regular fa-bell" style="font-size:2rem;display:block;margin-bottom:16px;opacity:0.4"></i>등록된 공지사항이 없습니다.</p>`
          : html`
            <div class="notice-list reveal">
              ${raw(
                ordered
                  .map(
                    (p) => `
                <a href="/notice/${esc(p.slug)}" class="notice-row${p.pinned ? ' is-pinned' : ''}">
                  <span class="nr-badge">${p.pinned ? '<i class="fa-solid fa-thumbtack"></i> 고정' : '공지'}</span>
                  <h2 class="nr-title">${esc(p.title)}</h2>
                  <span class="nr-date">${fmtDate(p.published_at || p.created_at)}</span>
                </a>`
                  )
                  .join('')
              )}
            </div>`}
      </div>
    </section>
  `
}

// ============================================================
// 공지사항 상세
// ============================================================
export function NoticeDetailPage(post: DbPost, others: DbPost[]) {
  return html`
    <section class="page-hero" data-ghost="NOTICE">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><a href="/notice">공지사항</a><span class="sep">/</span><span>상세</span></nav>
        <span class="eyebrow">NOTICE</span>
        <h1 style="max-width:880px;font-size:clamp(1.5rem,3.4vw,2.2rem)">${esc(post.title)}</h1>
        <div class="post-meta">
          <span><i class="fa-regular fa-calendar"></i> ${fmtDate(post.published_at || post.created_at)}</span>
          <span><i class="fa-regular fa-eye"></i> ${post.views + 1}</span>
        </div>
      </div>
    </section>

    <section class="pad">
      <div class="container" style="max-width:860px">
        <div class="post-body cms-body reveal">${raw(normalizeBodyHeadings(demoteBodyH1(post.content_html)))}</div>
        <div style="margin-top:48px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <a href="/notice" class="btn btn-ghost"><i class="fa-solid fa-list"></i> 목록으로</a>
          <a href="/reservation" class="btn btn-primary">예약 문의 <i class="fa-solid fa-arrow-right"></i></a>
        </div>
        ${others.length
          ? html`
            <div style="margin-top:56px">
              <h2 class="h4" style="margin-bottom:16px">다른 공지사항</h2>
              <div class="notice-list">
                ${raw(
                  others
                    .map(
                      (p) => `
                  <a href="/notice/${esc(p.slug)}" class="notice-row">
                    <span class="nr-badge">공지</span>
                    <span class="nr-title">${esc(p.title)}</span>
                    <span class="nr-date">${fmtDate(p.published_at || p.created_at)}</span>
                  </a>`
                    )
                    .join('')
                )}
              </div>
            </div>`
          : ''}
      </div>
    </section>
  `
}

// ============================================================
// DB 칼럼 상세 (관리자 작성 글 — Toast UI HTML 렌더)
// ============================================================
export function DbColumnDetailPage(post: DbPost, others: DbPost[], relatedCases: DbCase[] = []) {
  const doctor = DOCTORS[0]
  const clinic = isClinicPublishedDbPost(post) // 원장 작성 근거 없음 → 병원 발행 표시
  const summary = answerSummary(post.excerpt, post.content_html)
  const body = enhanceContentImages(normalizeBodyHeadings(demoteBodyH1(post.content_html)), post.title)
  const updated = String(post.updated_at || post.published_at || post.created_at || '').slice(0, 10)
  const txSlug = txSlugOfCategory(post.category)
  return html`
    <article>
      <section class="page-hero" data-ghost="COLUMN">
        <div class="container">
          <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><a href="/blog">건강칼럼</a><span class="sep">/</span><span>${esc(post.category || '칼럼')}</span></nav>
          <span class="eyebrow">${esc(post.category || '건강 칼럼')}</span>
          <h1 style="max-width:880px">${esc(post.title)}</h1>
          <div class="post-meta">
            ${clinic ? html`<span><i class="fa-solid fa-hospital"></i> ${CLINIC.shortName}</span>` : html`<span><i class="fa-solid fa-user-doctor"></i> ${doctor.name} ${doctor.title}</span>`}
            <span><i class="fa-regular fa-calendar"></i> ${fmtDate(post.published_at || post.created_at)}</span>
            <span><i class="fa-regular fa-eye"></i> ${post.views + 1}</span>
          </div>
        </div>
      </section>

      <section class="pad">
        <div class="container">
          <div class="t-detail-grid">
            <div class="post-body cms-body">
              ${summary ? html`<div class="post-lead answer-summary"><span class="answer-label">핵심 답변</span>${summary}</div>` : ''}
              ${raw(body)}
              ${raw(columnHubNote(String(post.slug || ''), txSlug ? post.category : null))}
              <p class="post-disclaimer">본 칼럼은 일반적인 정보 제공을 위한 것으로, 진단·치료 효과는 환자 개인의 상태에 따라 차이가 있을 수 있습니다. 정확한 진단과 치료 계획은 반드시 내원하여 전문의와 상담하시기 바랍니다.</p>
              ${raw(postAuthorBox(updated, clinic))}
            </div>

            <aside class="t-sidebar">
              <div class="side-card brand">
                <h2 class="h4">상담 예약</h2>
                <p>칼럼 내용에 대해 더 궁금한 점이 있으신가요? 정확한 진단을 통해 안내드립니다.</p>
                <a href="/reservation" class="btn btn-white" style="width:100%" data-cta="article-end"><i class="fa-solid fa-calendar-check"></i> 예약 문의</a>
                <a href="tel:${CLINIC.phoneRaw}" class="btn" style="width:100%;margin-top:10px;background:rgba(255,255,255,0.12);color:#fff" data-cta="article-end"><i class="fa-solid fa-phone"></i> ${CLINIC.phone}</a>
              </div>
              ${txSlugOfCategory(post.category)
                ? html`
                <div class="side-card">
                  <h2 class="h4">관련 진료</h2>
                  <div class="side-links">
                    <a href="/treatments/${txSlugOfCategory(post.category)}"><i class="fa-solid fa-tooth"></i> ${esc(post.category)} 진료 안내 <i class="fa-solid fa-arrow-right" style="margin-left:auto"></i></a>
                    ${raw(relatedCases.map((cs) => `<a href="/cases/${cs.id}"><i class="fa-solid fa-images"></i> ${esc(cs.title)} <i class="fa-solid fa-arrow-right" style="margin-left:auto"></i></a>`).join(''))}
                    <a href="/cases?cat=${encodeURIComponent(post.category)}"><i class="fa-solid fa-images"></i> ${esc(post.category)} 치료사례 보기 <i class="fa-solid fa-arrow-right" style="margin-left:auto"></i></a>
                  </div>
                </div>`
                : ''}
              ${others.length
                ? html`
                <div class="side-card">
                  <h2 class="h4">${txSlug ? '관련 칼럼' : '다른 칼럼'}</h2>
                  <div class="side-links">
                    ${raw(others.map((o) => `<a href="/blog/${esc(o.slug)}">${esc(o.title)} <i class="fa-solid fa-arrow-right"></i></a>`).join(''))}
                  </div>
                </div>`
                : ''}
            </aside>
          </div>
        </div>
      </section>
    </article>
  `
}

// ============================================================
// JSON-LD: DB 칼럼 BlogPosting — 발행 시 서버가 자동 렌더 (작성자는 신경 쓸 필요 없음)
// ============================================================
export function dbBlogPostingSchema(post: DbPost, siteUrl: string) {
  const doctor = DOCTORS[0]
  const url = `${siteUrl}/blog/${post.slug}`
  const published = kstIso(post.published_at || post.created_at)
  const modified = kstIso(post.updated_at || post.published_at || post.created_at) || published
  const plain = stripTags(post.content_html)
  const summary = answerSummary(post.excerpt, post.content_html)
  const faqs = faqsFromArticleHtml(post.content_html)
  const txSlug = txSlugOfCategory(post.category)
  const firstImg = (post.content_html || '').match(/<img[^>]+src=["']([^"']+)["']/i)?.[1]
  const image = post.thumbnail ? `${siteUrl}/media/${post.thumbnail}` : firstImg ? (firstImg.startsWith('http') ? firstImg : `${siteUrl}${firstImg}`) : `${siteUrl}/static/img/og.png`
  const physician = { '@type': 'Physician', '@id': `${siteUrl}/doctors/${doctor.slug}/#physician`, name: `${doctor.name} ${doctor.title}`, jobTitle: CLINIC.directorCredential, url: `${siteUrl}/doctors/${doctor.slug}`, worksFor: { '@id': `${siteUrl}/#organization` } }
  // 원장 작성 근거 없는 글(data/authorship.ts) → author = 병원(Organization @id), reviewedBy 없음
  const clinic = isClinicPublishedDbPost(post)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'MedicalWebPage',
        '@id': `${url}#webpage`,
        url,
        name: post.title,
        description: post.excerpt || summary || plain.slice(0, 155),
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${siteUrl}/#website` },
        datePublished: published,
        dateModified: modified,
        ...(clinic ? {} : { reviewedBy: { '@id': physician['@id'] } }),
        medicalAudience: { '@type': 'MedicalAudience', audienceType: 'Patient' },
        ...(txSlug ? { about: { '@type': 'MedicalProcedure', '@id': `${siteUrl}/treatments/${txSlug}#procedure`, name: post.category, url: `${siteUrl}/treatments/${txSlug}` } } : {}),
        primaryImageOfPage: { '@type': 'ImageObject', url: image },
        speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', ...(summary ? ['.answer-summary'] : [])] }
      },
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: post.title,
        description: post.excerpt || summary || plain.slice(0, 155),
        url,
        mainEntityOfPage: { '@id': `${url}#webpage` },
        image: { '@type': 'ImageObject', url: image },
        datePublished: published,
        dateModified: modified,
        inLanguage: 'ko-KR',
        articleSection: post.category || '건강칼럼',
        wordCount: plain ? plain.split(' ').length : undefined,
        ...(clinic ? { author: { '@id': `${siteUrl}/#organization` } } : { author: physician, reviewedBy: { '@id': physician['@id'] } }),
        publisher: { '@id': `${siteUrl}/#organization` },
        isPartOf: { '@type': 'Blog', '@id': `${siteUrl}/blog#blog`, name: `${CLINIC.shortName} 건강칼럼`, url: `${siteUrl}/blog` },
        ...(txSlug ? { about: { '@id': `${siteUrl}/treatments/${txSlug}#procedure` } } : {})
      },
      ...(faqs.length
        ? [{ '@type': 'FAQPage', '@id': `${url}#faq`, isPartOf: { '@id': `${url}#webpage` }, mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }]
        : [])
    ]
  }
}

// JSON-LD: 공지사항 NewsArticle
export function noticeSchema(post: DbPost, siteUrl: string) {
  const published = (post.published_at || post.created_at || '').slice(0, 10)
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    '@id': `${siteUrl}/notice/${post.slug}#article`,
    headline: post.title,
    description: post.excerpt || post.title,
    url: `${siteUrl}/notice/${post.slug}`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${siteUrl}/notice/${post.slug}` },
    datePublished: published,
    dateModified: (post.updated_at || '').slice(0, 10) || published,
    inLanguage: 'ko',
    author: { '@id': `${siteUrl}/#organization` },
    publisher: { '@id': `${siteUrl}/#organization` }
  }
}

// 비포·애프터 드래그 비교 슬라이더 — 로그인 시 After 원본, 비로그인 시 After 블러+잠금 배지
// 주의: 카드 링크(<a class="ba-card">) 내부에 삽입되므로 앵커(<a>)를 절대 포함하지 않는다 (중첩 <a> = 레이아웃 파손)
export function baSliderHtml(beforeImg: string, afterImg: string, title: string, isMember: boolean, altBase?: string): string {
  const alt = altBase || title
  const beforeEl = beforeImg
    ? `<img src="/media/${esc(beforeImg)}" alt="${esc(alt)} 치료 전" loading="lazy" decoding="async" draggable="false" />`
    : `<span class="ba-slider-empty"><i class="fa-solid fa-image"></i></span>`
  const afterEl = isMember && afterImg
    ? `<img src="/media/${esc(afterImg)}" alt="${esc(alt)} 치료 후" loading="lazy" decoding="async" draggable="false" />`
    : isMember
      ? `<span class="ba-slider-empty"><i class="fa-solid fa-image"></i></span>`
      : ''
  return `<div class="ba-slider${isMember ? '' : ' is-locked'}" tabindex="0" role="img" aria-label="${esc(title)} 치료 전후 비교 슬라이더${isMember ? '' : ' (치료 후 사진은 로그인 시 확인 가능)'}">
      <div class="ba-slider-before">${beforeEl}</div>
      <div class="ba-slider-after">${afterEl}</div>
      <span class="ba-tag">Before</span>
      <span class="ba-tag ba-tag-after">After</span>
      ${isMember ? '' : `<span class="lock-badge"><i class="fa-solid fa-lock"></i> 로그인 시 확인</span>`}
      <div class="ba-slider-handle" aria-hidden="true"><span class="ba-slider-grip"><i class="fa-solid fa-arrows-left-right"></i></span></div>
    </div>`
}

// ============================================================
// 비포·애프터 상세 (DB cases) — 개별 URL /cases/:id
// ============================================================
export function DbCaseDetailPage(c: DbCase, others: DbCase[], isMember = false, relatedPosts: { slug: string; title: string }[] = []) {
  const txSlug = txSlugOfCategory(c.category)
  const myPath = `/cases/${c.id}`
  return html`
    <section class="page-hero" data-ghost="CASE">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><a href="/cases">진료사례</a><span class="sep">/</span><span>${esc(c.category)}</span></nav>
        <span class="eyebrow">${esc(c.category)} 사례</span>
        <h1 style="max-width:880px;font-size:clamp(1.5rem,3.4vw,2.2rem)">${esc(c.title)}</h1>
        <div class="post-meta">
          <span><i class="fa-solid fa-tooth"></i> ${esc(c.category)}</span>
          ${c.age_group ? html`<span>${esc(c.age_group)}</span>` : ''}
          ${c.gender ? html`<span>${esc(c.gender)}</span>` : ''}
          ${c.area ? html`<span><i class="fa-solid fa-location-dot"></i> ${esc(c.area)}</span>` : ''}
          <span><i class="fa-regular fa-calendar"></i> ${fmtDate(c.created_at)}</span>
        </div>
      </div>
    </section>

    <section class="pad">
      <div class="container" style="max-width:920px">
        ${isMember
          ? html`<div class="notice-box reveal" style="margin-bottom:28px">
          <i class="fa-solid fa-circle-check" style="color:var(--brand)"></i>
          <div>회원님은 치료 전·후 사진을 모두 확인하실 수 있습니다. 치료 결과는 환자 개인의 상태에 따라 차이가 있을 수 있습니다.</div>
        </div>`
          : html`<div class="notice-box reveal" style="margin-bottom:28px">
          <i class="fa-solid fa-circle-info"></i>
          <div>의료법에 따라 치료 후(After) 사진은 <a href="/login?redirect=${encodeURIComponent(myPath)}" style="color:var(--acc);font-weight:700">로그인</a> 후 확인하실 수 있습니다. 치료 결과는 환자 개인의 상태에 따라 차이가 있을 수 있습니다. <a href="/signup?redirect=${encodeURIComponent(myPath)}" style="color:var(--acc);font-weight:700">회원가입 →</a></div>
        </div>`}

        <div class="case-detail-slider reveal">
          ${raw(baSliderHtml(c.before_img, c.after_img, c.title, isMember, c.category))}
          ${isMember
            ? html`<p class="ba-slider-hint"><i class="fa-solid fa-arrows-left-right"></i> 가운데 손잡이를 좌우로 움직여 치료 전후를 비교해 보세요.</p>`
            : html`<p class="ba-slider-hint"><i class="fa-solid fa-lock"></i> 치료 후(After) 사진은 <a href="/login?redirect=${encodeURIComponent(myPath)}" style="color:var(--acc);font-weight:700">로그인</a> 후 선명하게 확인하실 수 있습니다.</p>`}
        </div>

        ${c.description
          ? html`
        <div class="post-body reveal" style="margin-top:32px">
          <p class="case-summary" style="font-size:0.98rem;line-height:1.9;color:var(--ink-2);white-space:pre-line">${esc(c.description)}</p>
        </div>`
          : html`
        <div class="post-body reveal" style="margin-top:32px">
          <p class="case-summary">${esc(c.category)} 진료사례입니다. 담당 의료진은 ${DOCTORS[0].name} ${DOCTORS[0].title}이며, 치료 전 사진은 공개, 치료 후 사진은 로그인 후 확인하실 수 있습니다.</p>
        </div>`}
        ${relatedPosts.length
          ? html`
        <div class="reveal" style="margin-top:28px">
          <h2 class="h4" style="margin-bottom:10px">${esc(c.category)} 관련 칼럼</h2>
          <div class="side-links">${raw(relatedPosts.map((p) => `<a href="/blog/${esc(p.slug)}">${esc(p.title)} <i class="fa-solid fa-arrow-right"></i></a>`).join(''))}</div>
        </div>`
          : ''}

        <p class="post-disclaimer reveal" style="margin-top:24px">본 사례는 정보 제공을 위한 것으로, 치료 방법·기간·결과는 환자 개인의 구강 상태에 따라 차이가 있을 수 있습니다. 정확한 진단과 치료 계획은 반드시 내원하여 전문의와 상담하시기 바랍니다.</p>

        <div style="margin-top:40px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <a href="/cases" class="btn btn-ghost"><i class="fa-solid fa-list"></i> 사례 목록</a>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            ${txSlug ? html`<a href="/treatments/${txSlug}" class="btn btn-ghost">${esc(c.category)} 진료 안내 <i class="fa-solid fa-arrow-right"></i></a>` : ''}
            <a href="/reservation" class="btn btn-primary">예약 문의 <i class="fa-solid fa-arrow-right"></i></a>
          </div>
        </div>

        ${others.length
          ? html`
        <div style="margin-top:56px">
          <h2 class="h4" style="margin-bottom:16px">다른 진료사례</h2>
          <div class="ba-grid">
            ${raw(
              others
                .slice(0, 3)
                .map(
                  (o) => `
            <a href="/cases/${o.id}" class="ba-card">
              ${baSliderHtml(o.before_img, o.after_img, o.title, isMember, o.category)}
              <div class="ba-body">
                <h3 class="h4">${esc(o.title)}</h3>
                <div class="ba-meta"><span>${esc(o.category)}</span>${o.age_group ? `<span>${esc(o.age_group)}</span>` : ''}</div>
              </div>
            </a>`
                )
                .join('')
            )}
          </div>
        </div>`
          : ''}
      </div>
    </section>
  `
}

// ============================================================
// 비포·애프터 (DB cases) — 의료광고법: After는 내원 확인 안내
// ============================================================
export function DbCasesPage(rows: DbCase[], activeCat?: string, isMember = false) {
  const cats = Object.keys(CAT_TO_TX).filter((k, i, a) => a.findIndex((x) => CAT_TO_TX[x] === CAT_TO_TX[k]) === i)
  const listPath = activeCat ? `/cases?cat=${encodeURIComponent(activeCat)}` : '/cases'
  return html`
    <section class="page-hero" data-ghost="CASES">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>진료사례</span></nav>
        <span class="eyebrow">진료 사례</span>
        <h1>비포 · <span class="grad">애프터</span></h1>
        <p class="ph-sub">실제 진료 사례를 통해 마곡베스트치과의 진료를 확인하실 수 있습니다.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        ${isMember
          ? html`<div class="notice-box reveal" style="margin-bottom:24px">
          <i class="fa-solid fa-circle-check" style="color:var(--brand)"></i>
          <div>회원님은 치료 전·후 사진을 모두 확인하실 수 있습니다. 치료 결과는 환자 개인의 상태에 따라 차이가 있을 수 있습니다.</div>
        </div>`
          : html`<div class="notice-box reveal" style="margin-bottom:24px">
          <i class="fa-solid fa-circle-info"></i>
          <div>의료법에 따라 치료 후(After) 사진은 <a href="/login?redirect=${encodeURIComponent(listPath)}" style="color:var(--acc);font-weight:700">로그인</a> 후 확인하실 수 있습니다. 치료 결과는 환자 개인의 상태에 따라 차이가 있을 수 있습니다. <a href="/signup?redirect=${encodeURIComponent(listPath)}" style="color:var(--acc);font-weight:700">회원가입 →</a></div>
        </div>`}

        <nav class="case-filter reveal" aria-label="진료 과목별 사례 필터" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:32px">
          <a href="/cases" class="t-area-chip${!activeCat ? ' is-active' : ''}" style="${!activeCat ? 'background:var(--brand);color:#fff;border-color:var(--brand)' : ''}">전체</a>
          ${raw(cats.map((cat) => `<a href="/cases?cat=${encodeURIComponent(cat)}" class="t-area-chip${activeCat === cat ? ' is-active' : ''}" style="${activeCat === cat ? 'background:var(--brand);color:#fff;border-color:var(--brand)' : ''}">${esc(cat)}</a>`).join(''))}
        </nav>

        ${rows.length === 0
          ? html`
        <div class="ba-grid" aria-label="준비 중인 진료 사례">
          ${raw(
            [
              { cat: '임플란트', desc: '자연치아 보존을 먼저 살핀 뒤 진행한 임플란트 사례가 준비 중입니다.' },
              { cat: '충치치료', desc: '치아 삭제를 최소화한 단계별 충치치료 사례가 준비 중입니다.' },
              { cat: '심미치료', desc: '자연스러운 색과 형태를 살린 심미치료 사례가 준비 중입니다.' }
            ]
              .map(
                (c, i) => `
            <div class="ba-card ba-coming reveal reveal-d${i + 1}">
              <div class="ba-images">
                <div class="ba-img"><span class="ba-tag">Before</span><span class="ba-soon"><i class="fa-regular fa-clock"></i>준비 중</span></div>
                <div class="ba-img locked"><div class="lock-ui"><i class="fa-solid fa-lock"></i><span>회원가입 시<br />확인 가능</span></div></div>
              </div>
              <div class="ba-body">
                <h2 class="h4">${c.cat} 사례</h2>
                <div class="ba-meta"><span>${c.cat}</span><span>순차 공개 예정</span></div>
                <p style="margin-top:10px;font-size:0.88rem;color:var(--ink-2);line-height:1.7">${c.desc}</p>
              </div>
            </div>`
              )
              .join('')
          )}
        </div>
        <p style="text-align:center;color:var(--ink-3);margin-top:36px;font-size:0.9rem">실제 진료 사례는 환자분 동의 절차를 거쳐 순차적으로 공개됩니다. 치료 후(After) 사진은 회원가입 후 확인하실 수 있으며, 자세한 상담이 필요하시다면 <a href="/reservation" style="color:var(--acc);font-weight:700">내원 예약</a>을 이용해 주세요.</p>`
          : html`
        <div class="ba-grid">
          ${raw(
            rows
              .map(
                (c) => `
            <a href="/cases/${c.id}" class="ba-card reveal" aria-label="${esc(c.title)} 사례 자세히 보기">
              ${baSliderHtml(c.before_img, c.after_img, c.title, isMember, c.category)}
              <div class="ba-body">
                <h2 class="h4">${esc(c.title)}</h2>
                <div class="ba-meta">
                  <span>${esc(c.category)}</span>
                  ${c.age_group ? `<span>${esc(c.age_group)}</span>` : ''}
                  ${c.gender ? `<span>${esc(c.gender)}</span>` : ''}
                  ${c.area ? `<span><i class="fa-solid fa-location-dot"></i> ${esc(c.area)}</span>` : ''}
                </div>
                ${c.description ? `<p style="margin-top:10px;font-size:0.88rem;color:var(--ink-2);line-height:1.7;white-space:pre-line">${esc(c.description)}</p>` : ''}
                <span class="ba-more">자세히 보기 <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>
              </div>
            </a>`
              )
              .join('')
          )}
        </div>`}
      </div>
    </section>
  `
}
