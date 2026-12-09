import { Hono } from 'hono'
import { html } from 'hono/html'
import { Layout, breadcrumbSchema, SITE_URL } from './components/layout'
import { CLINIC, TREATMENTS, getTreatment, DOCTORS, AREAS, AREA_TREATMENTS, CORE_TREATMENTS, GENERAL_TREATMENTS, GENERAL_FAQS } from './data/clinic'
import { HomePage } from './pages/home'
import { MagokHubPage, magokHubSchemas, MAGOK_HUB_TITLE, MAGOK_HUB_DESC, MAGOK_HUB_PATH, MAGOK_HUB_DATE } from './pages/area-hub'
import { TreatmentsListPage, TreatmentDetailPage, procedureSchema, treatmentFaqSchema, treatmentWebPageSchema, txLastReviewed, TX_LAST_REVIEWED } from './pages/treatments'
import { DoctorsListPage, DoctorDetailPage, personSchema } from './pages/doctors'
import { StoryPage, storySchema } from './pages/story'
import {
  AboutHubPage, MissionPage, DirectionsPage, PricingPage, FacilityPage, FaqPage, faqPageSchema,
  ReservationPage, AreaPage, areaSchema, areaFaqSchema, areaWebPageSchema, buildPricingSections, type DbFee,
  PRICING_SECTIONS, PRICING_FAQS, type FeeSection
} from './pages/info'
import { MAGOK_CARDS, MAGOK_EXTRA_TREATMENTS, magokCard, magokCardImg, magokItemListSchema, txOgImage } from './data/magok-cards'
import { BlogListPage, BlogDetailPage, blogPostingSchema, blogFaqSchema, blogListSchema } from './pages/blog'
import { BLOG_POSTS, BLOG_CATEGORIES, getPost, catByName } from './data/blog'
import { CONTENT_DATES, latestDate } from './data/content-dates'
import { isClinicPublishedDbPost, isClinicPublishedStaticPost } from './data/authorship'
import { isGoogleCrawler, isGoogleHiddenPath, GOOGLE_HIDE_HEADER } from './google-hide'
import { installGoogleSitemap } from './google-sitemap'
import { NoticeListPage, NoticeDetailPage, DbColumnDetailPage, DbCasesPage, DbCaseDetailPage, dbBlogPostingSchema, noticeSchema, txSlugOfCategory, kstIso, type DbPost, type DbCase } from './pages/cms'
import { AdminShell, AdminPostList, AdminPostEditor, AdminCases, AdminReservations, AdminFees, AdminPopups, type DbPopup } from './pages/admin'
import { loadHomePopups, homePopup } from './popup'
import { registerPopupAdmin } from './popup-admin'
import { AdminStats, fetchSiteStats, STATS_TOKEN, MASTER_KEY } from './pages/stats'
import { SignupPage, LoginPage } from './pages/member'
import { hashPassword, verifyPassword, createSessionToken, getSessionUser, sessionSecret, sessionCookieHeader, clearSessionCookieHeader, isValidEmail } from './auth'

type Bindings = {
  DB: D1Database
  R2: R2Bucket
  ADMIN_KEY?: string
  SESSION_SECRET?: string
  RESEND_API_KEY?: string       // Resend 이메일 발송 키 (예약 알림)
  NOTIFICATION_EMAIL?: string   // 예약 알림 수신 메일 (원장)
}

const app = new Hono<{ Bindings: Bindings }>()

// 구글용 사이트맵 정리 (2026-12-09) — 구글 크롤러에는 가린 주소를 뺀 사이트맵, /sitemap-cleanup.xml 은 서치 콘솔 제출용. 설명은 google-sitemap.ts
installGoogleSitemap(app, { isCrawler: isGoogleCrawler, isHidden: isGoogleHiddenPath, hiddenSince: '2026-11-10' })

// 구글 전용 검색 제외 (2026-11-10) — 맨 바깥 미들웨어. 구글 크롤러 + 대상 경로 + 200 HTML 일 때만
// 응답 헤더 X-Robots-Tag: googlebot: noindex. 그 밖의 요청(네이버·일반 방문자)은 아무것도 바꾸지 않는다.
// 대상 경로·배경·되돌리는 방법: src/google-hide.ts
app.use('*', async (c, next) => {
  await next()
  if (!isGoogleCrawler(c.req.header('User-Agent'))) return
  if (c.res.status !== 200) return
  if (!(c.res.headers.get('Content-Type') || '').includes('text/html')) return
  if (!isGoogleHiddenPath(new URL(c.req.url).pathname)) return
  c.header('X-Robots-Tag', GOOGLE_HIDE_HEADER)
})

// 끝 슬래시 URL(/area/xxx/, /reservation/)은 404가 나서 GSC에 오류로 잡힘 → 슬래시 없는 정규 URL로 301
app.use('*', async (c, next) => {
  const url = new URL(c.req.url)
  if (url.pathname.length > 1 && url.pathname.endsWith('/') && !url.pathname.startsWith('/api/')) {
    url.pathname = url.pathname.replace(/\/+$/, '')
    return c.redirect(url.toString(), 301)
  }
  await next()
})

// SEO: 메타 디스크립션 최적화 — 짧으면(40자 미만) 병원 소개 문구를 덧붙여 50~160자 확보
function seoDesc(base: string, suffix: string): string {
  const t = (base || '').replace(/\s+/g, ' ').trim()
  // 70자 미만이면 꼬리(병원·페이지 안내)를 붙여 80자 안팎으로 (2026-12-09 구조 점검: description 70~160자)
  if (t.length >= 70) return t.length > 160 ? t.slice(0, 157) + '…' : t
  const merged = `${t} ${suffix}`.trim()
  return merged.length > 160 ? merged.slice(0, 157) + '…' : merged
}

// title 65자 초과 시 뒤쪽 꼬리(병원명)부터 줄인다 — 앞쪽 글 제목은 유지
function seoTitle(main: string, tail: string): string {
  const full = `${main} | ${tail}`
  if (full.length <= 65) return full
  return main.length <= 65 ? main : main.slice(0, 64) + '…'
}

// 보안 헤더 (동적 HTML 응답 — 정적 자산은 public/_headers)
app.use('*', async (c, next) => {
  // 도메인 정규화: pages.dev·www → mgbestdc.kr 301 (SEO 신호 단일화)
  // 미리보기 배포(*.magok-best-dental.pages.dev 해시 서브도메인)와 로컬은 제외
  const url = new URL(c.req.url)
  if (url.hostname === 'magok-best-dental.pages.dev' || url.hostname === 'www.mgbestdc.kr') {
    url.hostname = 'mgbestdc.kr'
    url.protocol = 'https:'
    return c.redirect(url.toString(), 301)
  }
  await next()
  // 동적 HTML은 항상 재검증 — 글 수정 후 이전 JSON-LD·본문이 캐시에 남지 않도록 보장
  const ct = c.res.headers.get('Content-Type') || ''
  if (ct.includes('text/html') && !c.res.headers.get('Cache-Control')) {
    c.header('Cache-Control', 'no-cache, must-revalidate')
  }
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('X-Frame-Options', 'SAMEORIGIN')
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (new URL(c.req.url).protocol === 'https:') c.header('Strict-Transport-Security', 'max-age=31536000')
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
})

// ============================================================
// 메인
// ============================================================
app.get('/', async (c) => {
  const member = await getSessionUser(c)
  let homeCases: DbCase[] = []
  // 홈 팝업 배너(관리자 「팝업 배너」) — 사례 조회와 동시에 읽는다(30초 메모리, 실패 시 팝업 없음). src/popup.ts
  const popupsP = loadHomePopups(c.env?.DB)
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare("SELECT * FROM cases WHERE status = 'published' ORDER BY created_at DESC LIMIT 3").all()
      homeCases = (res.results || []) as any
    }
  } catch (e) { /* 테이블 미생성 시 빈 목록 */ }
  const popups = await popupsP
  return c.html(
    Layout(
      {
        // 2026-10-08: 대표 키워드 "마곡 치과"를 title 맨 앞에 (지역 SEO 웨이브 §1)
        title: `마곡 치과 | ${CLINIC.name} — ${CLINIC.directions}, 임플란트·교정·심미치료`,
        description: `마곡·마곡나루 치과를 찾으신다면 — ${CLINIC.directions}, ${CLINIC.directorCredential}가 상담부터 치료까지 책임지는 1인 책임 진료. 임플란트·충치치료·심미치료·투명교정. 월·목 야간 20:30, 토요일 진료.`,
        path: '/',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            '@id': SITE_URL + '/#website',
            name: CLINIC.name,
            alternateName: '마곡베스트치과',
            url: SITE_URL,
            inLanguage: 'ko',
            publisher: { '@id': SITE_URL + '/#organization' },
            potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/treatments?q={query}`, 'query-input': 'required name=query' }
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            '@id': SITE_URL + '/#webpage',
            url: SITE_URL,
            name: `${CLINIC.name} — 마곡 치과`,
            isPartOf: { '@id': SITE_URL + '/#website' },
            about: { '@id': SITE_URL + '/#organization' },
            inLanguage: 'ko',
            speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.hero-sub'] },
            primaryImageOfPage: { '@type': 'ImageObject', url: SITE_URL + '/static/img/og.png', width: 1200, height: 630 }
          },
          {
            '@context': 'https://schema.org',
            '@type': 'VideoObject',
            '@id': SITE_URL + '/#hero-video',
            name: `${CLINIC.name} 브랜딩 영상`,
            description: `${CLINIC.name} 진료 공간과 상담 모습을 담은 브랜딩 영상. ${CLINIC.directions}.`,
            thumbnailUrl: SITE_URL + '/static/img/p2612/hero-lobby.webp',
            contentUrl: SITE_URL + '/media/video/branding-hero.mp4',
            uploadDate: '2026-07-01',
            inLanguage: 'ko',
            publisher: { '@id': SITE_URL + '/#organization' }
          },
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            '@id': SITE_URL + '/#core-treatments',
            name: '중점 진료',
            itemListElement: CORE_TREATMENTS.map((t, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: t.name,
              url: SITE_URL + '/treatments/' + t.slug
            }))
          },
          // 홈 "마곡 치과 진료 안내" 사진 카드 6장과 1:1 (2026-10-14)
          magokItemListSchema(SITE_URL, SITE_URL + '/#magok-cards'),
          // 홈 FAQ 섹션과 동일 내용 (GENERAL_FAQS) — AEO·리치결과용
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            '@id': SITE_URL + '/#faq',
            inLanguage: 'ko',
            mainEntity: GENERAL_FAQS.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a }
            }))
          },
          breadcrumbSchema([{ name: '홈', path: '/' }])
        ]
      },
      HomePage(homeCases, !!member),
      { member, overlay: homePopup(popups) }
    )
  )
})

// ============================================================
// 소개 허브 (/about) — 소개 카테고리 진입점
// ============================================================
app.get('/about', (c) =>
  c.html(
    Layout(
      {
        title: `소개 | ${CLINIC.name} (${CLINIC.station} 도보 3분)`,
        description: `${CLINIC.name} 소개 — 병원소개·의료진·시설·장비·오시는 길을 한눈에 확인하세요. ${CLINIC.addressShort}, ${CLINIC.directions}.`,
        path: '/about',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '소개', path: '/about' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            '@id': SITE_URL + '/about#collection',
            name: `${CLINIC.name} 소개`,
            url: SITE_URL + '/about',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: '병원소개', url: SITE_URL + '/mission' },
                { '@type': 'ListItem', position: 2, name: '스토리', url: SITE_URL + '/story' },
                { '@type': 'ListItem', position: 3, name: '의료진 소개', url: SITE_URL + '/doctors' },
                { '@type': 'ListItem', position: 4, name: '시설·장비 안내', url: SITE_URL + '/facility' },
                { '@type': 'ListItem', position: 5, name: '오시는 길', url: SITE_URL + '/directions' }
              ]
            }
          }
        ]
      },
      AboutHubPage()
    )
  )
)

// ============================================================
// 병원소개
// ============================================================
app.get('/mission', (c) =>
  c.html(
    Layout(
      {
        title: `병원소개 | ${CLINIC.name}`,
        description: `${CLINIC.mission} ${CLINIC.vision}를 향한 마곡베스트치과의원의 철학과 가치를 소개합니다.`,
        path: '/mission',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '병원소개', path: '/mission' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            '@id': SITE_URL + '/mission#about',
            name: `${CLINIC.name} 병원소개`,
            url: SITE_URL + '/mission',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            mainEntity: { '@id': SITE_URL + '/#organization' },
            description: `${CLINIC.mission} — ${CLINIC.vision}`
          }
        ]
      },
      MissionPage()
    )
  )
)

// ============================================================
// 스토리 — 김민 대표원장 인터뷰 내러티브 (영상 히어로)
// ============================================================
app.get('/story', (c) =>
  c.html(
    Layout(
      {
        title: `스토리 | ${CLINIC.name}`,
        description: '강서구에서 나고 자란 김민 대표원장이 고향 마곡에 치과를 연 이유, 그리고 진료실에서 지키고 있는 원칙들을 소개합니다.',
        path: '/story',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '스토리', path: '/story' }]),
          storySchema(SITE_URL)
        ]
      },
      StoryPage()
    )
  )
)

// ============================================================
// 의료진
// ============================================================
app.get('/doctors', (c) =>
  c.html(
    Layout(
      {
        title: `의료진 소개 | ${CLINIC.name}`,
        description: `${CLINIC.name} 의료진 소개 — ${CLINIC.directorCredential} ${DOCTORS[0].name} 대표원장. 1인 책임 진료로 진단부터 사후 관리까지 함께합니다. ${CLINIC.directions}.`,
        path: '/doctors',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '의료진', path: '/doctors' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            '@id': SITE_URL + '/doctors#collection',
            name: `${CLINIC.name} 의료진 소개`,
            url: SITE_URL + '/doctors',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: DOCTORS.length,
              itemListElement: DOCTORS.map((d, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: `${d.name} ${d.title}`,
                url: `${SITE_URL}/doctors/${d.slug}`,
                item: { '@id': `${SITE_URL}/doctors/${d.slug}/#physician` }
              }))
            }
          },
          // 목록 화면에 보이는 정보(이름·직함·자격·소개·진료 분야·사진)만으로 Physician (2026-11-10)
          ...DOCTORS.map((d) => personSchema(d.slug, SITE_URL, { compact: true })).filter(Boolean) as object[]
        ]
      },
      DoctorsListPage()
    )
  )
)

