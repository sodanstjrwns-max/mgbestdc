import { html, raw } from 'hono/html'
import { columnHubNote } from '../data/hub-link'
import { CLINIC, getTreatment, DOCTORS } from '../data/clinic'
import { BLOG_POSTS, BLOG_CATEGORIES, catByName, sortedPosts, getPost, type BlogPost } from '../data/blog'
import { postAuthorBox } from './cms'
import { isClinicPublishedStaticPost } from '../data/authorship'

// 날짜 표기: 2026-05-28 → 2026.05.28
const fmtDate = (d: string) => d.replace(/-/g, '.')

// ============================================================
// 블로그 목록
// ============================================================
// DB 칼럼 (관리자 작성) — 목록에 함께 노출
type DbPostLite = { slug: string; title: string; excerpt: string; category: string; published_at: string; created_at: string; thumbnail?: string; content_html?: string }
const escHtml = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ------------------------------------------------------------
// 칼럼 카드 사진 (2026-12-01 원장 요청: 사진이 먼저 보이는 카드형 목록)
// 우선순위: 대표 이미지(thumbnail) → 본문 첫 이미지 → 같은 진료 분야의 병원 실사(2026-11 촬영본)
// R2(/media/…) 이미지는 목록용 축소본 /media/thumb/<키>.webp 를 쓴다(없으면 /media 라우트가 원본으로 대신 응답)
// ------------------------------------------------------------
const TOPIC_IMG: Record<string, string> = {
  implant: 'tx-implant', cavity: 'core-cavity', cosmetic: 'tx-cosmetic', ortho: 'tx-ortho', tmj: 'tx-tmj',
  gum: 'tx-gum', prosthesis: 'tx-prosthesis', extraction: 'tx-extraction', preventive: 'life-smile', news: 'hero-lobby'
}
const topicImg = (category: string) => `/static/img/p2612/${TOPIC_IMG[catByName(category)?.slug || ''] || 'consult'}-720.webp`
export function columnCardImg(p: { category?: string; thumbnail?: string; content_html?: string }): string {
  const mediaThumb = (key: string) => `/media/thumb/${key}.webp`
  if (p.thumbnail) return mediaThumb(p.thumbnail)
  const src = (p.content_html || '').match(/<img\b[^>]*\ssrc=["']([^"']+)["']/i)?.[1] || ''
  if (src.startsWith('/media/') && !src.startsWith('/media/thumb/')) return mediaThumb(src.slice(7))
  if (/^https:\/\//.test(src)) return src
  return topicImg(p.category || '')
}

type ColumnCard = { href: string; title: string; excerpt: string; category: string; date: string; img: string }
function columnCardHtml(c: ColumnCard, i: number): string {
  const ex = c.excerpt.length > 96 ? c.excerpt.slice(0, 96) + '…' : c.excerpt
  return `
            <a href="${c.href}" class="col-card reveal reveal-d${(i % 3) + 1}">
              <span class="cc-img"><img src="${escHtml(c.img)}" alt="" width="720" height="480" ${i < 3 ? '' : 'loading="lazy"'} decoding="async" /></span>
              <span class="cc-body">
                <span class="cc-meta"><span class="cc-cat">${escHtml(c.category || '칼럼')}</span><time datetime="${escHtml(c.date)}">${fmtDate(c.date)}</time></span>
                <h2>${escHtml(c.title)}</h2>
                <span class="cc-ex">${escHtml(ex)}</span>
                <span class="cc-by">${CLINIC.shortName}</span>
              </span>
            </a>`
}

export function BlogListPage(activeCat?: string, dbPosts: DbPostLite[] = []) {
  const posts = sortedPosts().filter((p) => !activeCat || p.category === activeCat)
  const dbFiltered = dbPosts.filter((p) => !activeCat || p.category === activeCat)
  // 토픽 허브: 카테고리가 진료 토픽이면 해당 진료 페이지로 역링크
  const activeCatDef = activeCat ? catByName(activeCat) : undefined
  const topicTx = activeCatDef && activeCatDef.slug !== 'news' ? getTreatment(activeCatDef.slug) : undefined
  // 관리자 칼럼 + 기본 칼럼을 한 목록으로 — 최신 글 먼저
  const cards: ColumnCard[] = [
    ...dbFiltered.map((p) => ({
      href: `/blog/${escHtml(p.slug)}`,
      title: p.title,
      excerpt: p.excerpt || '',
      category: p.category || '칼럼',
      date: (p.published_at || p.created_at || '').slice(0, 10),
      img: columnCardImg(p)
    })),
    ...posts.map((p) => ({ href: `/blog/${p.slug}`, title: p.title, excerpt: p.excerpt, category: p.category, date: p.date, img: topicImg(p.category) }))
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

  return html`
    <section class="page-hero" data-ghost="COLUMN">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>건강칼럼</span></nav>
        <span class="eyebrow">건강 칼럼</span>
        <h1>건강 <span class="grad">칼럼</span></h1>
        <p class="ph-sub">${CLINIC.shortName}가 전하는 치아 건강 이야기. 임플란트·충치치료·심미치료부터 일상 속 구강 관리까지,<br />정확하고 도움이 되는 정보를 꾸준히 업데이트합니다.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        <!-- 카테고리 필터 -->
        <nav class="blog-cats reveal" aria-label="칼럼 분류">
          <a href="/blog" class="${!activeCat ? 'on' : ''}">전체</a>
          ${raw(
            BLOG_CATEGORIES.map(
              (c) => `<a href="/blog/category/${c.slug}" class="${activeCat === c.name ? 'on' : ''}">${c.name}</a>`
            ).join('')
          )}
        </nav>

        ${
          topicTx
            ? raw(`
        <div class="notice-box reveal" style="margin-bottom:28px">
          <i class="fa-solid fa-tooth"></i>
          <div>${topicTx.name}에 대해 체계적으로 정리된 진료 안내도 함께 확인해 보세요. <a href="/treatments/${topicTx.slug}" style="color:var(--acc);font-weight:700">${topicTx.name} 진료 안내 →</a> &nbsp;|&nbsp; <a href="/cases" style="color:var(--acc);font-weight:700">치료사례 보기 →</a></div>
        </div>`)
            : ''
        }

        <!-- 칼럼 사진 카드 그리드 -->
        <div class="col-grid">
          ${raw(cards.map(columnCardHtml).join(''))}
        </div>

        ${
          posts.length === 0 && dbFiltered.length === 0
            ? raw(`<p style="color:var(--fg-3);text-align:center;padding:60px 0">해당 분류의 칼럼이 아직 없습니다.</p>`)
            : ''
        }
      </div>
    </section>

    <section class="pad-sm"><div class="cta-band">
      <div class="reveal" style="text-align:center">
        <span class="label">궁금한 점이 있으신가요?</span>
        <h2>궁금한 점이 있으신가요?</h2>
        <p>칼럼에서 다루지 못한 궁금증은 진료실에서 직접 안내해 드립니다. 부담 없이 문의해 주세요.</p>
        <div class="cta-actions">
          <a href="/reservation" class="btn btn-primary btn-lg">예약 문의하기 <i class="fa-solid fa-arrow-right"></i></a>
          <a href="tel:${CLINIC.phoneRaw}" class="btn btn-ghost btn-lg">${CLINIC.phone}</a>
        </div>
      </div>
    </div></section>
  `
}

// ============================================================
// 블로그 상세
// ============================================================
export function BlogDetailPage(post: BlogPost) {
  const related = post.related.map((s) => getTreatment(s)).filter(Boolean)
  const others = sortedPosts().filter((p) => p.slug !== post.slug).slice(0, 3)
  const doctor = DOCTORS[0]
  // 정적 칼럼은 대행사 작성 → 병원 발행 표시 (data/authorship.ts)
  const clinic = isClinicPublishedStaticPost(post.slug)

  return html`
    <article>
      <section class="page-hero" data-ghost="COLUMN">
        <div class="container">
          <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><a href="/blog">건강칼럼</a><span class="sep">/</span><span>${post.category}</span></nav>
          <span class="eyebrow">${post.category}</span>
          <h1 style="max-width:880px">${post.title}</h1>
          <div class="post-meta">
            ${clinic ? html`<span><i class="fa-solid fa-hospital"></i> ${CLINIC.shortName}</span>` : html`<span><i class="fa-solid fa-user-doctor"></i> ${doctor.name} ${doctor.title}</span>`}
            <span><i class="fa-regular fa-calendar"></i> ${fmtDate(post.date)}</span>
            <span><i class="fa-regular fa-clock"></i> 약 ${post.readMin}분</span>
          </div>
        </div>
      </section>

      <section class="pad">
        <div class="container">
          <div class="t-detail-grid">
            <div class="post-body">
              <p class="post-lead answer-summary">${post.lead}</p>

              ${raw(
                post.sections
                  .map(
                    (s) => `
                <div class="t-section reveal">
                  <h2>${s.h}</h2>
                  <p>${s.p}</p>
                </div>`
                  )
                  .join('')
              )}

              <!-- 핵심 요약 (AEO 친화 박스) -->
              <div class="post-takeaway reveal">
                <span class="pt-label"><i class="fa-solid fa-lightbulb"></i> 핵심 요약</span>
                <p>${post.takeaway}</p>
              </div>

              ${
                post.faqs
                  ? raw(`
              <div class="t-section reveal">
                <h2>자주 묻는 질문</h2>
                <div class="faq-list">
                  ${post.faqs
                    .map(
                      (f) => `
                    <details class="faq-item">
                      <summary><span style="display:flex;gap:12px;align-items:center"><span class="q-ico">Q</span>${f.q}</span></summary>
                      <div class="faq-a">${f.a}</div>
                    </details>`
                    )
                    .join('')}
                </div>
              </div>`)
                  : ''
              }

              <!-- 태그 -->
              <div class="post-tags reveal">
                ${raw(post.tags.map((t) => `<span class="ptag">#${t}</span>`).join(''))}
              </div>

              <!-- 지역 안내: "마곡 치과" 허브 링크 (2026-10-08) -->
              ${raw(columnHubNote(post.slug, related[0]?.name))}

              <!-- 의료광고법 안내 -->
              <p class="post-disclaimer">본 칼럼은 일반적인 정보 제공을 위한 것으로, 진단·치료 효과는 환자 개인의 상태에 따라 차이가 있을 수 있습니다. 정확한 진단과 치료 계획은 반드시 내원하여 전문의와 상담하시기 바랍니다.</p>
              ${raw(postAuthorBox(post.updated || post.date, clinic))}
            </div>

            <aside class="t-sidebar">
              <div class="side-card brand">
                <h3 class="h4">상담 예약</h3>
                <p>칼럼 내용에 대해 더 궁금한 점이 있으신가요? 정확한 진단을 통해 안내드립니다.</p>
                <a href="/reservation" class="btn btn-white" style="width:100%" data-cta="article-end"><i class="fa-solid fa-calendar-check"></i> 예약 문의</a>
                <a href="tel:${CLINIC.phoneRaw}" class="btn" style="width:100%;margin-top:10px;background:rgba(255,255,255,0.12);color:#fff" data-cta="article-end"><i class="fa-solid fa-phone"></i> ${CLINIC.phone}</a>
              </div>

              ${
                related.length
                  ? raw(`
              <div class="side-card">
                <h3 class="h4">관련 진료</h3>
                <div class="side-links">
                  ${related.map((r: any) => `<a href="/treatments/${r.slug}"><i class="fa-solid ${r.icon}"></i> ${r.name} <i class="fa-solid fa-arrow-right" style="margin-left:auto"></i></a>`).join('')}
                </div>
              </div>`)
                  : ''
              }

              <div class="side-card">
                <h3 class="h4">다른 칼럼</h3>
                <div class="side-links">
                  ${raw(others.map((o) => `<a href="/blog/${o.slug}">${o.title} <i class="fa-solid fa-arrow-right"></i></a>`).join(''))}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </article>
  `
}

// ============================================================
// JSON-LD: BlogPosting / Article (AI·검색 노출 핵심)
// ============================================================
export function blogPostingSchema(post: BlogPost, siteUrl: string) {
  const clinic = isClinicPublishedStaticPost(post.slug)
  return {
    '@context': 'https://schema.org',
    '@type': ['BlogPosting', 'MedicalWebPage'],
    '@id': `${siteUrl}/blog/${post.slug}/#article`,
    headline: post.title,
    description: post.excerpt,
    url: `${siteUrl}/blog/${post.slug}`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${siteUrl}/blog/${post.slug}` },
    image: `${siteUrl}/static/img/og.png`,
    datePublished: post.date,
    dateModified: post.updated || post.date,
    inLanguage: 'ko-KR',
    keywords: post.tags.join(', '),
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.answer-summary'] },
    // 원장 작성 근거 없는 글 → author = 병원(Organization @id), reviewedBy 없음 (data/authorship.ts)
    ...(clinic
      ? { author: { '@id': `${siteUrl}/#organization` } }
      : {
          author: {
            '@type': 'Physician',
            '@id': `${siteUrl}/doctors/${DOCTORS[0].slug}/#physician`,
            name: `${DOCTORS[0].name} ${DOCTORS[0].title}`,
            jobTitle: CLINIC.directorCredential,
            url: `${siteUrl}/doctors/${DOCTORS[0].slug}`,
            worksFor: { '@type': 'Dentist', name: CLINIC.name, '@id': `${siteUrl}/#organization` }
          },
          reviewedBy: { '@id': `${siteUrl}/doctors/${DOCTORS[0].slug}/#physician` }
        }),
    publisher: { '@id': `${siteUrl}/#organization` },
    isPartOf: [{ '@id': `${siteUrl}/#website` }, { '@type': 'Blog', '@id': `${siteUrl}/blog#blog`, name: `${CLINIC.shortName} 건강칼럼`, url: `${siteUrl}/blog` }],
    // 관련 진료 페이지의 MedicalProcedure @id (없으면 분류명)
    about: post.related && post.related[0]
      ? { '@type': 'MedicalProcedure', '@id': `${siteUrl}/treatments/${post.related[0]}#procedure`, name: getTreatment(post.related[0])?.name || post.category, url: `${siteUrl}/treatments/${post.related[0]}` }
      : { '@type': 'MedicalCondition', name: post.category },
    medicalAudience: { '@type': 'MedicalAudience', audienceType: 'Patient' }
  }
}