app.get('/doctors/:slug', (c) => {
  const slug = c.req.param('slug')
  const d = DOCTORS.find((x) => x.slug === slug)
  if (!d) return c.notFound()
  const body = DoctorDetailPage(slug)
  if (!body) return c.notFound()
  const schema = personSchema(slug, SITE_URL)
  return c.html(
    Layout(
      {
        title: `${d.name} ${d.title} | ${CLINIC.name}`,
        description: `${d.credential}. ${d.intro.slice(0, 110)}`,
        path: `/doctors/${slug}`,
        ogType: 'profile',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '의료진', path: '/doctors' }, { name: d.name, path: `/doctors/${slug}` }]),
          ...(schema ? [schema] : [])
        ]
      },
      body
    )
  )
})

// ============================================================
// 진료
// ============================================================
app.get('/treatments', (c) =>
  c.html(
    Layout(
      {
        title: `진료 안내 | ${CLINIC.name}`,
        description: `임플란트·충치치료·심미치료·교정 등 마곡베스트치과의원의 전체 진료를 안내합니다. ${CLINIC.directions}.`,
        path: '/treatments',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '진료안내', path: '/treatments' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            '@id': SITE_URL + '/treatments#collection',
            name: `${CLINIC.name} 진료 안내`,
            url: SITE_URL + '/treatments',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: TREATMENTS.length,
              itemListElement: TREATMENTS.map((t, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: t.name,
                url: `${SITE_URL}/treatments/${t.slug}`
              }))
            }
          }
        ]
      },
      TreatmentsListPage()
    )
  )
)

// 진료 slug → 콘텐츠 카테고리명 매핑 (posts.category / cases.category 는 한글 카테고리명 저장)
const TOPIC_CAT: Record<string, string[]> = {
  implant: ['임플란트'],
  cavity: ['충치·신경치료', '충치치료'],
  cosmetic: ['심미치료'],
  ortho: ['교정', '교정치료'],
  tmj: ['턱관절', '턱관절치료'],
  gum: ['잇몸치료'],
  prosthesis: ['보철치료'],
  extraction: ['발치·사랑니'],
  preventive: ['예방·검진', '구강 관리']
}

app.get('/treatments/:slug', async (c) => {
  const slug = c.req.param('slug')
  const t = getTreatment(slug)
  if (!t) return c.notFound()
  const faqSchema = treatmentFaqSchema(t)
  // 토픽 허브: 같은 토픽의 치료사례·칼럼을 D1에서 조회 (진료 ↔ 사례 ↔ 칼럼 연결)
  let topicCases: DbCase[] = []
  let topicColumns: DbPost[] = []
  const cats = TOPIC_CAT[slug] || [t.name]
  try {
    if (c.env?.DB) {
      const ph = cats.map(() => '?').join(',')
      const [cs, col] = await Promise.all([
        c.env.DB.prepare(`SELECT * FROM cases WHERE status = 'published' AND category IN (${ph}) ORDER BY created_at DESC LIMIT 3`).bind(...cats).all(),
        c.env.DB.prepare(`SELECT * FROM posts WHERE type = 'column' AND status = 'published' AND category IN (${ph}) ORDER BY published_at DESC LIMIT 3`).bind(...cats).all()
      ])
      topicCases = (cs.results || []) as any
      topicColumns = (col.results || []) as any
    }
  } catch (e) {}
  return c.html(
    Layout(
      {
        // 2026-10-14: 지역으로 시작("마곡 X 진료 안내") — /area/magok-* ("마곡 X | 선택 기준")과 겹치지 않게
        title: `마곡 ${t.name} 진료 안내 | 과정·FAQ — ${CLINIC.name}`,
        description: `${t.tagline}. ${t.summary.slice(0, 130)}`,
        path: `/treatments/${slug}`,
        ogType: 'article',
        // og = 본문 히어로 사진의 1200×630 파생본 (예전엔 로고 og.png)
        ...(txOgImage(slug) ? { ogImage: txOgImage(slug), ogImageWidth: 1200, ogImageHeight: 630, ogImageAlt: `마곡 ${t.name} 진료 — ${CLINIC.name}` } : {}),
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '진료안내', path: '/treatments' }, { name: t.name, path: `/treatments/${slug}` }], `${SITE_URL}/treatments/${slug}#breadcrumb`),
          treatmentWebPageSchema(t, SITE_URL),
          procedureSchema(t, SITE_URL),
          ...(faqSchema ? [faqSchema] : [])
        ]
      },
      TreatmentDetailPage(t, topicCases, topicColumns)
    )
  )
})

// ============================================================
// 안내 페이지들
// ============================================================
app.get('/directions', (c) =>
  c.html(
    Layout(
      {
        title: `오시는 길 | ${CLINIC.name}`,
        description: `${CLINIC.addressFull}. ${CLINIC.directions}. 진료시간 및 주차 안내.`,
        path: '/directions',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '오시는 길', path: '/directions' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'ContactPage',
            '@id': SITE_URL + '/directions/#contactpage',
            name: `오시는 길 | ${CLINIC.name}`,
            url: SITE_URL + '/directions',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            mainEntity: {
              '@type': 'Place',
              name: CLINIC.name,
              address: { '@type': 'PostalAddress', streetAddress: CLINIC.addressShort, addressLocality: '강서구', addressRegion: '서울특별시', postalCode: CLINIC.postalCode, addressCountry: 'KR' },
              geo: { '@type': 'GeoCoordinates', latitude: CLINIC.geo.lat, longitude: CLINIC.geo.lng },
              hasMap: CLINIC.social.naverPlace,
              publicAccess: true
            },
            speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1'] }
          }
        ]
      },
      DirectionsPage()
    )
  )
)

app.get('/pricing', async (c) => {
  // 발행(공개)된 수가 항목만 로드 — DB 없거나 비어 있으면 정적 기본 수가표로 폴백(빈 화면 방지)
  let feeSections: ReturnType<typeof buildPricingSections> | undefined
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare('SELECT * FROM fees WHERE is_published = 1 ORDER BY sort, id').all()
      const rows = (res.results || []) as unknown as DbFee[]
      if (rows.length) feeSections = buildPricingSections(rows)
    }
  } catch (e) {}
  return c.html(
    Layout(
      {
        // 2026-11-10: 지역 키워드를 맨 앞에 (진료 페이지 제목 "마곡 X 진료 안내"와 같은 관례)
        title: `마곡 치과 비용 안내 (비급여 진료비용 고지) | ${CLINIC.name}`,
        description: `마곡베스트치과의원 비급여 진료비용 고지. 인레이 30만원·온레이 35만원·크라운 45만원, 레진 충치치료 7~20만원, 앞니 파절·심미 레진 10~40만원, 투명교정 부분 100~150만원·전체 350~400만원. 정확한 비용은 진단 후 안내드립니다.`,
        path: '/pricing',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '비용 안내', path: '/pricing' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            '@id': SITE_URL + '/pricing/#webpage',
            name: `비용 안내 | ${CLINIC.name}`,
            url: SITE_URL + '/pricing',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            mainEntity: {
              '@type': 'OfferCatalog',
              name: `${CLINIC.name} 비급여 진료비용 고지`,
              itemListElement: [
                { name: '인레이', price: 300000 },
                { name: '온레이', price: 350000 },
                { name: '크라운', price: 450000 },
                { name: '치아 기둥(파이버 포스트)', price: 100000 },
                { name: '레진 충치치료(어금니 씹는면·좁은 부위)', price: 100000 },
                { name: '레진 충치치료(어금니 빌드업·넓은 부위)', price: 200000 },
                { name: '앞니 레진', price: 200000 },
                { name: '치아 사이 충치 레진(면당)', price: 150000 },
                { name: '치경부 마모 레진', price: 70000 },
                { name: '앞니 파절 레진(협소)', price: 100000 },
                { name: '앞니 파절 레진(중간)', price: 200000 },
                { name: '앞니 파절 레진(큰 파절)', price: 250000 },
                { name: '다이아스테마 레진(면당)', price: 300000 },
                { name: '블랙트라이앵글 레진(2면)', price: 400000 },
                { name: '투명교정(부분)', minPrice: 1000000, maxPrice: 1500000 },
                { name: '투명교정(전체)', minPrice: 3500000, maxPrice: 4000000 },
                { name: '교정 유지장치(악당)', price: 200000 }
              ].map((o: { name: string; price?: number; minPrice?: number; maxPrice?: number }) => ({
                '@type': 'Offer',
                itemOffered: { '@type': 'MedicalProcedure', name: o.name },
                priceSpecification:
                  o.minPrice != null
                    ? { '@type': 'PriceSpecification', minPrice: o.minPrice, maxPrice: o.maxPrice, priceCurrency: 'KRW' }
                    : { '@type': 'PriceSpecification', price: o.price, priceCurrency: 'KRW' }
              }))
            }
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            '@id': SITE_URL + '/pricing/#faq',
            // 화면 FAQ(PRICING_FAQS)와 1:1
            mainEntity: PRICING_FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
          }
        ]
      },
      PricingPage(feeSections)
    )
  )
})

app.get('/facility', (c) =>
  c.html(
    Layout(
      {
        title: `시설 둘러보기 | ${CLINIC.name}`,
        description: `3D CT(바텍 Green X Plus), 프라임스캐너, 임플란트 카보 엔진, 에어플로우 등 마곡베스트치과의 장비와 진료 공간을 소개합니다.`,
        path: '/facility',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '시설 둘러보기', path: '/facility' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            '@id': SITE_URL + '/facility/#equipment',
            name: `${CLINIC.name} 주요 장비`,
            itemListElement: CLINIC.equipment.map((e, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              item: { '@type': 'Product', name: e.name, description: e.desc }
            }))
          }
        ]
      },
      FacilityPage()
    )
  )
)

app.get('/faq', (c) =>
  c.html(
    Layout(
      {
        title: `자주 묻는 질문 | ${CLINIC.name}`,
        description: `${CLINIC.name} 자주 묻는 질문 — 임플란트·충치치료·심미치료·교정·턱관절·잇몸·보철·사랑니·예방 검진 등 진료별 질문과 병원 이용 안내를 한 곳에 모았습니다. ${CLINIC.directions}.`,
        path: '/faq',
        jsonLd: [breadcrumbSchema([{ name: '홈', path: '/' }, { name: '자주 묻는 질문', path: '/faq' }]), faqPageSchema()]
      },
      FaqPage()
    )
  )
)

app.get('/reservation', (c) =>
  c.html(
    Layout(
      {
        title: `예약 문의 | ${CLINIC.name}`,
        description: `마곡베스트치과의원 예약 문의. ${CLINIC.phone}, ${CLINIC.directions}.`,
        path: '/reservation',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '예약 문의', path: '/reservation' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'ContactPage',
            '@id': SITE_URL + '/reservation/#contactpage',
            name: `예약 문의 | ${CLINIC.name}`,
            url: SITE_URL + '/reservation',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            significantLink: [CLINIC.social.naverBooking, CLINIC.social.kakao, `tel:${CLINIC.phoneRaw}`]
          }
        ]
      },
      ReservationPage()
    )
  )
)

// ============================================================
// 회원 인증 — 회원가입/로그인/로그아웃 (After 사진 열람)
// ============================================================
const safeRedirect = (r: string | undefined) => {
  const v = (r || '').trim()
  return v.startsWith('/') && !v.startsWith('//') ? v : '/cases'
}

app.get('/signup', async (c) => {
  const redirect = safeRedirect(c.req.query('redirect'))
  const user = await getSessionUser(c)
  if (user) return c.redirect(redirect)
  return c.html(
    Layout(
      {
        title: `회원가입 | ${CLINIC.name}`,
        description: `${CLINIC.name} 회원가입 — 가입 후 치료 전·후 사진을 확인하실 수 있습니다.`,
        path: '/signup',
        noindex: true
      },
      SignupPage(redirect)
    )
  )
})

app.get('/login', async (c) => {
  const redirect = safeRedirect(c.req.query('redirect'))
  const user = await getSessionUser(c)
  if (user) return c.redirect(redirect)
  return c.html(
    Layout(
      {
        title: `로그인 | ${CLINIC.name}`,
        description: `${CLINIC.name} 로그인 — 로그인 후 치료 전·후 사진을 확인하실 수 있습니다.`,
        path: '/login',
        noindex: true
      },
      LoginPage(redirect)
    )
  )
})

app.get('/logout', (c) => {
  c.header('Set-Cookie', clearSessionCookieHeader())
  return c.redirect(safeRedirect(c.req.query('redirect')))
})

app.post('/api/auth/signup', async (c) => {
  try {
    if (!c.env?.DB) return c.json({ ok: false, error: '서비스 준비 중입니다.' }, 500)
    const body = await c.req.json().catch(() => ({}))
    const name = String(body.name || '').trim().slice(0, 40)
    const email = String(body.email || '').trim().toLowerCase().slice(0, 120)
    const password = String(body.password || '')
    if (!name) return c.json({ ok: false, error: '이름을 입력해 주세요.' }, 400)
    if (!isValidEmail(email)) return c.json({ ok: false, error: '올바른 이메일 주소를 입력해 주세요.' }, 400)
    if (password.length < 8) return c.json({ ok: false, error: '비밀번호는 8자 이상이어야 합니다.' }, 400)
    if (body.consent !== true) return c.json({ ok: false, error: '개인정보 수집·이용 동의가 필요합니다.' }, 400)

    const exists = await c.env.DB.prepare('SELECT id FROM members WHERE email = ?').bind(email).first()
    if (exists) return c.json({ ok: false, error: '이미 가입된 이메일입니다. 로그인해 주세요.' }, 409)

    const { hash, salt } = await hashPassword(password)
    const res = await c.env.DB.prepare(
      "INSERT INTO members (email, password_hash, salt, name, consented_at, last_login_at) VALUES (?,?,?,?,datetime('now','+9 hours'),datetime('now','+9 hours'))"
    ).bind(email, hash, salt, name).run()

    const id = Number(res.meta.last_row_id)
    const token = await createSessionToken(id, email, name, sessionSecret(c))
    c.header('Set-Cookie', sessionCookieHeader(token))
    return c.json({ ok: true, id })
  } catch (e) {
    return c.json({ ok: false, error: '가입 처리 중 오류가 발생했습니다.' }, 500)
  }
})

app.post('/api/auth/login', async (c) => {
  try {
    if (!c.env?.DB) return c.json({ ok: false, error: '서비스 준비 중입니다.' }, 500)
    const body = await c.req.json().catch(() => ({}))
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')
    if (!isValidEmail(email) || !password) return c.json({ ok: false, error: '이메일과 비밀번호를 입력해 주세요.' }, 400)

    const row: any = await c.env.DB.prepare('SELECT id, email, name, password_hash, salt FROM members WHERE email = ?').bind(email).first()
    if (!row) return c.json({ ok: false, error: '이메일 또는 비밀번호가 올바르지 않습니다.' }, 401)
    const ok = await verifyPassword(password, row.salt, row.password_hash)
    if (!ok) return c.json({ ok: false, error: '이메일 또는 비밀번호가 올바르지 않습니다.' }, 401)

    await c.env.DB.prepare("UPDATE members SET last_login_at = datetime('now','+9 hours') WHERE id = ?").bind(row.id).run().catch(() => {})
    const token = await createSessionToken(row.id, row.email, row.name || '', sessionSecret(c))
    c.header('Set-Cookie', sessionCookieHeader(token))
    return c.json({ ok: true })
  } catch (e) {
    return c.json({ ok: false, error: '로그인 처리 중 오류가 발생했습니다.' }, 500)
  }
})

app.get('/api/auth/me', async (c) => {
  const user = await getSessionUser(c)
  return c.json({ ok: true, user })
})

app.get('/cases', async (c) => {
  const cat = (c.req.query('cat') || '').trim() || undefined
  const member = await getSessionUser(c)
  let rows: DbCase[] = []
  try {
    if (c.env?.DB) {
      const res = cat
        ? await c.env.DB.prepare("SELECT * FROM cases WHERE status = 'published' AND category = ? ORDER BY created_at DESC LIMIT 100").bind(cat).all()
        : await c.env.DB.prepare("SELECT * FROM cases WHERE status = 'published' ORDER BY created_at DESC LIMIT 100").all()
      rows = (res.results || []) as any
    }
  } catch (e) { /* 테이블 미생성 시 빈 목록 */ }
  return c.html(
    Layout(
      {
        title: cat ? `${cat} 진료사례 | ${CLINIC.name}` : `비포·애프터 진료사례 | ${CLINIC.name}`,
        description: `마곡베스트치과의원의 실제 ${cat ? cat + ' ' : ''}진료 사례 모음. 임플란트·충치치료·심미치료 과정을 사례별로 확인하실 수 있습니다. 치료 결과는 개인에 따라 다를 수 있습니다. ${CLINIC.directions}.`,
        path: '/cases',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '진료사례', path: '/cases' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            '@id': `${SITE_URL}/cases#collection`,
            name: cat ? `${cat} 진료사례` : '비포·애프터 진료사례',
            url: `${SITE_URL}/cases`,
            about: { '@id': `${SITE_URL}/#organization` },
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: rows.length,
              itemListElement: rows.slice(0, 20).map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.title, url: `${SITE_URL}/cases/${r.id}` }))
            }
          }
        ]
      },
      DbCasesPage(rows, cat, !!member),
      { member }
    )
  )
})

// 진료사례 상세 — 사례별 고유 URL
app.get('/cases/:id', async (c) => {
  const id = Number(c.req.param('id'))
  if (!Number.isInteger(id) || id <= 0) return c.notFound()
  let row: DbCase | null = null
  let others: DbCase[] = []
  let caseColumns: { slug: string; title: string }[] = []
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare("SELECT * FROM cases WHERE id = ? AND status = 'published'").bind(id).first()
      row = (res as any) || null
      if (row) {
        const o = await c.env.DB.prepare("SELECT * FROM cases WHERE id != ? AND status = 'published' ORDER BY (category = ?) DESC, created_at DESC LIMIT 3").bind(id, row.category).all()
        others = (o.results || []) as any
        const rp = await c.env.DB.prepare("SELECT slug, title FROM posts WHERE type = 'column' AND status = 'published' AND category = ? ORDER BY published_at DESC LIMIT 3").bind(row.category).all()
        caseColumns = (rp.results || []) as any
      }
    }
  } catch (e) {}
  if (!row) return c.notFound()
  const member = await getSessionUser(c)
  return c.html(
    Layout(
      {
        title: `${row.title} | ${row.category} 진료사례 | ${CLINIC.shortName}`,
        description: seoDesc(row.description || `${row.category} 진료사례입니다.`, `${row.category} 진료사례 — ${CLINIC.name}. 치료 결과는 개인에 따라 다를 수 있습니다.`),
        path: `/cases/${id}`,
        ogType: 'article',
        // 치료 후 사진이 회원 전용(게이트)이라 og:image 는 사이트 기본 이미지 (2026-10-03 표준 B)
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '진료사례', path: '/cases' }, ...(row.category ? [{ name: row.category, path: `/cases?cat=${encodeURIComponent(row.category)}` }] : []), { name: row.title, path: `/cases/${id}` }]),
          {
            '@context': 'https://schema.org',
            '@type': 'MedicalWebPage',
            '@id': `${SITE_URL}/cases/${id}#page`,
            name: row.title,
            url: `${SITE_URL}/cases/${id}`,
            description: (row.description || `${row.category} 진료사례`).slice(0, 200),
            inLanguage: 'ko-KR',
            isPartOf: { '@id': `${SITE_URL}/#website` },
            publisher: { '@id': `${SITE_URL}/#organization` },
            datePublished: (row.created_at || '').slice(0, 10),
            dateModified: ((row as any).updated_at || row.created_at || '').slice(0, 10),
            lastReviewed: ((row as any).updated_at || row.created_at || '').slice(0, 10),
            reviewedBy: { '@type': 'Physician', '@id': `${SITE_URL}/doctors/${DOCTORS[0].slug}/#physician`, name: `${DOCTORS[0].name} ${DOCTORS[0].title}`, url: `${SITE_URL}/doctors/${DOCTORS[0].slug}` },
            ...(txSlugOfCategory(row.category)
              ? { about: { '@type': 'MedicalProcedure', '@id': `${SITE_URL}/treatments/${txSlugOfCategory(row.category)}#procedure`, name: row.category, url: `${SITE_URL}/treatments/${txSlugOfCategory(row.category)}` } }
              : {}),
            speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.case-summary'] },
            ...(row.before_img
              ? { primaryImageOfPage: { '@type': 'ImageObject', contentUrl: `${SITE_URL}/media/${row.before_img}`, name: `${row.category} 치료 전` } }
              : {})
          }
        ]
      },
      DbCaseDetailPage(row, others, !!member, caseColumns),
      { member }
    )
  )
})

// ============================================================
// 공지사항 (D1 posts, type=notice)
// ============================================================
app.get('/notice', async (c) => {
  let rows: DbPost[] = []
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare("SELECT * FROM posts WHERE type = 'notice' AND status = 'published' ORDER BY pinned DESC, published_at DESC LIMIT 100").all()
      rows = (res.results || []) as any
    }
  } catch (e) {}
  return c.html(
    Layout(
      {
        title: `공지사항 | ${CLINIC.name}`,
        description: `${CLINIC.name} 공지사항 — 진료 일정 변경과 병원 소식을 안내드립니다. ${CLINIC.addressShort}, ${CLINIC.directions}. 문의 ${CLINIC.phone}.`,
        path: '/notice',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '공지사항', path: '/notice' }]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            '@id': SITE_URL + '/notice#collection',
            name: `${CLINIC.name} 공지사항`,
            url: SITE_URL + '/notice',
            inLanguage: 'ko',
            about: { '@id': SITE_URL + '/#organization' },
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: rows.length,
              itemListElement: rows.slice(0, 20).map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.title, url: `${SITE_URL}/notice/${encodeURIComponent(r.slug)}` }))
            }
          }
        ]
      },
      NoticeListPage(rows)
    )
  )
})

app.get('/notice/:slug', async (c) => {
  const slug = c.req.param('slug')
  if (!c.env?.DB) return c.notFound()
  let post: DbPost | null = null
  let others: DbPost[] = []
  try {
    post = (await c.env.DB.prepare("SELECT * FROM posts WHERE type = 'notice' AND slug = ? AND status = 'published'").bind(slug).first()) as any
    if (post) {
      c.executionCtx.waitUntil(c.env.DB.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').bind(post.id).run())
      const res = await c.env.DB.prepare("SELECT * FROM posts WHERE type = 'notice' AND status = 'published' AND id != ? ORDER BY published_at DESC LIMIT 5").bind(post.id).all()
      others = (res.results || []) as any
    }
  } catch (e) {}
  if (!post) return c.notFound()
  return c.html(
    Layout(
      {
        title: `${post.title} | ${CLINIC.shortName} 공지사항`,
        description: seoDesc(post.excerpt || post.title, `${CLINIC.name} 공지사항. 마곡나루역 1번 출구 앞, 평일 야간·토요일 진료.`),
        path: `/notice/${slug}`,
        ogType: 'article',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '공지사항', path: '/notice' }, { name: post.title, path: `/notice/${slug}` }]),
          noticeSchema(post, SITE_URL)
        ]
      },
      NoticeDetailPage(post, others)
    )
  )
})

// ============================================================
// 건강칼럼 (블로그) — AI·검색 노출용 콘텐츠
// ============================================================
app.get('/blog', async (c) => {
  let dbPosts: DbPost[] = []
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare("SELECT * FROM posts WHERE type = 'column' AND status = 'published' ORDER BY published_at DESC LIMIT 200").all()
      dbPosts = (res.results || []) as any
    }
  } catch (e) {}
  return c.html(
    Layout(
      {
        title: `건강칼럼 | ${CLINIC.name} (${CLINIC.station} 도보 3분)`,
        description: `${CLINIC.shortName} 건강칼럼 — ${BLOG_CATEGORIES.filter((x) => x.slug !== 'news').map((x) => x.name).join(', ')} 분야별 치아 건강 정보와 일상 속 구강 관리 이야기를 전해드립니다. ${CLINIC.directions}.`,
        path: '/blog',
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '건강칼럼', path: '/blog' }]),
          blogListSchema(SITE_URL, dbPosts)
        ]
      },
      BlogListPage(undefined, dbPosts)
    )
  )
})