// JSON-LD: 글 하단 FAQ (AEO)
export function blogFaqSchema(post: BlogPost) {
  if (!post.faqs || !post.faqs.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `https://mgbestdc.kr/blog/${post.slug}#faq`,
    mainEntity: post.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  }
}

// JSON-LD: 블로그 목록 (Blog)
export function blogListSchema(siteUrl: string, dbPosts: { slug: string; title: string; published_at?: string; created_at?: string }[] = [], activeCat?: string) {
  // 목록 화면과 같은 순서·같은 글(정적 칼럼 + 관리자 작성 DB 칼럼) — CollectionPage + ItemList
  const items = [
    ...dbPosts.map((p) => ({ url: `${siteUrl}/blog/${p.slug}`, name: p.title, d: String(p.published_at || p.created_at || '').slice(0, 10) })),
    ...sortedPosts().filter((p) => !activeCat || p.category === activeCat).map((p) => ({ url: `${siteUrl}/blog/${p.slug}`, name: p.title, d: p.date }))
  ].sort((a, b) => (b.d || '').localeCompare(a.d || ''))
  const catDef = activeCat ? catByName(activeCat) : undefined
  const pageUrl = catDef ? `${siteUrl}/blog/category/${catDef.slug}` : `${siteUrl}/blog`
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${pageUrl}#collection`,
    url: pageUrl,
    name: activeCat ? `${activeCat} 칼럼` : `${CLINIC.shortName} 건강칼럼`,
    inLanguage: 'ko-KR',
    isPartOf: { '@id': `${siteUrl}/#website` },
    publisher: { '@id': `${siteUrl}/#organization` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: it.url, name: it.name }))
    }
  }
}