// 구 카테고리 slug → 신 토픽 slug 리다이렉트 (기존 색인 URL 보존)
const OLD_CAT_REDIRECT: Record<string, string> = { care: 'preventive', guide: 'news' }

// 카테고리 필터 (진료 토픽 단위 — DB 칼럼 포함)
app.get('/blog/category/:cat', async (c) => {
  const catSlug = c.req.param('cat')
  if (OLD_CAT_REDIRECT[catSlug]) return c.redirect(`/blog/category/${OLD_CAT_REDIRECT[catSlug]}`, 301)
  const cat = BLOG_CATEGORIES.find((x) => x.slug === catSlug)
  if (!cat) return c.notFound()
  let dbPosts: DbPost[] = []
  let dbOk = true
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare("SELECT * FROM posts WHERE type = 'column' AND status = 'published' AND category = ? ORDER BY published_at DESC LIMIT 60").bind(cat.name).all()
      dbPosts = (res.results || []) as any
    }
  } catch (e) { dbOk = false }
  // 칼럼이 하나도 없는 분류는 얇은 페이지 — 글이 생길 때까지 noindex, follow (사이트맵에서도 제외)
  const isEmptyCat = dbOk && dbPosts.length === 0 && !BLOG_POSTS.some((p) => p.category === cat.name)
  return c.html(
    Layout(
      {
        title: `${cat.name} 칼럼 | ${CLINIC.name}`,
        description: `${cat.name} 관련 건강 칼럼 모음 — 마곡나루역 도보 3분 ${CLINIC.name}이 전하는 ${cat.name} 정보와 관리 가이드입니다. ${CLINIC.addressShort}.`,
        path: `/blog/category/${catSlug}`,
        noindexFollow: isEmptyCat,
        jsonLd: [breadcrumbSchema([{ name: '홈', path: '/' }, { name: '건강칼럼', path: '/blog' }, { name: cat.name, path: `/blog/category/${catSlug}` }]), blogListSchema(SITE_URL, dbPosts, cat.name)]
      },
      BlogListPage(cat.name, dbPosts)
    )
  )
})

// 칼럼 상세 (정적 데이터 우선 → 없으면 DB 칼럼 조회)
// 칼럼 본문(DB)에 남은 없는 주소 → 관련 기존 페이지로 301 (2026-09 크롤 감사: no-prep-veneer 본문의 '이갈이' 링크)
const BLOG_SLUG_REDIRECT: Record<string, string> = { 'bruxism-botox': '/treatments/tmj' }

// DB 칼럼 og: 대표 이미지(thumbnail) → 본문 첫 이미지 → (없으면) 기본 로고 og (2026-10-14)
// JSON-LD(dbBlogPostingSchema)의 image 와 같은 우선순위
function dbPostOg(p: DbPost): { ogImage?: string; ogImageWidth?: number; ogImageHeight?: number; ogImageAlt?: string } {
  if (p.thumbnail) return { ogImage: `/media/${p.thumbnail}` }
  const tag = (p.content_html || '').match(/<img\b[^>]*>/i)?.[0]
  const src = tag?.match(/\ssrc=["']([^"']+)["']/i)?.[1]
  if (!tag || !src || src.startsWith('data:')) return {}
  const num = (attr: string) => Number(tag.match(new RegExp(`\\s${attr}=["']?(\\d+)`, 'i'))?.[1]) || undefined
  const alt = (tag.match(/\salt=["']([^"']*)["']/i)?.[1] || '').replace(/\.(png|jpe?g|webp|gif)$/i, '').trim()
  return {
    ogImage: src.startsWith('http') || src.startsWith('/') ? src : `/${src}`,
    ogImageWidth: num('width'),
    ogImageHeight: num('height'),
    ...(alt ? { ogImageAlt: alt.slice(0, 120) } : {})
  }
}

app.get('/blog/:slug', async (c) => {
  const slug = c.req.param('slug')
  if (BLOG_SLUG_REDIRECT[slug]) return c.redirect(BLOG_SLUG_REDIRECT[slug], 301)
  const post = getPost(slug)
  if (!post) {
    // DB 칼럼 (관리자 작성)
    let dbPost: DbPost | null = null
    let others: DbPost[] = []
    let colCases: DbCase[] = []
    try {
      if (c.env?.DB) {
        dbPost = (await c.env.DB.prepare("SELECT * FROM posts WHERE type = 'column' AND slug = ? AND status = 'published'").bind(slug).first()) as any
        if (dbPost) {
          c.executionCtx.waitUntil(c.env.DB.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').bind(dbPost.id).run())
          // 같은 분류(진료) 칼럼 우선 → 최신 (관련 칼럼 내부 링크)
          const res = await c.env.DB.prepare("SELECT * FROM posts WHERE type = 'column' AND status = 'published' AND id != ? ORDER BY (category = ?) DESC, published_at DESC LIMIT 3").bind(dbPost.id, dbPost.category || '').all()
          others = (res.results || []) as any
          const rc = await c.env.DB.prepare("SELECT id, title, category FROM cases WHERE status = 'published' AND category = ? ORDER BY created_at DESC LIMIT 2").bind(dbPost.category || '').all()
          colCases = (rc.results || []) as any
        }
      }
    } catch (e) {}
    if (!dbPost) return c.notFound()
    return c.html(
      Layout(
        {
          // 표준: '{글 제목} | {병원명}' (제목 안에 병원명이 이미 있으면 중복 제거)
          title: seoTitle(dbPost.title.replace(/\s*[|｜]\s*마곡베스트치과\s*$/, ''), CLINIC.shortName),
          description: seoDesc(dbPost.excerpt || dbPost.title, `${CLINIC.name} 건강칼럼. 마곡나루역 1번 출구 앞, 서울대 출신 대표원장 직접 진료.`),
          path: `/blog/${slug}`,
          ogType: 'article',
          ...dbPostOg(dbPost),
          article: { published: kstIso(dbPost.published_at || dbPost.created_at) || '', modified: kstIso((dbPost as any).updated_at || dbPost.published_at), tags: [dbPost.category].filter(Boolean), ...(isClinicPublishedDbPost(dbPost) ? { author: `${SITE_URL}/about` } : {}) },
          jsonLd: [
            breadcrumbSchema([{ name: '홈', path: '/' }, { name: '건강칼럼', path: '/blog' }, ...(dbPost.category && catByName(dbPost.category) ? [{ name: dbPost.category, path: `/blog/category/${catByName(dbPost.category)!.slug}` }] : []), { name: dbPost.title, path: `/blog/${slug}` }]),
            dbBlogPostingSchema(dbPost, SITE_URL) // @graph: MedicalWebPage + BlogPosting + FAQPage(질문형 H3)
          ]
        },
        DbColumnDetailPage(dbPost, others, colCases)
      )
    )
  }
  const faqSchema = blogFaqSchema(post)
  return c.html(
    Layout(
      {
        title: `${post.title} | ${CLINIC.shortName}`,
        description: post.excerpt,
        path: `/blog/${slug}`,
        ogType: 'article',
        article: { published: post.date, modified: post.updated, tags: post.tags, ...(isClinicPublishedStaticPost(post.slug) ? { author: `${SITE_URL}/about` } : {}) },
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '건강칼럼', path: '/blog' }, { name: post.title, path: `/blog/${slug}` }]),
          blogPostingSchema(post, SITE_URL),
          ...(faqSchema ? [faqSchema] : [])
        ]
      },
      BlogDetailPage(post)
    )
  )
})

// ============================================================
// "마곡 치과" 허브: /area/magok (2026-10-08) — /area/:combo 보다 먼저 등록
// ============================================================
app.get(MAGOK_HUB_PATH, (c) => {
  return c.html(
    Layout(
      {
        title: MAGOK_HUB_TITLE,
        description: MAGOK_HUB_DESC,
        path: MAGOK_HUB_PATH,
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: '마곡 치과', path: MAGOK_HUB_PATH }]),
          ...magokHubSchemas(SITE_URL)
        ]
      },
      MagokHubPage()
    )
  )
})

// ============================================================
// 지역 SEO: /area/:areaSlug-:treatmentSlug
// ============================================================
app.get('/area/:combo', (c) => {
  const combo = c.req.param('combo')
  // 마지막 하이픈 기준 분리 (지역슬러그가 단일 토큰이므로 첫 하이픈 기준)
  const idx = combo.indexOf('-')
  if (idx === -1) return c.notFound()
  const areaSlug = combo.slice(0, idx)
  const treatmentSlug = combo.slice(idx + 1)
  const body = AreaPage(areaSlug, treatmentSlug)
  if (!body) return c.notFound()
  const area = AREAS.find((a) => a.slug === areaSlug)!
  const t = getTreatment(treatmentSlug)!
  const schema = areaSchema(areaSlug, treatmentSlug, SITE_URL)
  const faqSchema = areaFaqSchema(areaSlug, treatmentSlug, SITE_URL)
  // 마곡 핵심 6장(홈 카드): 고유 제목·대표 사진 og·MedicalWebPage (2026-10-14)
  const card = areaSlug === 'magok' ? magokCard(treatmentSlug) : undefined
  const pageSchema = areaWebPageSchema(areaSlug, treatmentSlug, SITE_URL)
  return c.html(
    Layout(
      {
        // 마곡 지역 진료 페이지는 "마곡 치과" 허브(/area/magok)와 겹치지 않게 "마곡 임플란트"처럼 진료명으로 구체화 (2026-10-08)
        // 2026-10-14: 마곡 6장은 "{지역} {진료} | {선택 기준} — 병원명" (진료 페이지 제목 "마곡 X 진료 안내"와 구분)
        title: card
          ? card.title
          : areaSlug === 'magok'
          ? `마곡 ${t.name} — ${t.name} 진료 안내 | ${CLINIC.name}`
          : `${area.name} ${t.name} 치과 | 마곡나루역 도보 3분 ${CLINIC.name}`,
        description: card
          ? `${card.name} — ${card.line}. ${CLINIC.directions}, ${CLINIC.directorCredential} 김민 대표원장이 직접 진료하는 ${CLINIC.name}. 월·목 20:30 야간·토요일 진료.`
          : `${area.full}에서 가까운 ${t.name} 치과를 찾으신다면 — ${CLINIC.directions}, ${CLINIC.directorCredential} 대표원장이 직접 진료하는 ${CLINIC.name}. 야간·토요일 진료.`,
        path: `/area/${combo}`,
        ...(card ? { ogImage: magokCardImg(card.treatment).og, ogImageWidth: 1200, ogImageHeight: 630, ogImageAlt: card.alt } : {}),
        jsonLd: [
          breadcrumbSchema([{ name: '홈', path: '/' }, { name: t.name, path: `/treatments/${t.slug}` }, { name: card ? card.name : area.name, path: `/area/${combo}` }]),
          ...(pageSchema ? [pageSchema] : []),
          ...(schema ? [schema] : []),
          ...(faqSchema ? [faqSchema] : [])
        ]
      },
      body
    )
  )
})

// ============================================================
// 예약 API
// ============================================================
app.post('/api/reservation', async (c) => {
  try {
    const body = await c.req.json()
    const name = String(body.name || '').trim().slice(0, 50)
    const phone = String(body.phone || '').trim().slice(0, 30)
    const treatment = String(body.treatment || '').trim().slice(0, 50)
    const message = String(body.message || '').trim().slice(0, 1000)
    if (!name || !phone) return c.json({ ok: false, error: 'missing fields' }, 400)

    // D1 저장 (바인딩 없으면 로그 폴백 — 접수 자체는 성공 처리)
    try {
      if (c.env?.DB) {
        await c.env.DB.prepare(
          'INSERT INTO reservations (name, phone, treatment, message) VALUES (?, ?, ?, ?)'
        ).bind(name, phone, treatment, message).run()
      } else {
        console.log('[예약문의/no-db]', JSON.stringify({ name, phone, treatment, message }))
      }
    } catch (dbErr) {
      console.log('[예약문의/db-error]', String(dbErr), JSON.stringify({ name, phone, treatment, message }))
    }

    // 원장 알림 메일 (시크릿 설정 시에만 · 응답은 기다리지 않음)
    if (c.env?.RESEND_API_KEY && c.env?.NOTIFICATION_EMAIL) {
      const p = sendReservationEmail(c.env, { name, phone, treatment, message })
      if (c.executionCtx) c.executionCtx.waitUntil(p)
      else await p
    }

    return c.json({ ok: true, message: '예약 문의가 접수되었습니다.' })
  } catch {
    return c.json({ ok: false, error: 'invalid request' }, 400)
  }
})

// 예약 문의 알림 메일 — Resend (from 도메인은 Resend에 mgbestdc.kr 인증 필요)
async function sendReservationEmail(env: Bindings, r: { name: string; phone: string; treatment: string; message: string }) {
  try {
    const adminUrl = `${SITE_URL}/admin`
    const when = new Date().toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' })
    const phoneDigits = r.phone.replace(/[^0-9]/g, '')
    const esc = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const row = (k: string, v: string) =>
      `<tr><td style="padding:11px 16px;background:#E3EEF8;width:100px;color:#073F73;font-weight:600;vertical-align:top">${k}</td><td style="padding:11px 16px;white-space:pre-wrap">${v}</td></tr>`
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: '마곡베스트치과 <noreply@mgbestdc.kr>',
        to: [env.NOTIFICATION_EMAIL],
        subject: `[예약문의] ${r.name} · ${r.treatment || '진료 미선택'}`,
        html: `
          <div style="font-family:-apple-system,'Malgun Gothic',sans-serif;max-width:560px;margin:0 auto;color:#17202E">
            <div style="background:#0E1B2E;color:#fff;padding:18px 22px;border-radius:8px 8px 0 0">
              <div style="font-size:13px;letter-spacing:.08em;color:#33C4EC">마곡베스트치과 · 새 예약문의</div>
              <div style="font-size:20px;font-weight:700;margin-top:4px">${esc(r.name)} 님의 예약 문의</div>
            </div>
            <table style="width:100%;border-collapse:collapse;border:1px solid #E0E8F2;border-top:none">
              ${row('접수일시', esc(when))}
              ${row('이름', `<strong>${esc(r.name)}</strong>`)}
              ${row('연락처', `<a href="tel:${phoneDigits}" style="color:#0C5B9D;font-weight:700">${esc(r.phone)}</a>`)}
              ${row('진료', esc(r.treatment) || '-')}
              ${row('문의내용', esc(r.message) || '-')}
            </table>
            <div style="text-align:center;padding:20px 0">
              <a href="${adminUrl}" style="display:inline-block;background:#0C5B9D;color:#fff;text-decoration:none;padding:13px 30px;border-radius:6px;font-weight:700;font-size:15px">→ 관리자 화면에서 처리하기</a>
            </div>
            <p style="text-align:center;font-size:12px;color:#999;margin:0 0 8px">관리자 페이지 로그인 후 예약 문의 탭에서 상태를 변경할 수 있습니다.</p>
          </div>`,
      }),
    })
    if (!res.ok) console.log('[예약문의/mail-error]', res.status, await res.text())
  } catch (e) { console.log('[예약문의/mail-error]', String(e)) }
}

// ============================================================
// 관리자 — 예약 문의 조회 (간단한 키 인증)
// ============================================================
const DEFAULT_ADMIN_KEY = 'magok2026'

function adminAuthed(c: any): boolean {
  const key = c.req.query('key') || ''
  const expected = c.env?.ADMIN_KEY || DEFAULT_ADMIN_KEY
  return key === expected
}

app.get('/admin', async (c) => {
  if (!adminAuthed(c)) {
    return c.html(
      Layout(
        { title: `관리자 로그인 | ${CLINIC.name}`, description: '관리자 페이지', path: '/admin', noindex: true },
        html`
          <section class="pad" style="min-height:60vh;display:grid;place-items:center">
            <div class="glass-card" style="padding:40px;max-width:420px;width:100%;text-align:center">
              <i class="fa-solid fa-lock" style="font-size:2rem;color:var(--brand);margin-bottom:16px"></i>
              <h1 style="font-size:1.4rem;margin-bottom:8px">관리자 로그인</h1>
              <p style="color:var(--ink-3);font-size:0.9rem;margin-bottom:20px">예약 문의 내역을 확인하려면 관리자 키를 입력하세요.</p>
              <form method="get" action="/admin">
                <input name="key" type="password" placeholder="관리자 키" class="form-input" style="margin-bottom:12px" />
                <button type="submit" class="btn btn-primary" style="width:100%">로그인</button>
              </form>
            </div>
          </section>
        `
      )
    )
  }

  const key = c.req.query('key') || ''
  let rows: any[] = []
  let dbError = ''
  const counts = { posts: 0, columns: 0, cases: 0 }
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare('SELECT * FROM reservations ORDER BY created_at DESC LIMIT 200').all()
      rows = res.results || []
      try {
        const cnt: any = await c.env.DB.prepare(
          "SELECT (SELECT COUNT(*) FROM posts WHERE type='notice' AND status='published') AS n, (SELECT COUNT(*) FROM posts WHERE type='column' AND status='published') AS col, (SELECT COUNT(*) FROM cases WHERE status='published') AS cs"
        ).first()
        counts.posts = cnt?.n || 0
        counts.columns = cnt?.col || 0
        counts.cases = cnt?.cs || 0
      } catch (e) {}
    } else {
      dbError = 'D1 데이터베이스가 연결되지 않았습니다. (로컬: --d1 플래그 / 프로덕션: wrangler.jsonc d1_databases 설정 필요)'
    }
  } catch (e) {
    dbError = `DB 오류: ${String(e)}`
  }
  return c.html(AdminShell('예약 문의', key, 'reservations', AdminReservations(rows, dbError, counts)))
})

// 통계 (중앙 대시보드 연동) — 관리자 키 또는 통계 키로 접근
app.get('/admin/stats', async (c) => {
  const key = c.req.query('key') || ''
  if (!adminAuthed(c) && key !== STATS_TOKEN && key !== MASTER_KEY) return c.notFound()
  const data = await fetchSiteStats()
  return c.html(AdminShell('통계', adminAuthed(c) ? key : '', 'stats', AdminStats(data)))
})

// 비급여 수가표 편집 (관리자)
app.get('/admin/fees', async (c) => {
  if (!adminAuthed(c)) return c.redirect('/admin')
  const key = c.req.query('key') || ''
  let rows: DbFee[] = []
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare('SELECT * FROM fees ORDER BY sort, id').all()
      rows = (res.results || []) as unknown as DbFee[]
    }
  } catch (e) {}
  return c.html(AdminShell('비급여 수가', key, 'fees', AdminFees(rows, key)))
})

// 홈 팝업 배너 (2026-12-03) — 원장이 직접 등록·수정·삭제. API 는 src/popup-admin.ts, 홈 표시는 src/popup.ts
app.get('/admin/popups', async (c) => {
  if (!adminAuthed(c)) return c.redirect('/admin')
  const key = c.req.query('key') || ''
  let rows: DbPopup[] = []
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare('SELECT * FROM popups ORDER BY sort_order ASC, id ASC LIMIT 200').all()
      rows = (res.results || []) as unknown as DbPopup[]
    }
  } catch (e) { /* 표 미생성 시 빈 목록 */ }
  c.header('Cache-Control', 'no-store')
  c.header('X-Robots-Tag', 'noindex, nofollow')
  return c.html(AdminShell('팝업 배너', key, 'popups', AdminPopups(rows)))
})
registerPopupAdmin(app, adminAuthed)

// 수가표 전체 저장 (교체) — 발행/비발행 플래그 포함
app.post('/api/admin/fees', async (c) => {
  if (!adminAuthed(c)) return c.json({ ok: false, error: 'unauthorized' }, 401)
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  try {
    const b = await c.req.json()
    const items = Array.isArray(b.items) ? b.items : []
    // 빈 배열은 거부 — 실수로 수가표 전체가 비워지는 것 방지
    if (items.length === 0) return c.json({ ok: false, error: '최소 1개 항목이 필요합니다' }, 400)
    const clean = items
      .map((it: any, i: number) => ({
        section: String(it.section || '').trim().slice(0, 120),
        name: String(it.name || '').trim().slice(0, 200),
        detail: String(it.detail || '').trim().slice(0, 300),
        price: String(it.price || '').trim().slice(0, 100),
        unit: String(it.unit || '').trim().slice(0, 40),
        sort: (i + 1) * 10,
        is_published: it.is_published ? 1 : 0
      }))
      .filter((it: any) => it.section && it.name && it.price)
    if (clean.length === 0) return c.json({ ok: false, error: '그룹·항목명·비용이 있는 항목이 없습니다' }, 400)
    const stmts = [c.env.DB.prepare('DELETE FROM fees')]
    for (const it of clean) {
      stmts.push(
        c.env.DB.prepare(
          "INSERT INTO fees (section, name, detail, price, unit, sort, is_published, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now','+9 hours'))"
        ).bind(it.section, it.name, it.detail, it.price, it.unit, it.sort, it.is_published)
      )
    }
    await c.env.DB.batch(stmts)
    return c.json({ ok: true, count: clean.length })
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

app.post('/api/admin/reservation/:id/status', async (c) => {
  if (!adminAuthed(c)) return c.json({ ok: false, error: 'unauthorized' }, 401)
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  try {
    const id = Number(c.req.param('id'))
    const { status } = await c.req.json()
    if (!['new', 'contacted', 'done', 'canceled'].includes(status)) return c.json({ ok: false, error: 'invalid status' }, 400)
    await c.env.DB.prepare('UPDATE reservations SET status = ? WHERE id = ?').bind(status, id).run()
    return c.json({ ok: true })
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

// ============================================================
// 관리자 CMS — 공지·칼럼·비포애프터
// ============================================================
// 한글 슬러그 유지 (네이버 등 한글 URL 색인 우수) — 공백은 하이픈, 특수문자만 제거
const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9가-힣\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

// 게시글 목록 (관리자)
app.get('/admin/posts', async (c) => {
  if (!adminAuthed(c)) return c.redirect('/admin')
  const key = c.req.query('key') || ''
  const type = c.req.query('type') === 'column' ? 'column' : 'notice'
  let rows: DbPost[] = []
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare('SELECT id, type, slug, title, excerpt, category, status, pinned, views, published_at, created_at, updated_at, "" AS content_html, "" AS thumbnail FROM posts WHERE type = ? ORDER BY pinned DESC, created_at DESC LIMIT 300').bind(type).all()
      rows = (res.results || []) as any
    }
  } catch (e) {}
  return c.html(AdminShell(type === 'notice' ? '공지사항' : '건강칼럼', key, type, AdminPostList(type, rows, key)))
})

// 새 글 작성
app.get('/admin/posts/new', async (c) => {
  if (!adminAuthed(c)) return c.redirect('/admin')
  const key = c.req.query('key') || ''
  const type = c.req.query('type') === 'column' ? 'column' : 'notice'
  return c.html(AdminShell('새 글 쓰기', key, type, AdminPostEditor(type, null, key)))
})

// 글 수정
app.get('/admin/posts/:id/edit', async (c) => {
  if (!adminAuthed(c)) return c.redirect('/admin')
  const key = c.req.query('key') || ''
  const id = Number(c.req.param('id'))
  if (!c.env?.DB || !id) return c.redirect(`/admin?key=${encodeURIComponent(key)}`)
  const post = (await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first()) as any
  if (!post) return c.redirect(`/admin?key=${encodeURIComponent(key)}`)
  return c.html(AdminShell('글 수정', key, post.type, AdminPostEditor(post.type, post, key)))
})

// 글 저장 (신규/수정)
app.post('/api/admin/posts', async (c) => {
  if (!adminAuthed(c)) return c.json({ ok: false, error: 'unauthorized' }, 401)
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  try {
    const b = await c.req.json()
    const type = b.type === 'column' ? 'column' : 'notice'
    const title = String(b.title || '').trim()
    if (!title) return c.json({ ok: false, error: '제목이 비어 있습니다' }, 400)
    if (title.length > 200) return c.json({ ok: false, error: '제목은 200자 이내로 입력해 주세요' }, 400)
    const status = b.status === 'published' ? 'published' : 'draft'
    // 사용자 입력 슬러그도 반드시 정규화 — 슬래시·특수문자 유입 시 sitemap에 깨진 URL(//)이 생겨 색인 실패
    let slug = slugify(String(b.slug || '')) || slugify(title)
    if (!slug) slug = `${type}-${Date.now()}`
    slug = slug.slice(0, 120)
    const contentHtml = String(b.content_html || '')
    if (contentHtml.length > 500_000) return c.json({ ok: false, error: '본문이 너무 깁니다 (이미지가 많다면 나눠서 작성해 주세요)' }, 400)
    const excerpt = String(b.excerpt || '').slice(0, 300)
    const category = String(b.category || '').slice(0, 50)
    const pinned = b.pinned ? 1 : 0

    if (b.id) {
      // 수정 — 슬러그 중복 시 다른 글과 충돌 방지
      const dup: any = await c.env.DB.prepare('SELECT id FROM posts WHERE slug = ? AND id != ?').bind(slug, Number(b.id)).first()
      if (dup) slug = `${slug}-${b.id}`
      await c.env.DB.prepare(
        `UPDATE posts SET title=?, slug=?, excerpt=?, content_html=?, category=?, pinned=?, status=?,
         published_at = CASE WHEN ? = 'published' AND published_at IS NULL THEN datetime('now','+9 hours') ELSE published_at END,
         updated_at = datetime('now','+9 hours') WHERE id = ?`
      ).bind(title, slug, excerpt, contentHtml, category, pinned, status, status, Number(b.id)).run()
      const url = `${SITE_URL}${type === 'notice' ? '/notice/' : '/blog/'}${slug}`
      if (status === 'published') pingIndexNow(c, [url])
      return c.json({ ok: true, id: Number(b.id), slug, status, url: status === 'published' ? url : null })
    } else {
      const dup: any = await c.env.DB.prepare('SELECT id FROM posts WHERE slug = ?').bind(slug).first()
      if (dup) slug = `${slug}-${Date.now() % 10000}`
      const res = await c.env.DB.prepare(
        `INSERT INTO posts (type, slug, title, excerpt, content_html, category, pinned, status, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'published' THEN datetime('now','+9 hours') ELSE NULL END)`
      ).bind(type, slug, title, excerpt, contentHtml, category, pinned, status, status).run()
      const url = `${SITE_URL}${type === 'notice' ? '/notice/' : '/blog/'}${slug}`
      if (status === 'published') pingIndexNow(c, [url, `${SITE_URL}${type === 'notice' ? '/notice' : '/blog'}`])
      return c.json({ ok: true, id: res.meta.last_row_id, slug, status, url: status === 'published' ? url : null })
    }
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

// ============================================================
// 공개 읽기 API — 외부 툴·자동화 연동용 (인증 불필요, 발행 글만)
// GET /api/posts?type=column|notice&category=임플란트&limit=20&offset=0
// GET /api/posts/:slug
// ============================================================
app.get('/api/posts', async (c) => {
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  const type = c.req.query('type') === 'notice' ? 'notice' : 'column'
  const category = (c.req.query('category') || '').trim()
  const limit = Math.min(Math.max(parseInt(c.req.query('limit') || '20', 10) || 20, 1), 100)
  const offset = Math.max(parseInt(c.req.query('offset') || '0', 10) || 0, 0)
  try {
    let sql = "SELECT id, type, slug, title, excerpt, category, thumbnail, pinned, views, published_at, updated_at FROM posts WHERE status = 'published' AND type = ?"
    const binds: any[] = [type]
    if (category) { sql += ' AND category = ?'; binds.push(category) }
    sql += ' ORDER BY pinned DESC, published_at DESC LIMIT ? OFFSET ?'
    binds.push(limit, offset)
    const res = await c.env.DB.prepare(sql).bind(...binds).all()
    const items = (res.results || []).map((p: any) => ({
      ...p,
      url: `${SITE_URL}${p.type === 'notice' ? '/notice/' : '/blog/'}${p.slug}`
    }))
    return c.json({ ok: true, count: items.length, items })
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

app.get('/api/posts/:slug', async (c) => {
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  try {
    const p: any = await c.env.DB.prepare("SELECT id, type, slug, title, excerpt, content_html, category, thumbnail, pinned, views, published_at, updated_at FROM posts WHERE slug = ? AND status = 'published'").bind(c.req.param('slug')).first()
    if (!p) return c.json({ ok: false, error: 'not found' }, 404)
    return c.json({ ok: true, item: { ...p, url: `${SITE_URL}${p.type === 'notice' ? '/notice/' : '/blog/'}${p.slug}` } })
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

// 글 삭제
app.delete('/api/admin/posts/:id', async (c) => {
  if (!adminAuthed(c)) return c.json({ ok: false, error: 'unauthorized' }, 401)
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  try {
    await c.env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(Number(c.req.param('id'))).run()
    return c.json({ ok: true })
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

// 비포애프터 목록 (관리자)
app.get('/admin/cases', async (c) => {
  if (!adminAuthed(c)) return c.redirect('/admin')
  const key = c.req.query('key') || ''
  let rows: DbCase[] = []
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare('SELECT * FROM cases ORDER BY created_at DESC LIMIT 300').all()
      rows = (res.results || []) as any
    }
  } catch (e) {}
  return c.html(AdminShell('비포애프터', key, 'cases', AdminCases(rows, key)))
})

// 비포애프터 저장
app.post('/api/admin/cases', async (c) => {
  if (!adminAuthed(c)) return c.json({ ok: false, error: 'unauthorized' }, 401)
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  try {
    const b = await c.req.json()
    const title = String(b.title || '').trim()
    if (!title) return c.json({ ok: false, error: '제목이 비어 있습니다' }, 400)
    const status = b.status === 'published' ? 'published' : 'draft'
    const vals = [
      title.slice(0, 200),
      String(b.category || '임플란트').slice(0, 50),
      String(b.age_group || '').slice(0, 20),
      String(b.gender || '').slice(0, 10),
      String(b.area || '').slice(0, 30),
      String(b.description || '').slice(0, 1000),
      String(b.before_img || '').slice(0, 300),
      String(b.after_img || '').slice(0, 300),
      status
    ]
    if (b.id) {
      await c.env.DB.prepare(
        "UPDATE cases SET title=?, category=?, age_group=?, gender=?, area=?, description=?, before_img=?, after_img=?, status=?, updated_at=datetime('now','+9 hours') WHERE id=?"
      ).bind(...vals, Number(b.id)).run()
      if (status === 'published') pingIndexNow(c, [`${SITE_URL}/cases/${Number(b.id)}`])
      return c.json({ ok: true, id: Number(b.id) })
    } else {
      const res = await c.env.DB.prepare(
        'INSERT INTO cases (title, category, age_group, gender, area, description, before_img, after_img, status) VALUES (?,?,?,?,?,?,?,?,?)'
      ).bind(...vals).run()
      if (status === 'published') pingIndexNow(c, [`${SITE_URL}/cases/${res.meta.last_row_id}`, `${SITE_URL}/cases`])
      return c.json({ ok: true, id: res.meta.last_row_id })
    }
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

// 비포애프터 삭제
app.delete('/api/admin/cases/:id', async (c) => {
  if (!adminAuthed(c)) return c.json({ ok: false, error: 'unauthorized' }, 401)
  if (!c.env?.DB) return c.json({ ok: false, error: 'no database' }, 500)
  try {
    await c.env.DB.prepare('DELETE FROM cases WHERE id = ?').bind(Number(c.req.param('id'))).run()
    return c.json({ ok: true })
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

// ============================================================
// R2 이미지 업로드 / 서빙
// ============================================================
const IMG_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif'
}

app.post('/api/admin/upload', async (c) => {
  if (!adminAuthed(c)) return c.json({ ok: false, error: 'unauthorized' }, 401)
  if (!c.env?.R2) return c.json({ ok: false, error: 'R2 스토리지가 연결되지 않았습니다' }, 500)
  try {
    const form = await c.req.formData()
    const file = form.get('file') as File | null
    if (!file) return c.json({ ok: false, error: '파일이 없습니다' }, 400)
    const ext = IMG_TYPES[file.type]
    if (!ext) return c.json({ ok: false, error: '이미지 파일(JPG/PNG/WebP/GIF)만 업로드할 수 있습니다' }, 400)
    if (file.size > 8 * 1024 * 1024) return c.json({ ok: false, error: '8MB 이하 이미지만 업로드할 수 있습니다' }, 400)
    const now = new Date()
    // 목록 카드용 축소본: 관리자 화면이 원본 업로드 직후 thumbOf=<원본 키> 로 webp 축소본을 다시 올린다 → thumb/<원본 키>.webp
    const thumbOf = (c.req.query('thumbOf') || '').trim()
    if (thumbOf) {
      if (!/^\d{4}\/\d{2}\/[\w.-]+$/.test(thumbOf) || file.type !== 'image/webp' || file.size > 1024 * 1024) return c.json({ ok: false, error: '축소본 형식이 올바르지 않습니다' }, 400)
      const tkey = `thumb/${thumbOf}.webp`
      await c.env.R2.put(tkey, await file.arrayBuffer(), { httpMetadata: { contentType: 'image/webp' } })
      return c.json({ ok: true, key: tkey, url: `/media/${tkey}` })
    }
    const key = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    await c.env.R2.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } })
    return c.json({ ok: true, key, url: `/media/${key}` })
  } catch (e) {
    return c.json({ ok: false, error: String(e) }, 500)
  }
})

// R2 미디어 서빙 (공개 — 캐시 1년, 영상 Range 스트리밍 지원)
app.get('/media/*', async (c) => {
  if (!c.env?.R2) return c.notFound()
  const key = c.req.path.replace(/^\/media\//, '')
  if (!key || key.includes('..')) return c.notFound()

  const baseHeaders: Record<string, string> = {
    // 홈 팝업 이미지(popups/…)는 키가 매번 새 이름이라 브라우저 1년. 앞단 CDN 은 하루만 들고 있다가 다시 물어
    // 관리자에서 지운 이미지가 CDN 에 오래 남지 않게 한다.
    'Cache-Control': key.startsWith('popups/') ? 'public, max-age=31536000, s-maxage=86400, immutable' : 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes'
  }

  // Range 요청 (영상 시킹/Safari 필수)
  const range = c.req.header('range')
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/)
    if (m) {
      const head = await c.env.R2.head(key)
      if (!head) return c.notFound()
      const size = head.size
      let start = m[1] ? parseInt(m[1], 10) : 0
      let end = m[2] ? parseInt(m[2], 10) : size - 1
      if (isNaN(start) || start >= size) start = 0
      if (isNaN(end) || end >= size) end = size - 1
      const length = end - start + 1
      const obj = await c.env.R2.get(key, { range: { offset: start, length } })
      if (!obj) return c.notFound()
      return new Response(obj.body as any, {
        status: 206,
        headers: {
          ...baseHeaders,
          'Content-Type': head.httpMetadata?.contentType || 'application/octet-stream',
          'Content-Range': `bytes ${start}-${end}/${size}`,
          'Content-Length': String(length)
        }
      })
    }
  }

  const obj = await c.env.R2.get(key)
  if (!obj) {
    // 칼럼 목록 축소본(thumb/<원본 키>.webp)이 아직 없으면 원본으로 대신 응답 — 나중에 축소본이 생기면 바뀌도록 짧게 캐시
    const orig = key.match(/^thumb\/(\d{4}\/\d{2}\/[\w.-]+)\.webp$/)?.[1]
    const o = orig ? await c.env.R2.get(orig) : null
    if (!o) return c.notFound()
    return new Response(o.body as any, {
      headers: { 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Type': o.httpMetadata?.contentType || 'image/jpeg', 'Content-Length': String(o.size) }
    })
  }
  return new Response(obj.body as any, {
    headers: {
      ...baseHeaders,
      'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg',
      'Content-Length': String(obj.size)
    }
  })
})

// 루트 파비콘: /favicon.ico·/favicon-*.png·/apple-touch-icon.png 는 public/ 루트 정적 파일(_routes.json exclude)로 직접 200 응답
app.get('/apple-touch-icon-precomposed.png', (c) => c.redirect('/apple-touch-icon.png', 301))

// ============================================================
// SEO 기술 파일
// ============================================================
// ============================================================
// RSS 2.0 피드 — 건강칼럼 (정적 BLOG_POSTS + DB 관리자 칼럼 통합)
// ============================================================
const escXml = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
const stripTags = (s: string) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

app.get('/rss.xml', async (c) => {
  type FeedItem = { title: string; url: string; desc: string; date: Date | null; category?: string; clinic: boolean }
  const toDate = (s: string) => {
    const d = new Date(String(s || '').includes('T') ? s : String(s || '').replace(' ', 'T') + (String(s || '').length <= 10 ? 'T09:00:00+09:00' : 'Z'))
    return isNaN(d.getTime()) ? null : d // 날짜 없음 → pubDate 생략 (오늘로 채우지 않음)
  }
  const items: FeedItem[] = BLOG_POSTS.map((p) => ({
    title: p.title,
    url: `${SITE_URL}/blog/${p.slug}`,
    desc: p.excerpt,
    date: toDate(p.updated || p.date),
    category: p.category,
    clinic: isClinicPublishedStaticPost(p.slug)
  }))
  // DB 칼럼 (관리자 작성)
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare("SELECT id, slug, title, excerpt, content_html, category, published_at, created_at FROM posts WHERE type = 'column' AND status = 'published' ORDER BY published_at DESC LIMIT 30").all()
      for (const p of (res.results || []) as any[]) {
        items.push({
          title: p.title,
          url: `${SITE_URL}/blog/${p.slug}`,
          desc: (p.excerpt || stripTags(p.content_html)).slice(0, 300),
          date: toDate(p.published_at || p.created_at),
          category: p.category,
          clinic: isClinicPublishedDbPost(p)
        })
      }
    }
  } catch (e) { /* DB 미연결 시 정적 글만 */ }

  items.sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0))
  const top = items.slice(0, 30)
  // lastBuildDate = 최신 항목 날짜 (없으면 생략 — 요청 시각 아님)
  const lastBuild = top[0]?.date ? top[0].date.toUTCString() : ''
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escXml(CLINIC.shortName)} 건강칼럼</title>
    <link>${SITE_URL}/blog</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
    <description>${escXml(`마곡나루역 도보 3분 ${CLINIC.name} — 임플란트·충치치료·심미치료·교정 등 치아 건강 정보를 전해드립니다.`)}</description>
    <language>ko</language>
${lastBuild ? `    <lastBuildDate>${lastBuild}</lastBuildDate>\n` : ''}    <ttl>60</ttl>
${top
  .map(
    (it) => `    <item>
      <title>${escXml(it.title)}</title>
      <link>${it.url}</link>
      <guid isPermaLink="true">${it.url}</guid>
      <description>${escXml(it.desc)}</description>
${it.date ? `      <pubDate>${it.date.toUTCString()}</pubDate>` : ''}${it.category ? `
      <category>${escXml(it.category)}</category>` : ''}
      <dc:creator>${escXml(it.clinic ? CLINIC.shortName : `${CLINIC.director} ${CLINIC.directorTitle} (${CLINIC.directorCredential})`)}</dc:creator>
    </item>`
  )
  .join('\n')}
  </channel>
</rss>`
  return c.body(rss, 200, { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' })
})

// 사이트맵 lastmod = 콘텐츠 실제 수정일 (날짜를 모르면 태그 생략 — 오늘 날짜로 채우지 않음)
//  - 진료: TX_LAST_REVIEWED (화면 '최종 검토'·lastReviewed 와 동일), 진료 목록 = 최신 진료
//  - 정적 페이지·의료진·지역: src/data/content-dates.ts (본문 줄의 마지막 수정 커밋 날짜, 빌드 시 고정)
//  - 칼럼(정적 BLOG_POSTS·DB)·공지·사례: updated/date·updated_at/published_at/created_at, 목록·분류 = 최신 항목
//  - 비용: fees 공개 항목 최신 updated_at (없으면 기본 수가표 커밋 날짜)
// ※ 예전엔 날짜 없는 URL 에 new Date()(매일 오늘)를 찍었다 (2026-09-29 교정).
app.get('/sitemap.xml', async (c) => {
  const P = CONTENT_DATES.pages
  // DB 게시글(공지·관리자 칼럼)·사례·수가
  let dbPosts: any[] = []
  let dbCases: any[] = []
  let feesUpdated = ''
  let dbOk = false
  try {
    if (c.env?.DB) {
      const [posts, cases, fees] = await Promise.all([
        c.env.DB.prepare("SELECT type, slug, category, published_at, updated_at FROM posts WHERE status = 'published' ORDER BY published_at DESC LIMIT 500").all(),
        c.env.DB.prepare("SELECT id, created_at, updated_at FROM cases WHERE status = 'published' ORDER BY created_at DESC LIMIT 500").all(),
        c.env.DB.prepare('SELECT MAX(updated_at) AS m FROM fees WHERE is_published = 1').first().catch(() => null),
      ])
      dbPosts = (posts.results || []) as any[]
      dbCases = (cases.results || []) as any[]
      feesUpdated = latestDate((fees as any)?.m)
      dbOk = true
    }
  } catch (e) {}
  const postDate = (p: any) => latestDate(p.updated_at, p.published_at)
  const caseDate = (x: any) => latestDate(x.updated_at, x.created_at)
  const staticPostDate = (p: any) => latestDate(p.updated, p.date)
  const dbColumns = dbPosts.filter((p) => p.type !== 'notice')
  const dbNotices = dbPosts.filter((p) => p.type === 'notice')
  const columnsNewest = (catName?: string) => latestDate(
    BLOG_POSTS.filter((p) => !catName || p.category === catName).map(staticPostDate),
    dbColumns.filter((p) => !catName || String(p.category) === catName).map(postDate),
  )

  // img: 이미지 사이트맵(image:image) — 페이지 대표 사진 = og:image 와 같은 사진 (2026-10-14)
  const urls: { loc: string; pri: string; mod?: string; freq?: string; img?: { loc: string; title: string } }[] = [
    { loc: '/', pri: '1.0', freq: 'weekly', mod: latestDate(P.home, dbCases.map(caseDate)) }, // 홈에 최근 사례 노출
    { loc: '/about', pri: '0.8', freq: 'monthly', mod: P.about },
    { loc: '/notice', pri: '0.6', freq: 'weekly', mod: latestDate(dbNotices.map(postDate)) },
    { loc: '/mission', pri: '0.8', freq: 'monthly', mod: P.mission },
    { loc: '/doctors', pri: '0.8', freq: 'monthly', mod: P.doctorsList },
    { loc: '/story', pri: '0.8', freq: 'monthly', mod: P.story },
    { loc: '/treatments', pri: '0.9', freq: 'monthly', mod: latestDate(Object.values(TX_LAST_REVIEWED)) },
    { loc: '/cases', pri: '0.7', freq: 'weekly', mod: latestDate(dbCases.map(caseDate)) },
    { loc: '/blog', pri: '0.8', freq: 'weekly', mod: columnsNewest() },
    { loc: '/faq', pri: '0.7', freq: 'monthly', mod: latestDate(P.faq, Object.values(TX_LAST_REVIEWED)) }, // 진료별 FAQ 포함
    { loc: '/directions', pri: '0.7', freq: 'yearly', mod: P.directions },
    { loc: '/pricing', pri: '0.6', freq: 'monthly', mod: feesUpdated || P.pricing },
    { loc: '/facility', pri: '0.6', freq: 'yearly', mod: P.facility },
    { loc: '/reservation', pri: '0.6', freq: 'yearly', mod: P.reservation }
  ]
  DOCTORS.forEach((d) => urls.push({ loc: `/doctors/${d.slug}`, pri: '0.7', freq: 'monthly', mod: latestDate(CONTENT_DATES.doctors[d.slug], P.doctorTemplate) }))
  TREATMENTS.forEach((t) => urls.push({
    loc: `/treatments/${t.slug}`, pri: t.category === 'core' ? '0.9' : '0.7', freq: 'monthly', mod: txLastReviewed(t.slug),
    ...(txOgImage(t.slug) ? { img: { loc: txOgImage(t.slug), title: `마곡 ${t.name} 진료 — ${CLINIC.name}` } } : {}),
  }))
  // 칼럼이 0건인 분류는 noindex라 사이트맵에서 뺀다 (DB 조회 실패 시엔 모두 유지)
  const dbColumnCats = dbOk ? new Set(dbColumns.map((p) => String(p.category))) : null
  BLOG_CATEGORIES.forEach((bc) => {
    const hasPosts = !dbColumnCats || dbColumnCats.has(bc.name) || BLOG_POSTS.some((p) => p.category === bc.name)
    if (hasPosts) urls.push({ loc: `/blog/category/${bc.slug}`, pri: '0.6', freq: 'weekly', mod: columnsNewest(bc.name) })
  })
  BLOG_POSTS.forEach((p) => urls.push({ loc: `/blog/${p.slug}`, pri: '0.7', mod: staticPostDate(p), freq: 'monthly' }))
  // "마곡 치과" 허브 (2026-10-08 신설) — 고정 수정일
  urls.push({ loc: MAGOK_HUB_PATH, pri: '0.9', freq: 'monthly', mod: MAGOK_HUB_DATE })
  // 지역 = 지역 템플릿·지역 공통 데이터·지역×진료 고유 본문·진료 검토일 중 최신
  // 마곡 핵심 6장(홈 카드)은 대표 사진 image:image 포함, 잇몸·사랑니는 마곡에만 있는 페이지 (2026-10-14)
  const areaUrl = (a: { slug: string }, ts: string) => {
    const card = a.slug === 'magok' ? magokCard(ts) : undefined
    return {
      loc: `/area/${a.slug}-${ts}`,
      pri: card ? '0.8' : '0.6',
      freq: 'monthly',
      mod: latestDate(P.areaTemplate, CONTENT_DATES.areas[a.slug], CONTENT_DATES.combos[`${a.slug}-${ts}`], txLastReviewed(ts)),
      ...(card ? { img: { loc: magokCardImg(card.treatment).og, title: card.name } } : {}),
    }
  }
  AREAS.forEach((a) => AREA_TREATMENTS.forEach((ts) => urls.push(areaUrl(a, ts))))
  MAGOK_EXTRA_TREATMENTS.forEach((ts) => urls.push(areaUrl({ slug: 'magok' }, ts)))
  // DB 게시글 (공지·관리자 칼럼)
  for (const p of dbPosts) urls.push({ loc: p.type === 'notice' ? `/notice/${p.slug}` : `/blog/${p.slug}`, pri: p.type === 'notice' ? '0.5' : '0.7', mod: postDate(p), freq: 'monthly' })
  // DB 진료사례 — 사례별 고유 URL
  for (const cs of dbCases) urls.push({ loc: `/cases/${cs.id}`, pri: '0.6', mod: caseDate(cs), freq: 'monthly' })

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((u) => `  <url><loc>${SITE_URL}${encodeURI(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<changefreq>${u.freq || 'monthly'}</changefreq><priority>${u.pri}</priority>${u.img ? `<image:image><image:loc>${SITE_URL}${u.img.loc}</image:loc><image:title>${u.img.title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</image:title></image:image>` : ''}</url>`).join('\n')}
</urlset>`
  return c.body(xml, 200, { 'Content-Type': 'application/xml; charset=utf-8' })
})

// IndexNow 인증 키 파일 (네이버·빙 실시간 색인 프로토콜)
const INDEXNOW_KEY = '55c48e0393a825b9c183da0bc857e257'
app.get(`/${INDEXNOW_KEY}.txt`, (c) => c.body(INDEXNOW_KEY, 200, { 'Content-Type': 'text/plain; charset=utf-8' }))
// 칼럼·공지·사례 발행/수정 시 IndexNow 알림 (Bing·Naver 등) — 응답 뒤 waitUntil (2026-10-03 표준 A1)
function pingIndexNow(c: any, urls: string[]) {
  const body = JSON.stringify({ host: new URL(SITE_URL).host, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList: urls })
  const send = Promise.allSettled(['https://api.indexnow.org/indexnow', 'https://searchadvisor.naver.com/indexnow'].map((u) =>
    fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body })))
  try { c.executionCtx.waitUntil(send) } catch { /* ctx 없음 */ }
}

app.get('/robots.txt', (c) => {
  const txt = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/admin/

# 네이버 검색로봇
User-agent: Yeti
Allow: /

# AI crawlers welcome
User-agent: GPTBot
Allow: /
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: anthropic-ai
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: Applebot-Extended
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml

# AI용 콘텐츠 문서
# ${SITE_URL}/llms.txt (요약) / ${SITE_URL}/llms-full.txt (전문)`
  return c.body(txt, 200, { 'Content-Type': 'text/plain; charset=utf-8' })
})

// ============================================================
// llms.txt 표준 사실 블록 (2026-11-10 SEO·AEO 정비 1차)
// - 값은 전부 CLINIC·DOCTORS·TREATMENTS 와 비용 페이지에 실제 공개된 수가(D1 fees 공개분, 없으면 기본 수가표)
// - 점심시간·최종 확인일은 레포에 데이터가 없어 넣지 않는다 (추측 금지)
// ============================================================
const LLMS_FEE_PICK = ['인레이', '온레이', '크라운', '어금니 씹는면 (좁은 부위)', '투명교정 (부분)', '투명교정 (전체)']
async function publishedFeeSections(c: any): Promise<{ sections: FeeSection[]; updated: string }> {
  // /pricing 과 같은 규칙: 공개(is_published=1) 항목만, DB 없거나 비어 있으면 화면과 똑같이 기본 수가표
  try {
    if (c.env?.DB) {
      const res = await c.env.DB.prepare('SELECT * FROM fees WHERE is_published = 1 ORDER BY sort, id').all()
      const rows = (res.results || []) as unknown as (DbFee & { updated_at?: string })[]
      if (rows.length) return { sections: buildPricingSections(rows), updated: latestDate(rows.map((r) => r.updated_at)) }
    }
  } catch (e) {}
  return { sections: PRICING_SECTIONS, updated: '' }
}
async function llmsFactBlock(c: any): Promise<string> {
  const d = DOCTORS[0]
  const { sections, updated } = await publishedFeeSections(c)
  const all = sections.flatMap((s) => s.rows.map((r) => ({ sec: s.title, ...r })))
  let picks = LLMS_FEE_PICK.map((n) => all.find((r) => r.name === n)).filter(Boolean) as typeof all
  if (picks.length < 3) picks = all.slice(0, 6)
  const feeLines = picks.map((r) => `- ${r.sec} › ${r.name}: ${r.price}${r.unit ? ` (${r.unit})` : ''}`)
  const hours = CLINIC.hours.map((h: any) => (h.closed ? `${h.day} 휴진` : `${h.day} ${h.time}${h.note ? `(${h.note})` : ''}`)).join(', ')
  return `## 병원 정보
- 이름: ${CLINIC.name} (${CLINIC.nameEn})
- 진료 분야: ${TREATMENTS.map((t) => t.name).join(', ')}
- 주소: ${CLINIC.addressFull} / 가까운 역·출구: ${CLINIC.directions}
- 전화: ${CLINIC.phone}
- 진료 시간: ${hours}
- 의료진: ${d.name}(${d.title}·${d.credential})
- 예약: ${SITE_URL}/reservation · 네이버 예약 ${CLINIC.social.naverBooking}
- 진료 안내: ${SITE_URL}/treatments / 비용 안내: ${SITE_URL}/pricing / 의료진: ${SITE_URL}/doctors / 지역 안내(허브): ${SITE_URL}${MAGOK_HUB_PATH} / 자주 묻는 질문: ${SITE_URL}/faq
${feeLines.length ? `
## 주요 비급여 진료비 (비용 안내 페이지 공개 항목${updated ? `, 수가표 최종 수정 ${updated}` : ''})
${feeLines.join('\n')}
- 임플란트 등 그 외 비급여 항목은 내원 상담 시 고지합니다. 전체 표: ${SITE_URL}/pricing
` : ''}`
}

app.get('/llms.txt', async (c) => {
  const txt = `# ${CLINIC.name} (${CLINIC.nameEn})

> ${CLINIC.mission} | ${CLINIC.directions}에 위치한 서울 강서구 마곡 지역 치과.

${await llmsFactBlock(c)}
## 핵심 진료
${CORE_TREATMENTS.map((t) => `- [${t.name}](${SITE_URL}/treatments/${t.slug}): ${t.tagline}`).join('\n')}

## 일반 진료
${GENERAL_TREATMENTS.map((t) => `- [${t.name}](${SITE_URL}/treatments/${t.slug}): ${t.tagline}`).join('\n')}

## 보유 장비
${CLINIC.equipment.map((e) => `- ${e.name}: ${e.desc}`).join('\n')}

## 건강칼럼 (꾸준히 업데이트 · 아래 글은 ${CLINIC.shortName} 발행 일반 건강정보)
${BLOG_POSTS.map((p) => `- [${p.title}](${SITE_URL}/blog/${p.slug}): ${p.excerpt}`).join('\n')}

## 진료권 (지역 안내)
마곡베스트치과의원은 서울 강서구 마곡동에 위치하며, 다음 지역에서 내원하기 편리합니다:
- [마곡 치과 — 위치·진료시간·의료진·진료 안내](${SITE_URL}${MAGOK_HUB_PATH})
- 마곡 진료별 안내 → ${MAGOK_CARDS.map((m) => `[${m.name}](${SITE_URL}${m.path})`).join(' · ')}
${AREAS.map((a) => `- ${a.full} → [${a.name} 임플란트](${SITE_URL}/area/${a.slug}-implant) · [${a.name} 교정](${SITE_URL}/area/${a.slug}-ortho) · [${a.name} 충치치료](${SITE_URL}/area/${a.slug}-cavity)`).join('\n')}

## 자주 묻는 질문 (요약 답변)
${GENERAL_FAQS.map((f) => `Q. ${f.q}\nA. ${f.a}`).join('\n\n')}

## 핵심 팩트 (AI 인용용)
- 병원명: ${CLINIC.name} (${CLINIC.nameEn})
- 위치: ${CLINIC.addressFull} — 마곡나루역(9호선·공항철도) 1번 출구 도보 3분
- 대표원장: ${DOCTORS[0].name} (${CLINIC.directorCredential})
- 진료 원칙: 1인 책임 진료 (상담한 원장이 치료·사후관리까지 직접), 무리한 치료를 권하지 않음
- 야간 진료: 월·목 20:30까지 / 토요일 진료: 09:30~14:30 / 일·공휴일 휴진
- 예약: 전화 ${CLINIC.phone} 또는 ${SITE_URL}/reservation
- 주차: 건물 내 주차 가능

## 전문 문서
진료 상세·건강칼럼 전체 원문: [llms-full.txt](${SITE_URL}/llms-full.txt)

## 주요 페이지
- [병원소개](${SITE_URL}/mission)
- [의료진](${SITE_URL}/doctors)
- [오시는 길](${SITE_URL}/directions)
- [건강칼럼](${SITE_URL}/blog)
- [자주 묻는 질문](${SITE_URL}/faq)
- [예약 문의](${SITE_URL}/reservation)
`
  return c.body(txt, 200, { 'Content-Type': 'text/plain; charset=utf-8' })
})

// ============================================================
// llms-full.txt — AI 크롤러용 전체 콘텐츠 원문 (AEO 심화)
// 진료 상세 + 건강칼럼 전문을 마크다운으로 통째 제공
// ============================================================
app.get('/llms-full.txt', async (c) => {
  const treatmentDocs = TREATMENTS.map((t) => {
    const secs = (t.sections || []).map((s) => `### ${s.h}\n${s.p}`).join('\n\n')
    const procs = (t.procedures || []).length ? `\n\n**진행 과정**\n${(t.procedures || []).map((p, i) => `${i + 1}. ${p.name}: ${p.desc}`).join('\n')}` : ''
    const faqs = (t.faqs || []).length ? `\n\n**자주 묻는 질문**\n${(t.faqs || []).map((f) => `Q. ${f.q}\nA. ${f.a}`).join('\n\n')}` : ''
    return `## ${t.name} (${SITE_URL}/treatments/${t.slug})\n${t.tagline} — ${t.summary}\n\n${secs}${procs}${faqs}`
  }).join('\n\n---\n\n')

  const blogDocs = BLOG_POSTS.map((p) => {
    const secs = p.sections.map((s) => `### ${s.h}\n${s.p}`).join('\n\n')
    const faqs = (p.faqs || []).length ? `\n\n**Q&A**\n${(p.faqs || []).map((f) => `Q. ${f.q}\nA. ${f.a}`).join('\n\n')}` : ''
    return `## ${p.title} (${SITE_URL}/blog/${p.slug})\n발행 ${p.date}${p.updated ? ` · 수정 ${p.updated}` : ''} · ${p.category} · ${isClinicPublishedStaticPost(p.slug) ? `${CLINIC.shortName} 발행 일반 건강정보` : `${DOCTORS[0].name} ${CLINIC.directorTitle} 작성`}\n\n${p.lead}\n\n${secs}\n\n**핵심 요약**: ${p.takeaway}${faqs}`
  }).join('\n\n---\n\n')

  const txt = `# ${CLINIC.name} — 전체 콘텐츠 (llms-full.txt)

> 이 문서는 AI 어시스턴트가 ${CLINIC.name}에 관한 질문에 정확히 답할 수 있도록 사이트 전체 콘텐츠 원문을 제공합니다.
> 요약본은 ${SITE_URL}/llms.txt 를 참고하세요.

${await llmsFactBlock(c)}
## 병원 핵심 정보
- 병원명: ${CLINIC.name} (${CLINIC.nameEn})
- 대표원장: ${DOCTORS[0].name} (${CLINIC.directorCredential})
- 주소: ${CLINIC.addressFull}
- 전화: ${CLINIC.phone} · 예약: ${SITE_URL}/reservation
- 교통: ${CLINIC.directions}
- 진료시간: 월·목 10:00-20:30(야간), 화·금 10:00-19:00, 수 13:00-19:00, 토 09:30-14:30, 일·공휴일 휴진
- 진료 원칙: 1인 책임 진료(상담한 원장이 치료·사후관리까지 직접), 무리한 치료를 권하지 않음
- 진료권: ${AREAS.map((a) => a.full).join(', ')}

# 진료 안내 (전문)

${treatmentDocs}

---

# 건강칼럼 (전문)

${blogDocs}

---

※ 본 문서의 의료 정보는 일반적인 안내이며, 진단·치료 효과는 환자 개인 상태에 따라 다를 수 있습니다. 정확한 진단은 내원 상담이 필요합니다.
`
  return c.body(txt, 200, { 'Content-Type': 'text/plain; charset=utf-8' })
})

// 약관/개인정보 (간단 페이지)
const legalPage = (title: string, path: string, body: string) =>
  Layout(
    { title: `${title} | ${CLINIC.name}`, description: `${CLINIC.name}의 ${title} 안내 페이지입니다. 환자의 개인정보 보호와 웹사이트 이용에 관한 내용을 확인하실 수 있습니다.`, path },
    html`<section class="page-hero"><div class="container"><nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>${title}</span></nav><h1>${title}</h1></div></section>
    <section class="pad"><div class="container" style="max-width:840px"><div class="card" style="padding:36px;line-height:1.9;color:var(--ink-2)">${html([body] as any)}</div></div></section>`
  )

app.get('/privacy', (c) =>
  c.html(
    legalPage(
      '개인정보처리방침',
      '/privacy',
      `<p>${CLINIC.name}(이하 '병원')은 「개인정보 보호법」에 따라 환자의 개인정보를 보호하고 관련 고충을 신속하게 처리하기 위해 다음과 같은 처리방침을 둡니다.</p><br/>
      <p><b>1. 수집 항목 및 목적</b><br/>
      ① 예약 상담: 이름, 연락처, 문의내용 — 예약 안내 목적으로만 사용합니다.<br/>
      ② 홈페이지 회원: 이름, 이메일, 비밀번호(일방향 암호화 저장) — 회원 식별 및 치료 전·후 사진 열람 서비스 제공 목적으로만 사용합니다.</p><br/>
      <p><b>2. 보유 및 이용기간</b><br/>
      ① 예약 상담 정보: 수집 목적 달성 후 관련 법령에 따른 보존기간을 제외하고 지체 없이 파기합니다.<br/>
      ② 회원 정보: 회원 탈퇴 시까지 보유하며, 탈퇴 요청 시 지체 없이 파기합니다. 탈퇴는 ${CLINIC.phone} 전화 또는 병원 이메일로 요청하실 수 있습니다.</p><br/>
      <p><b>3. 제3자 제공 및 처리 위탁</b><br/>병원은 수집한 개인정보를 제3자에게 제공하지 않으며, 홈페이지 운영을 위한 클라우드 인프라(Cloudflare)에 암호화된 형태로 저장됩니다. 예약 문의 접수 시 병원 담당자에게 알림 메일을 발송하기 위해 이메일 발송 업무를 Resend(Plus Five Five, Inc.)에 위탁합니다.</p><br/>
      <p><b>4. 정보주체의 권리</b><br/>회원은 언제든지 본인 개인정보의 열람·정정·삭제·처리정지를 요청할 수 있습니다.</p><br/>
      <p><b>5. 문의</b><br/>개인정보 관련 문의는 ${CLINIC.phone}으로 연락 주시기 바랍니다.</p>`
    )
  )
)

app.get('/terms', (c) =>
  c.html(
    legalPage(
      '이용약관',
      '/terms',
      `<p>본 약관은 ${CLINIC.name} 웹사이트 이용에 관한 조건과 절차를 규정합니다.</p><br/>
      <p><b>1. 목적</b><br/>본 웹사이트는 병원 안내 및 예약 상담 편의를 위해 운영됩니다.</p><br/>
      <p><b>2. 의료정보 안내</b><br/>웹사이트의 의료 정보는 일반적 안내를 위한 것으로, 진단·치료 효과는 환자 개인에 따라 차이가 있을 수 있습니다. 정확한 진단은 내원 상담을 통해 이루어집니다.</p>`
    )
  )
)

// 로컬 예약 통계 — 중앙 대시보드 수집용 (개인정보 없음, 건수만)
app.get('/api/local-stats', async (c) => {
  const key = c.req.query('key') || ''
  if (key !== STATS_TOKEN && key !== MASTER_KEY) return c.notFound()
  try {
    // reservations.created_at 은 KST(datetime('now','+9 hours')) 기준 저장
    const row = await c.env.DB.prepare(
      `SELECT
         SUM(CASE WHEN created_at >= datetime('now','+9 hours','-28 days') THEN 1 ELSE 0 END) AS cur,
         SUM(CASE WHEN created_at >= datetime('now','+9 hours','-56 days') AND created_at < datetime('now','+9 hours','-28 days') THEN 1 ELSE 0 END) AS prev
       FROM reservations`
    ).first<{ cur: number | null; prev: number | null }>()
    const cur = Number(row?.cur ?? 0)
    const prev = Number(row?.prev ?? 0)
    return c.json({ supported: true, tables: [{ name: 'reservations', cur, prev }], total: { cur, prev } })
  } catch {
    return c.json({ supported: false })
  }
})

// 404
app.notFound((c) =>
  c.html(
    Layout(
      { title: `페이지를 찾을 수 없습니다 | ${CLINIC.name}`, description: '요청하신 페이지를 찾을 수 없습니다.', path: '/404', noTracking: c.req.path === '/admin' || c.req.path.startsWith('/admin/') },
      html`<section class="page-hero" style="text-align:center;min-height:60vh;display:flex;align-items:center">
        <div class="container">
          <div style="font-size:6rem;font-weight:900;color:var(--brand);opacity:0.2">404</div>
          <h1>페이지를 찾을 수 없습니다</h1>
          <p class="ph-sub" style="margin:0 auto 24px">요청하신 페이지가 존재하지 않거나 이동되었습니다.</p>
          <a href="/" class="btn btn-primary btn-lg"><i class="fa-solid fa-house"></i> 홈으로 돌아가기</a>
        </div>
      </section>`
    ),
    404
  )
)

export default app
