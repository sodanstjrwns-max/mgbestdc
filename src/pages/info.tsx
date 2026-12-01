import { html, raw } from 'hono/html'
import { hubA } from '../data/hub-link'
import { CLINIC, CORE_TREATMENTS, GENERAL_TREATMENTS, TREATMENTS, GENERAL_FAQS, AREAS, AREA_TREATMENTS, getTreatment, DOCTORS } from '../data/clinic'
import { srcset, SIZES } from '../components/img'
import { TX_DETAIL } from '../data/tx-detail'
import { AREA_ENTRIES, AREA_REGION_LOCAL } from '../data/area-local'
import { MAGOK_CARDS, magokCard, magokCardImg, magokCardGridHtml } from '../data/magok-cards'

// ============================================================
// 소개 허브 (/about) — 소개 카테고리 진입점 (블랑쉬식 단순 위계)
// ============================================================
export function AboutHubPage() {
  const d = DOCTORS[0]
  const items = [
    { href: '/mission', icon: 'fa-hand-holding-heart', title: '병원소개', desc: `${CLINIC.mission} — 마곡베스트치과의 철학과 약속을 소개합니다.` },
    { href: '/doctors', icon: 'fa-user-doctor', title: '의료진', desc: `${CLINIC.directorCredential} ${d.name} 대표원장. 1인 책임 진료의 원칙을 확인하세요.` },
    { href: '/facility', icon: 'fa-hospital', title: '시설·장비', desc: '3D CT·프라임스캐너·임플란트 카보 엔진·에어플로우 등 진단·진료 장비와 진료 공간.' },
    { href: '/directions', icon: 'fa-location-dot', title: '오시는 길', desc: `${CLINIC.directions}. 진료시간·주차 안내까지 한 번에.` }
  ]
  return html`
    <section class="page-hero" data-ghost="ABOUT">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>소개</span></nav>
        <span class="eyebrow">ABOUT</span>
        <h1>마곡베스트치과를<br /><span class="grad">소개합니다</span></h1>
        <p class="ph-sub">${CLINIC.vision}. 철학과 사람, 공간과 위치까지 — 궁금하신 것부터 살펴보세요.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        <div class="blog-grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">
          ${raw(
            items
              .map(
                (it, i) => `
            <a href="${it.href}" class="blog-card reveal reveal-d${(i % 3) + 1}">
              <span class="bc-ico"><i class="fa-solid ${it.icon}"></i></span>
              <h2 class="h3" style="margin-top:8px">${it.title}</h2>
              <p>${it.desc}</p>
              <div class="bc-meta"><span class="bc-read">자세히 보기</span></div>
            </a>`
              )
              .join('')
          )}
        </div>
      </div>
    </section>

    <section class="pad-sm"><div class="container"><div class="cta-band reveal">
      <span class="label" style="justify-content:center">진료가 궁금하시다면</span>
      <h2>어떤 진료를 받아야 할지<br /><em>함께 찾아드립니다</em></h2>
      <p>증상만 말씀해 주셔도 됩니다. 정밀 진단 후 필요한 진료를 과장 없이 안내드립니다.</p>
      <div class="cta-actions">
        <a href="/treatments" class="btn btn-primary">진료 안내 보기 <i class="fa-solid fa-arrow-right"></i></a>
        <a href="/reservation" class="btn btn-ghost">예약 문의</a>
      </div>
    </div></div></section>
  `
}

// ============================================================
// 병원소개 / 미션
// ============================================================
export function MissionPage() {
  const d = DOCTORS[0]
  return html`
    <section class="page-hero" data-ghost="PROMISE" style="text-align:center">
      <div class="container">
        <nav class="breadcrumb" style="justify-content:center"><a href="/">홈</a><span class="sep">/</span><span>병원소개</span></nav>
        <span class="eyebrow" style="display:inline-flex">우리의 약속</span>
        <h1 style="font-size:clamp(2.2rem,6vw,3.6rem);max-width:900px;margin:0 auto 18px">정직한 진료와 맞춤 치료로<br />환자의 삶을 끝까지 함께하겠습니다</h1>
        <p class="ph-sub" style="margin:0 auto">${CLINIC.vision}를 향해,<br />마곡베스트치과의원이 환자 한 분 한 분과 함께합니다.</p>
      </div>
    </section>

    <!-- 개원 이야기: 실촬영 영상 스플릿 -->
    <section class="pad">
      <div class="container">
        <div class="feature-split">
          <div class="reveal">
            <span class="eyebrow">개원 이야기</span>
            <h2 class="section-title">고향에서<br /><span class="grad">시작한 치과</span></h2>
            <p class="section-lead">${d.philosophy}</p>
            <p style="margin-top:18px;color:var(--ink-2)">단순히 치료만 하는 곳이 아니라, 환자분이 진료를 마치고 문을 나설 때 어떠한 불편도 최소화할 수 있도록. 그것이 마곡베스트치과가 가장 중요하게 생각하는 가치입니다.</p>
            <div style="margin-top:26px"><a href="/story" class="btn btn-ghost">원장의 스토리 읽기 <i class="fa-solid fa-arrow-right"></i></a></div>
          </div>
          <div class="mv-media reveal reveal-wipe" aria-label="실제 상담 영상">
            <video autoplay muted loop playsinline preload="metadata" poster="/static/img/video/clip-consult-poster.jpg">
              <source src="/media/video/clip-consult.mp4" type="video/mp4" />
            </video>
            <span class="mv-tag">실제 상담 모습</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 인용 밴드 -->
    <section class="pad-sm tone">
      <div class="container narrow">
        <div class="reveal" style="text-align:center">
          <span class="eyebrow" style="display:inline-flex">진료 철학</span>
          <h2 class="story-quote" style="margin-left:auto;margin-right:auto">“치료가 끝나는 순간이 아니라,<br /><span class="grad">오래 편안한 일상</span>이 목표입니다.”</h2>
          <p class="story-attr" style="margin-top:16px">— ${d.name} 대표원장 · ${CLINIC.directorCredential}</p>
        </div>
      </div>
    </section>

    <!-- 네 가지 약속 -->
    <section class="pad">
      <div class="container">
        <div class="section-head reveal">
          <span class="eyebrow">PROMISE</span>
          <h2 class="section-title">마곡베스트치과의<br /><span class="grad">네 가지 약속</span></h2>
        </div>
        <div class="promise-grid">
          <div class="promise-card reveal"><span class="pc-no">01</span><span class="pc-ico"><i class="fa-solid fa-scale-balanced"></i></span><h3>하지 않아도 되는 치료는, 그렇게 말합니다</h3><p>자연치아를 살릴 수 있다면 임플란트보다 보존을 먼저 안내합니다. 지금 하지 않아도 되는 치료는 그렇게 말씀드립니다.</p></div>
          <div class="promise-card reveal reveal-d1"><span class="pc-no">02</span><span class="pc-ico"><i class="fa-solid fa-user-gear"></i></span><h3>스캐너로 보고, 이해하면 시작합니다</h3><p>프라임스캐너 디지털 스캔으로 현재 상태를 화면으로 직접 보여드리고, 환자분이 충분히 이해한 뒤 치료를 시작합니다.</p></div>
          <div class="promise-card reveal reveal-d2"><span class="pc-no">03</span><span class="pc-ico"><i class="fa-solid fa-handshake-angle"></i></span><h3>치료한 원장이 끝까지 봅니다</h3><p>진단부터 치료, 사후 관리까지 김민 대표원장이 직접 담당합니다. 담당이 바뀌지 않아 치료 방향이 중간에 달라지지 않습니다.</p></div>
          <div class="promise-card reveal reveal-d3"><span class="pc-no">04</span><span class="pc-ico"><i class="fa-solid fa-couch"></i></span><h3>통증이 걱정되시는 분께</h3><p>마취부터 천천히, 아프면 언제든 손을 들어 멈추실 수 있게 안내합니다. 월·목 야간 20:30까지 진료해 톴근 후에도 다녀가실 수 있습니다.</p></div>
        </div>
      </div>
    </section>

    <!-- 약속이 지켜지는 진료 과정: 실촬영 3스텝 -->
    <section class="pad tone">
      <div class="container">
        <div class="section-head reveal">
          <span class="eyebrow">HOW WE WORK</span>
          <h2 class="section-title">약속이 지켜지는 <span class="grad">진료 과정</span></h2>
          <p class="section-lead">말뿐인 약속이 아니라, 진료실에서 매일 반복되는 순서입니다.</p>
        </div>
        <div class="pr-steps">
          <div class="pr-step reveal">
            <div class="pr-img"><img src="/static/img/p2612/tx-ortho.webp" srcset="${srcset('/static/img/p2612/tx-ortho.webp')}" sizes="${SIZES.third}" alt="CT 영상을 함께 보며 설명하는 모습" loading="lazy" decoding="async" /><span class="pr-no">STEP 1</span></div>
            <h3>정밀 진단, 함께 보며 설명</h3>
            <p>CT·구강스캐너로 상태를 확인하고, 영상을 화면에 띄워 환자분과 같이 봅니다. 이해되지 않는 치료는 시작하지 않습니다.</p>
          </div>
          <div class="pr-step reveal reveal-d1">
            <div class="pr-img"><img src="/static/img/p2612/consult.webp" srcset="${srcset('/static/img/p2612/consult.webp')}" sizes="${SIZES.third}" alt="치료 계획을 상담하는 대표원장" loading="lazy" decoding="async" /><span class="pr-no">STEP 2</span></div>
            <h3>과하지 않은 치료 계획</h3>
            <p>가능한 선택지를 모두 설명드리고, 환자분의 상황에 맞는 계획을 함께 정합니다. 서두르게 하지 않습니다.</p>
          </div>
          <div class="pr-step reveal reveal-d2">
            <div class="pr-img"><img src="/static/img/p2612/tx-gum.webp" srcset="${srcset('/static/img/p2612/tx-gum.webp')}" sizes="${SIZES.third}" alt="확대경을 착용하고 정밀 진료 중인 대표원장" loading="lazy" decoding="async" /><span class="pr-no">STEP 3</span></div>
            <h3>1인 책임진료, 그리고 관리</h3>
            <p>상담부터 치료, 치료 후 검진까지 대표원장이 직접 확인합니다. 담당자가 바뀌지 않으니 과정 전체가 이어집니다.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 드론 전경 밴드 -->
    <section class="story-drone" aria-label="마곡베스트치과 전경">
      <div class="sd-media" aria-hidden="true">
        <video autoplay muted loop playsinline preload="metadata" poster="/static/img/video/drone-b-poster.jpg">
          <source src="/media/video/drone-b.mp4" type="video/mp4" />
        </video>
        <div class="sd-scrim"></div>
      </div>
      <div class="container sd-inner">
        <div class="reveal">
          <span class="eyebrow light">MAGOK, SEOUL</span>
          <h2>고향 마곡에서,<br />오래 볼 수 있는 치과가 되겠습니다.</h2>
          <p>${CLINIC.addressShort} · 마곡나루역 도보 3분</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:24px">
            <a href="/story" class="btn btn-white">원장의 스토리 보기 <i class="fa-solid fa-arrow-right"></i></a>
          </div>
        </div>
      </div>
    </section>

    <section class="pad-sm">
      <div class="container"><div class="fact-strip reveal">
        <div class="fact"><strong class="fact-num"><span data-countup="${CLINIC.openedYear}">${CLINIC.openedYear}</span><em>년 개원</em></strong><span>마곡에서 꾸준히 진료합니다</span></div>
        <div class="fact"><strong class="fact-num"><span data-countup="1">1</span><em>인 책임진료</em></strong><span>상담부터 치료 후 관리까지</span></div>
        <div class="fact"><strong class="fact-num"><span data-countup="3">3</span><em>곳 자문위원</em></strong><span>국내 임플란트사 자문</span></div>
        <div class="fact"><strong class="fact-num">CT<em>·스캐너</em></strong><span>정밀 디지털 장비 상시 운용</span></div>
      </div></div>
    </section>

    <section class="pad-sm"><div class="cta-band"><div class="cta-inner"><div class="reveal" style="text-align:center">
      <h2 style="color:#fff">마곡베스트치과와 함께 시작하세요</h2><p style="color:rgba(255,255,255,0.9);max-width:560px;margin:14px auto 28px">정직한 진료와 맞춤 치료로 환자분의 삶을 끝까지 함께하겠습니다.</p>
      <div class="cta-actions"><a href="/reservation" class="btn btn-white btn-lg">예약 문의</a><a href="/doctors" class="btn btn-glass btn-lg" style="border-color:rgba(255,255,255,0.4)">의료진 보기</a></div>
    </div></div></div></section>
  `
}

// ============================================================
// 오시는 길
// ============================================================
export function DirectionsPage() {
  return html`
    <section class="page-hero" data-ghost="LOCATION">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>오시는 길</span></nav>
        <span class="eyebrow">오시는 길</span>
        <h1>오시는 <span class="grad">길</span></h1>
        <p class="ph-sub">${CLINIC.directions}. 편하게 찾아오실 수 있도록 안내드립니다.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        <div class="feature-split">
          <div class="reveal">
            <table class="info-table">
              <tr><th>주소</th><td>${CLINIC.addressFull}</td></tr>
              <tr><th>지하철</th><td>${CLINIC.station} 1번 출구에서 도보 3분</td></tr>
              <tr><th>대표전화</th><td><a href="tel:${CLINIC.phoneRaw}" style="color:var(--brand);font-weight:700">${CLINIC.phone}</a></td></tr>
              <tr><th>주차</th><td>건물 내 주차 가능 (자세한 사항은 전화 문의)</td></tr>
            </table>

            <h2 style="margin:32px 0 16px;font-size:1.2rem">진료 시간</h2>
            <table class="info-table">
              ${raw(CLINIC.hours.map((h) => `<tr><th>${h.day}</th><td>${h.time}${h.note ? ` <span style="color:var(--brand);font-weight:600">(${h.note})</span>` : ''}</td></tr>`).join(''))}
            </table>
          </div>

          <div class="reveal reveal-d1">
            <a href="https://map.naver.com/v5/search/${encodeURIComponent(CLINIC.addressFull)}" target="_blank" rel="noopener"
               style="display:block;border-radius:var(--radius-lg);overflow:hidden;box-shadow:var(--sh-md);position:relative;text-decoration:none">
              <img src="/static/img/p2612/hero-lobby.webp" srcset="${srcset('/static/img/p2612/hero-lobby.webp', 1920)}" sizes="${SIZES.half}" alt="${CLINIC.name} 접수·대기 공간" loading="lazy" decoding="async" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block" />
              <div style="position:absolute;inset:0;background:linear-gradient(180deg,transparent 30%,rgba(23,32,28,0.82));display:flex;align-items:flex-end;padding:26px">
                <div>
                  <div style="font-weight:800;color:#fff;font-size:1.2rem">${CLINIC.name}</div>
                  <div style="color:rgba(255,255,255,0.8);margin-top:4px;font-size:0.9rem">${CLINIC.addressShort}</div>
                  <span class="btn btn-primary" style="margin-top:14px"><i class="fa-solid fa-map"></i> 네이버 지도에서 보기</span>
                </div>
              </div>
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- 드론 전경 밴드 — 하늘에서 본 위치 -->
    <section class="story-drone" aria-label="하늘에서 본 마곡베스트치과 위치">
      <div class="sd-media" aria-hidden="true">
        <video autoplay muted loop playsinline preload="metadata" poster="/static/img/video/drone-c-poster.jpg">
          <source src="/media/video/drone-c.mp4" type="video/mp4" />
        </video>
        <div class="sd-scrim"></div>
      </div>
      <div class="container sd-inner">
        <div class="reveal">
          <span class="eyebrow light">BOTANIC BIZ TOWER 3F</span>
          <h2>마곡나루역 1번 출구 앞,<br />보타닉비즈타워 310~312호입니다.</h2>
          <p>${CLINIC.station} 1번 출구 도보 3분 · 건물 내 주차 가능</p>
        </div>
      </div>
    </section>
  `
}

// ============================================================
// 비용 안내 (비급여 진료비 고지)
// ============================================================
// 비급여 수가표 데이터 (의료법 제45조 비급여 진료비용 고지)
export type FeeRow = { name: string; detail?: string; price: string; unit?: string }
export type FeeSection = { title: string; icon: string; note?: string; rows: FeeRow[] }
export type DbFee = { id: number; section: string; name: string; detail: string; price: string; unit: string; sort: number; is_published: number }

export const PRICING_SECTIONS: FeeSection[] = [
  {
    title: '인레이 · 크라운',
    icon: 'fa-crown',
    note: '충치·파절 범위에 따라 인레이/온레이/크라운 중 치아를 가장 적게 깎는 방법을 우선 제안드립니다. 안내된 비용에는 임시치아(임시 수복)와 치료 후 체크 내원 비용이 모두 포함되어 있습니다.',
    rows: [
      { name: '인레이', detail: '치아 색과 유사한 세라믹 부분 수복', price: '300,000원', unit: '치아당' },
      { name: '온레이', detail: '교두를 덮는 넓은 범위 부분 수복', price: '350,000원', unit: '치아당' },
      { name: '크라운', detail: '지르코니아 등 전체 수복 (코어 필요 시 70,000원 별도)', price: '450,000원', unit: '치아당' },
      { name: '치아 기둥 (파이버 포스트)', detail: '신경치료 후 치아 보강 기둥', price: '100,000원', unit: '치아당' }
    ]
  },
  {
    title: '레진 — 충치 치료',
    icon: 'fa-tooth',
    note: '충치 위치와 범위에 따라 비용이 다르며, 진단 후 부위별로 정확히 안내드립니다.',
    rows: [
      { name: '어금니 씹는면 (좁은 부위)', price: '100,000원', unit: '치아당' },
      { name: '어금니 씹는면 (넓은 부위 · 레진 빌드업)', price: '200,000원', unit: '치아당' },
      { name: '앞니 레진', price: '200,000원', unit: '치아당' },
      { name: '치아 사이 충치', price: '150,000원', unit: '면당' },
      { name: '치아 목 부위 패임 (치경부 마모)', price: '70,000원', unit: '치아당' }
    ]
  },
  {
    title: '레진 — 파절 · 심미',
    icon: 'fa-wand-magic-sparkles',
    note: '파절 크기와 심미 개선 범위에 따라 비용이 결정됩니다.',
    rows: [
      { name: '앞니 파절 (협소한 파절)', price: '100,000원', unit: '치아당' },
      { name: '앞니 파절 (중간 파절)', price: '200,000원', unit: '치아당' },
      { name: '앞니 파절 (큰 파절)', price: '250,000원', unit: '치아당' },
      { name: '다이아스테마 (치아 사이 벌어짐)', price: '300,000원', unit: '면당' },
      { name: '블랙트라이앵글 (2면 기준)', price: '400,000원', unit: '부위당' }
    ]
  },
  {
    title: '투명교정',
    icon: 'fa-teeth',
    note: '교정 범위와 치아 이동량에 따라 비용이 결정됩니다. 전체 교정 시 유지장치 비용은 별도이며, 상담 시 예상 기간과 함께 총비용 기준으로 안내드립니다.',
    rows: [
      { name: '투명교정 (부분)', detail: '앞니 등 일부 치아 교정', price: '1,000,000 ~ 1,500,000원' },
      { name: '투명교정 (전체)', detail: '전체 치열 교정', price: '3,500,000 ~ 4,000,000원' },
      { name: '유지장치', detail: '교정 후 치열 유지 장치', price: '200,000원', unit: '악당' }
    ]
  }
]

// 비용 FAQ — 화면과 FAQPage 스키마가 같은 문장을 쓰도록 한 곳에서 관리 (2026-11-10)
export const PRICING_FAQS: { q: string; a: string }[] = [
  { q: '왜 투명교정은 범위로 안내되나요?', a: '교정은 치아 이동량과 교정 범위에 따라 장치 개수와 기간이 달라지기 때문입니다. 진단 전에 확정 금액을 말씀드리는 것이 오히려 부정확한 안내가 됩니다. 정밀 진단 후에는 범위가 아닌 확정 비용과 예상 기간을 함께 안내드립니다.' },
  { q: '건강보험이 적용되는 치료는 무엇인가요?', a: '신경치료, 스케일링(연 1회), 충치치료 일부, 발치, 잇몸치료 등은 건강보험이 적용됩니다. 같은 충치라도 위치와 재료에 따라 급여/비급여가 달라질 수 있어, 본원은 보험 적용 가능 여부를 진료 전에 먼저 확인해 안내드립니다.' },
  { q: '상담을 예약하면 무엇을 안내받나요?', a: '김민 원장이 직접 진단한 뒤, 치료가 필요한 이유와 가능한 대안, 항목별 비용을 함께 설명드립니다. 충분히 이해하시고 결정하실 수 있도록 안내하며, 당일 치료를 강요하지 않습니다.' },
]

// 섹션(그룹)별 아이콘·설명 — 룩 보존을 위해 코드측에서 유지 (DB에는 항목만 저장)
const SECTION_META: Record<string, { icon: string; note?: string }> = Object.fromEntries(
  PRICING_SECTIONS.map((s) => [s.title, { icon: s.icon, note: s.note }])
)

// DB 수가 행(발행분) → 섹션 구조로 그룹핑. 섹션 첫 등장 순서 보존, 빈 그룹 제외.
export function buildPricingSections(rows: DbFee[]): FeeSection[] {
  const order: string[] = []
  const map = new Map<string, FeeSection>()
  for (const r of rows) {
    const title = (r.section || '').trim() || '기타'
    if (!map.has(title)) {
      const meta = SECTION_META[title] || { icon: 'fa-tooth', note: '' }
      map.set(title, { title, icon: meta.icon, note: meta.note, rows: [] })
      order.push(title)
    }
    map.get(title)!.rows.push({ name: r.name, detail: r.detail || undefined, price: r.price, unit: r.unit || undefined })
  }
  return order.map((t) => map.get(t)!).filter((s) => s.rows.length > 0)
}

export function PricingPage(sections?: FeeSection[]) {
  const SECTIONS = sections && sections.length ? sections : PRICING_SECTIONS
  return html`
    <section class="page-hero" data-ghost="PRICING">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>비용 안내</span></nav>
        <span class="eyebrow">비급여 진료비용 고지</span>
        <h1>비용 <span class="grad">안내</span></h1>
        <p class="ph-sub">의료법 제45조에 따라 비급여 진료비용을 고지합니다. 숨은 비용 없이 항목별로 공개하며, 진단 후에는 치료 계획과 함께 확정 비용을 안내드립니다.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container" style="max-width:920px">
        <div class="notice-box reveal" style="margin-bottom:20px">
          <i class="fa-solid fa-circle-info"></i>
          <div>아래 비용은 의료법 제45조에 따른 <b>비급여 진료비용 고지</b>입니다. 치아 상태·치료 범위·재료에 따라 실제 비용이 달라질 수 있으며, 정밀 진단 후에는 확정 비용으로 안내드립니다. 임플란트 등 그 외 비급여 항목은 내원 상담 시 고지해 드립니다.</div>
        </div>

        <div class="card reveal" style="margin-bottom:40px;border-left:4px solid var(--brand)">
          <h2 style="margin-bottom:12px;font-size:1.2rem"><i class="fa-solid fa-scale-balanced" style="color:var(--brand);margin-right:6px"></i> 비용을 보시기 전에 — 본원의 비용 안내 원칙</h2>
          <p style="color:var(--ink-3)">진단 결과와 다른 치료를 권하지 않습니다. 치료가 필요한 이유와 가능한 대안, 각 비용을 함께 설명드리고 환자분이 충분히 이해하신 후 치료를 시작합니다. 코어·유지장치와 같은 부대 비용도 미리 표에 적어 두었습니다.</p>
          <ul style="margin-top:14px;display:grid;gap:8px;list-style:none;padding:0">
            <li style="display:flex;gap:10px;align-items:flex-start;color:var(--ink-3)"><i class="fa-solid fa-circle-check" style="color:var(--brand);margin-top:4px;font-size:0.9rem"></i><span><b>임시치아·체크 내원 포함</b> — 인레이·크라운 비용에는 임시 수복(임시치아)과 치료 후 체크 내원 비용이 모두 포함되어 있어, 중간에 추가 비용이 발생하지 않습니다.</span></li>
            <li style="display:flex;gap:10px;align-items:flex-start;color:var(--ink-3)"><i class="fa-solid fa-circle-check" style="color:var(--brand);margin-top:4px;font-size:0.9rem"></i><span><b>치료계획 서면 안내</b> — 상담 시 치료 계획과 비용을 출력물로 드립니다. 집에서 천천히 비교하고 결정하셔도 됩니다.</span></li>
          </ul>
        </div>

        ${raw(
          SECTIONS.map(
            (sec, si) => `
        <div class="price-section reveal${si ? ` reveal-d${si}` : ''}" style="margin-bottom:44px">
          <h2 class="price-sec-title"><span class="tico" style="margin:0;width:44px;height:44px;font-size:1rem;flex:none"><i class="fa-solid ${sec.icon}"></i></span>${sec.title}</h2>
          ${sec.note ? `<p class="price-sec-note">${sec.note}</p>` : ''}
          <div class="price-table-wrap">
            <table class="price-table">
              <thead><tr><th scope="col">진료 항목</th><th scope="col" class="pt-price">비용</th><th scope="col" class="pt-unit">기준</th></tr></thead>
              <tbody>
                ${sec.rows
                  .map(
                    (r) => `
                <tr>
                  <td><b>${r.name}</b>${r.detail ? `<span class="pt-detail">${r.detail}</span>` : ''}</td>
                  <td class="pt-price">${r.price}</td>
                  <td class="pt-unit">${r.unit || ''}</td>
                </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>`
          ).join('')
        )}

        <div class="card reveal" style="margin-top:8px">
          <h2 style="margin-bottom:14px;font-size:1.25rem"><i class="fa-solid fa-shield-heart" style="color:var(--brand)"></i> 급여 진료</h2>
          <p style="color:var(--ink-3)">국민건강보험이 적용되는 진료(충치치료 일부, 신경치료, 스케일링, 발치 등)는 건강보험 기준에 따라 비용이 산정됩니다. 본원은 국민건강보험공단 구강검진 지정 치과로, 보험 적용 여부를 진료 전에 먼저 확인해 안내드립니다.</p>
        </div>

        <div class="reveal" style="margin-top:44px">
          <h2 class="section-title" style="font-size:1.5rem;margin-bottom:18px"><i class="fa-solid fa-circle-question" style="color:var(--brand);margin-right:8px"></i>비용에 대해 자주 묻는 질문</h2>
          <div class="faq-list">
            ${raw(PRICING_FAQS.map((f) => `
            <details class="faq-item">
              <summary><span style="display:flex;gap:12px;align-items:center"><span class="q-ico">Q</span>${f.q}</span></summary>
              <div class="faq-a">${f.a}</div>
            </details>`).join(''))}
          </div>
        </div>

        <p class="post-disclaimer reveal" style="margin-top:28px">본 고지 금액은 ${new Date().getFullYear()}년 기준이며 사전 안내 후 변경될 수 있습니다.</p>
      </div>
    </section>

    <section class="pad-sm"><div class="cta-band"><div class="cta-inner"><div class="reveal" style="text-align:center">
      <h2 style="color:#fff">내 치아 기준의 정확한 비용은 진단에서 결정됩니다</h2><p style="color:rgba(255,255,255,0.9);max-width:560px;margin:14px auto 28px">김민 원장이 직접 진단하고, 치료가 필요한 이유·대안·비용을 함께 설명드립니다.</p>
      <div class="cta-actions"><a href="/reservation" class="btn btn-white btn-lg">상담 예약하기</a></div>
    </div></div></div></section>
  `
}

// ============================================================
// 시설 둘러보기
// ============================================================
export function FacilityPage() {
  return html`
    <section class="page-hero" data-ghost="FACILITY">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>시설 둘러보기</span></nav>
        <span class="eyebrow">시설 안내</span>
        <h1>시설 및 <span class="grad">장비</span></h1>
        <p class="ph-sub">집중도 높은 컴팩트한 진료 공간과 정기적으로 리뉴얼하는 정밀 디지털 장비로 정밀한 진료를 제공합니다.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        <span class="eyebrow reveal">보유 장비</span>
        <h2 class="section-title reveal" style="margin-bottom:32px">보유 장비</h2>
        <div class="grid-2">
          ${raw(
            CLINIC.equipment
              .map(
                (e, i) => `
            <div class="card reveal reveal-d${(i % 3) + 1}" style="display:flex;gap:20px;align-items:flex-start">
              <span class="tico" style="margin:0;flex:none"><i class="fa-solid fa-gear"></i></span>
              <div><h3 style="font-size:1.2rem;margin-bottom:8px">${e.name}</h3><p style="color:var(--ink-3)">${e.desc}</p></div>
            </div>`
              )
              .join('')
          )}
        </div>

        <div class="reveal" style="margin-top:64px">
          <span class="eyebrow">영상으로 보기</span>
          <h2 class="section-title" style="margin-bottom:32px">영상으로 만나는 진료 환경</h2>
          <div class="grid-3">
            ${raw(
              [
                { src: '/media/video/clip-lobby.mp4', poster: '/static/img/video/clip-lobby-poster.jpg', label: '로비 · 데스크', desc: '밝고 깔끔한 맞이 공간' },
                { src: '/media/video/clip-xray.mp4', poster: '/static/img/video/clip-xray-poster.jpg', label: '정밀 진단', desc: '디지털 영상 판독 환경' },
                { src: '/media/video/clip-light.mp4', poster: '/static/img/video/clip-light-poster.jpg', label: '진료실', desc: '집중도 높은 진료 공간' }
              ]
                .map(
                  (v) => `
              <figure style="margin:0">
                <div style="aspect-ratio:4/3;border-radius:var(--radius);overflow:hidden;box-shadow:var(--sh-md)">
                  <video autoplay muted loop playsinline preload="metadata" poster="${v.poster}" aria-label="${CLINIC.name} ${v.label}" style="width:100%;height:100%;object-fit:cover;display:block"><source src="${v.src}" type="video/mp4" /></video>
                </div>
                <figcaption style="margin-top:12px"><strong style="color:var(--text)">${v.label}</strong><span style="color:var(--ink-3);font-size:0.88rem;display:block;margin-top:2px">${v.desc}</span></figcaption>
              </figure>`
                )
                .join('')
            )}
          </div>
        </div>

        <div class="reveal" style="margin-top:64px">
          <span class="eyebrow">공간 안내</span>
          <h2 class="section-title" style="margin-bottom:32px">진료 공간</h2>
          <div class="grid-3">
            ${raw(
              [
                // 2026-12-01 원장 제공 새 촬영본(2026-11)
                { src: '/static/img/p2612/fac-waiting.webp', label: '대기 공간', desc: '편안하게 기다리실 수 있는 공간' },
                { src: '/static/img/p2612/facility-room.webp', label: '진료실', desc: '집중도 높은 컴팩트한 진료 공간' },
                { src: '/static/img/p2612/fac-consult.webp', label: '상담실', desc: '충분한 설명을 위한 독립 상담 공간' },
                { src: '/static/img/p2612/fac-ct.webp', label: 'X-ray실 · 3D CT', desc: '치아와 턱뼈를 3차원으로 촬영하는 CT실' },
                { src: '/static/img/p2612/fac-printer.webp', label: '3D 프린터', desc: '원내에 갖춘 3D 프린터와 세척·경화 장비' },
                { src: '/static/img/p2612/fac-airflow.webp', label: '에어플로우', desc: '미세 분말로 치아 표면을 관리하는 클리닝 장비' }
              ]
                .map(
                  (s) => `
              <figure style="margin:0">
                <div style="aspect-ratio:4/3;border-radius:var(--radius);overflow:hidden;box-shadow:var(--sh-md)">
                  <img src="${s.src}" srcset="${srcset(s.src)}" sizes="${SIZES.third}" alt="${CLINIC.name} ${s.label}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover" />
                </div>
                <figcaption style="margin-top:12px"><strong style="color:var(--text)">${s.label}</strong><span style="color:var(--ink-3);font-size:0.88rem;display:block;margin-top:2px">${s.desc}</span></figcaption>
              </figure>`
                )
                .join('')
            )}
          </div>
        </div>
      </div>
    </section>
  `
}

// ============================================================
// 통합 FAQ
// ============================================================
export function FaqPage() {
  const sections = [
    { title: '병원 이용 안내', faqs: GENERAL_FAQS, icon: 'fa-hospital' },
    ...TREATMENTS.filter((t) => t.faqs).map((t) => ({ title: `${t.name} FAQ`, faqs: t.faqs!, icon: t.icon, slug: t.slug }))
  ]
  return html`
    <section class="page-hero" data-ghost="FAQ">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>자주 묻는 질문</span></nav>
        <span class="eyebrow">자주 묻는 질문</span>
        <h1>자주 묻는 <span class="grad">질문</span></h1>
        <p class="ph-sub">환자분들이 자주 궁금해하시는 내용을 진료별로 정리했습니다. 더 궁금한 점은 언제든 문의해 주세요.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container" style="max-width:840px">
        ${raw(
          sections
            .map(
              (sec: any) => `
          <div class="reveal" style="margin-bottom:40px">
            <h2 class="section-title" style="font-size:1.5rem;margin-bottom:18px"><i class="fa-solid ${sec.icon}" style="color:var(--brand);margin-right:8px"></i>${sec.title}${sec.slug ? ` <a href="/treatments/${sec.slug}" style="font-size:0.9rem;color:var(--brand);font-weight:600;margin-left:8px">진료보기 →</a>` : ''}</h2>
            <div class="faq-list">
              ${sec.faqs
                .map(
                  (f: any) => `
                <details class="faq-item">
                  <summary><span style="display:flex;gap:12px;align-items:center"><span class="q-ico">Q</span>${f.q}</span></summary>
                  <div class="faq-a">${f.a}</div>
                </details>`
                )
                .join('')}
            </div>
          </div>`
            )
            .join('')
        )}
      </div>
    </section>
  `
}

export function faqPageSchema() {
  const all = [...GENERAL_FAQS, ...TREATMENTS.flatMap((t) => t.faqs || [])]
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.faq-item summary'] },
    mainEntity: all.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  }
}

// ============================================================
// 예약 문의
// ============================================================
export function ReservationPage() {
  return html`
    <section class="page-hero" data-ghost="RESERVE">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>예약 문의</span></nav>
        <span class="eyebrow">예약 문의</span>
        <h1>예약 <span class="grad">문의</span></h1>
        <p class="ph-sub">아래 양식을 작성해 주시면 진료시간 내 문의는 당일, 진료 종료 후 문의는 다음 진료일에 연락드립니다. 빠른 예약은 전화로 문의해 주세요.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container" style="max-width:680px">
        <div class="quick-reserve reveal" aria-label="빠른 예약 채널">
          <a href="${CLINIC.social.naverBooking}" target="_blank" rel="noopener" class="qr-btn qr-naver">
            <span class="n-ico" aria-hidden="true">N</span>
            <span class="qr-txt"><b>네이버 예약</b><small>원하는 시간 바로 선택</small></span>
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
          <a href="${CLINIC.social.kakao}" target="_blank" rel="noopener" class="qr-btn qr-kakao">
            <i class="fa-solid fa-comment" aria-hidden="true"></i>
            <span class="qr-txt"><b>카카오톡 상담</b><small>채팅으로 편하게 문의</small></span>
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
          </a>
        </div>
        <div class="qr-divider reveal"><span>또는 양식으로 문의 남기기</span></div>

        <div class="glass-card reveal" style="padding:36px">
          <form id="reservation-form">
            <div style="display:grid;gap:18px">
              <div>
                <label style="font-weight:700;display:block;margin-bottom:8px">이름 *</label>
                <input name="name" required placeholder="성함을 입력해 주세요" class="form-input" autocomplete="name" enterkeyhint="next" />
              </div>
              <div>
                <label style="font-weight:700;display:block;margin-bottom:8px">연락처 *</label>
                <input name="phone" required type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" class="form-input" enterkeyhint="next" />
              </div>
              <div>
                <label style="font-weight:700;display:block;margin-bottom:8px">희망 진료</label>
                <select name="treatment" class="form-input">
                  <option value="">선택해 주세요</option>
                  ${raw([...CORE_TREATMENTS, ...GENERAL_TREATMENTS].map((t) => `<option value="${t.name}">${t.name}</option>`).join(''))}
                  <option value="기타">기타 / 잘 모르겠어요</option>
                </select>
              </div>
              <div>
                <label style="font-weight:700;display:block;margin-bottom:8px">문의 내용</label>
                <textarea name="message" rows="4" placeholder="궁금하신 점이나 희망 방문 시간을 적어주세요" class="form-input" style="resize:vertical"></textarea>
              </div>
              <label style="display:flex;gap:10px;align-items:flex-start;font-size:0.88rem;color:var(--text-3)">
                <input type="checkbox" required style="margin-top:4px;width:20px;height:20px;flex-shrink:0;accent-color:var(--brand)" />
                <span>개인정보 수집 및 이용에 동의합니다. 수집된 정보는 예약 상담 목적으로만 사용되며, 목적 달성 후 파기됩니다.</span>
              </label>
              <button type="submit" class="btn btn-primary btn-lg" style="width:100%"><i class="fa-solid fa-paper-plane"></i> 예약 문의 보내기</button>
              <div id="form-result" style="display:none;text-align:center;padding:14px;border-radius:12px;font-weight:600"></div>
            </div>
          </form>
        </div>

        <div style="text-align:center;margin-top:24px;color:var(--text-3)">
          빠른 예약은 <a href="tel:${CLINIC.phoneRaw}" style="color:var(--brand-glow);font-weight:700">${CLINIC.phone}</a> 으로 전화 주세요.
        </div>
      </div>
    </section>

    <script>
      document.getElementById('reservation-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button[type=submit]');
        const result = document.getElementById('form-result');
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 전송 중...';
        const data = Object.fromEntries(new FormData(e.target));
        try {
          const res = await fetch('/api/reservation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          const json = await res.json();
          result.style.display = 'block';
          if (json.ok) {
            result.style.background = 'var(--brand-soft)'; result.style.color = 'var(--brand-dark)';
            result.innerHTML = '<i class="fa-solid fa-circle-check"></i> 예약 문의가 접수되었습니다. 진료시간 내 문의는 당일, 진료 종료 후 문의는 다음 진료일에 연락드립니다.';
            e.target.reset();
          } else { throw new Error(); }
        } catch (err) {
          result.style.display = 'block'; result.style.background = '#FEF2F2'; result.style.color = '#B91C1C';
          result.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> 전송 중 오류가 발생했습니다. 전화로 문의해 주세요.';
        }
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> 예약 문의 보내기';
      });
    </script>
  `
}

// ============================================================
// 비포/애프터 (게이팅 골격)
// ============================================================
export function CasesPage(isLoggedIn = false) {
  const demo = [
    { title: '임플란트 식립 사례', cat: '임플란트', age: '50대', gender: '남성', area: '마곡동', slug: 'implant' },
    { title: '심미 보철 사례', cat: '심미치료', age: '30대', gender: '여성', area: '가양동', slug: 'cosmetic' },
    { title: '투명교정 사례', cat: '교정', age: '20대', gender: '여성', area: '발산동', slug: 'ortho' }
  ]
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
        <div class="notice-box reveal" style="margin-bottom:32px">
          <i class="fa-solid fa-lock"></i>
          <div>의료법에 따라 치료 후(After) 사진은 회원가입 후 확인하실 수 있습니다. 치료 결과는 환자 개인의 상태에 따라 차이가 있을 수 있습니다.${raw(isLoggedIn ? '' : ` <a href="tel:${CLINIC.phoneRaw}" style="color:var(--acc);font-weight:700">전화로 상담 문의 →</a>`)}</div>
        </div>

        <div class="ba-grid">
          ${raw(
            demo
              .map(
                (c) => `
            <div class="ba-card reveal">
              <div class="ba-images">
                <div class="ba-img"><span class="ba-tag">Before</span><i class="fa-solid fa-image" style="font-size:1.6rem;color:var(--ink-3);opacity:0.4"></i></div>
                ${
                  isLoggedIn
                    ? `<div class="ba-img"><span class="ba-tag" style="background:var(--brand)">After</span><i class="fa-solid fa-image" style="font-size:1.6rem;color:var(--brand);opacity:0.4"></i></div>`
                    : `<div class="ba-img locked"><div class="lock-ui"><i class="fa-solid fa-lock"></i><span>로그인 후<br />열람 가능</span></div></div>`
                }
              </div>
              <div class="ba-body">
                <h2 class="h4">${c.title}</h2>
                <div class="ba-meta"><span>${c.cat}</span><span>${c.age}</span><span>${c.gender}</span><span><i class="fa-solid fa-location-dot"></i> ${c.area}</span></div>
              </div>
            </div>`
              )
              .join('')
          )}
        </div>

        <p style="text-align:center;color:var(--ink-3);margin-top:32px;font-size:0.9rem">실제 진료 사례 사진은 관리자 페이지를 통해 순차적으로 업로드될 예정입니다.</p>
      </div>
    </section>
  `
}

// ============================================================
// 지역 SEO 페이지
// ============================================================
// 지역×진료 조합별 Q&A (AEO 핵심 — AI 검색엔진이 그대로 인용하는 문답)
// 2026-09-29: 지역마다 다른 질문 세트 (src/data/area-local.ts). HTML 과 FAQPage 스키마가 같은 배열을 쓴다.
export function areaFaqs(areaSlug: string, treatmentSlug: string) {
  const area = AREAS.find((a) => a.slug === areaSlug)
  const t = getTreatment(treatmentSlug)
  const entry = AREA_ENTRIES[`${areaSlug}-${treatmentSlug}`]
  if (!area || !t || !entry) return []
  return entry.faqs
}

// 진료 본문(clinic.ts sections + tx-detail deepDive)에서 소제목으로 한 단락을 찾는다
function areaFocusSection(treatmentSlug: string, heading: string) {
  const t = getTreatment(treatmentSlug)
  const pool = [...(t?.sections || []), ...(TX_DETAIL[treatmentSlug]?.deepDive || [])]
  return pool.find((s) => s.h === heading) || null
}

export function AreaPage(areaSlug: string, treatmentSlug: string) {
  const area = AREAS.find((a) => a.slug === areaSlug)
  const t = getTreatment(treatmentSlug)
  const entry = AREA_ENTRIES[`${areaSlug}-${treatmentSlug}`]
  const local = AREA_REGION_LOCAL[areaSlug]
  if (!area || !t || !entry || !local) return null
  const faqs = entry.faqs
  const focus = areaFocusSection(treatmentSlug, entry.focus)
  const near = local.near.map((slug) => AREAS.find((a) => a.slug === slug)).filter(Boolean) as typeof AREAS
  // 마곡 핵심 6장(홈 카드)이면 대표 사진·H1·형제 카드 (2026-10-14)
  const card = areaSlug === 'magok' ? magokCard(treatmentSlug) : undefined
  const siblings = card ? MAGOK_CARDS.filter((c) => c.treatment !== card.treatment) : []
  // 인근 지역 링크는 지역×진료 페이지가 있는 진료(AREA_TREATMENTS)만 — 마곡 전용 진료(잇몸·사랑니)는 마곡 형제 페이지로 대신
  const hasNear = AREA_TREATMENTS.includes(t.slug)

  const blockContext = `
            <div class="t-section reveal">
              <h2>${entry.h}</h2>
              <p>${entry.p}</p>
            </div>`
  const blockMore = (entry.more || []).map((m) => `
            <div class="t-section reveal">
              <h2>${m.h}</h2>
              <p>${m.p}</p>
            </div>`).join('')
  const blockAccess = `
            <div class="t-section reveal">
              <h2>${local.access.h}</h2>
              <p>${local.access.p}</p>
            </div>`
  const blockFocus = focus ? `
            <div class="t-section reveal">
              <h2>${focus.h}</h2>
              <p>${focus.p}</p>
              <p style="margin-top:12px"><a href="/treatments/${t.slug}" style="color:var(--brand);font-weight:700">${t.name} 진료 안내 전체 보기 <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></p>
            </div>` : ''
  const blockFaq = `
            <div class="t-section reveal">
              <h2>${area.name} ${t.name}, 자주 묻는 질문</h2>
              ${faqs.map((f) => `
              <details class="faq-item" style="margin-bottom:10px">
                <summary style="cursor:pointer;font-weight:700;color:var(--text);padding:14px 0">${f.q}</summary>
                <p style="padding:0 0 14px;color:var(--ink-2);line-height:1.9">${f.a}</p>
              </details>`).join('')}
            </div>`
  // 지역마다 섹션 배치를 달리한다
  const order = [
    [blockContext, blockMore, blockAccess, blockFocus, blockFaq],
    [blockContext, blockMore, blockFaq, blockAccess, blockFocus],
    [blockAccess, blockContext, blockMore, blockFocus, blockFaq]
  ][local.variant]

  return html`
    <section class="page-hero" data-ghost="${t.slug.toUpperCase()}">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><a href="/treatments/${t.slug}">${t.name}</a><span class="sep">/</span><span>${area.name}</span></nav>
        <span class="eyebrow">${area.full}</span>
        <h1>${area.name} <span class="grad">${card ? card.h1Rest : t.name}</span></h1>
        <p class="ph-sub">${entry.lead}</p>
        <p class="ph-sub" style="font-size:0.92rem;margin-top:10px">병원 위치·진료시간·의료진 안내: ${raw(hubA('color:inherit;font-weight:700;text-decoration:underline'))}</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        <div class="t-detail-grid">
          <article>
            ${card ? raw(`<figure class="area-hero-img"><img src="${magokCardImg(card.treatment).body}" width="1200" height="800" alt="${card.alt}" fetchpriority="high" decoding="async" /></figure>`) : ''}
            <div class="t-section reveal" id="quick-answer" style="background:var(--pine-soft);border-left:3px solid var(--pine);border-radius:12px;padding:20px 22px">
              <p style="margin:0"><strong>핵심 답변</strong> — ${entry.answer}</p>
            </div>
            ${raw(order.join(''))}
            <p style="color:var(--ink-3);font-size:0.85rem;line-height:1.7">치료 방법·기간·결과는 구강 상태에 따라 개인차가 있으며, 정밀 진단 후 개별적으로 안내드립니다.</p>
          </article>
          <aside class="t-sidebar">
            <div class="side-card brand">
              <h3 class="h4">${area.name}에서 ${t.name} 상담 예약</h3>
              <p>전화 또는 홈페이지로 예약하실 수 있습니다.</p>
              <a href="/reservation" class="btn btn-white" style="width:100%">예약 문의</a>
              <a href="tel:${CLINIC.phoneRaw}" class="btn" style="width:100%;margin-top:10px;background:rgba(255,255,255,0.12);color:#fff"><i class="fa-solid fa-phone"></i> ${CLINIC.phone}</a>
            </div>
            <div class="side-card">
              <h3 class="h4">함께 보면 좋은 안내</h3>
              <div class="side-links"><a href="/treatments/${t.slug}">${t.name} 진료 안내 <i class="fa-solid fa-arrow-right"></i></a>${raw(entry.links.map((l) => `<a href="${l.href}">${l.label} <i class="fa-solid fa-arrow-right"></i></a>`).join(''))}</div>
            </div>
            ${hasNear ? raw(`<div class="side-card">
              <h3 class="h4">인근 지역 ${t.name}</h3>
              <div class="side-links">${near.map((a) => `<a href="/area/${a.slug}-${t.slug}">${a.name} ${t.name} <i class="fa-solid fa-arrow-right"></i></a>`).join('')}</div>
            </div>`) : ''}
          </aside>
        </div>
      </div>
    </section>
    ${card ? raw(`
    <section class="pad-sm" aria-label="마곡 다른 진료 안내">
      <div class="container">
        <h2 class="area-cards-h">마곡 다른 진료 안내</h2>
        ${magokCardGridHtml(siblings, { compact: true, idPrefix: 'sib' })}
      </div>
    </section>`) : ''}
  `
}

export function areaSchema(areaSlug: string, treatmentSlug: string, siteUrl: string) {
  const area = AREAS.find((a) => a.slug === areaSlug)
  const t = getTreatment(treatmentSlug)
  if (!area || !t) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalClinic',
    '@id': `${siteUrl}/area/${areaSlug}-${treatmentSlug}/#clinic`,
    name: `${CLINIC.name} - ${area.name} ${t.name}`,
    url: `${siteUrl}/area/${areaSlug}-${treatmentSlug}`,
    parentOrganization: { '@id': `${siteUrl}/#organization` },
    areaServed: { '@type': 'AdministrativeArea', name: area.full },
    availableService: { '@type': 'MedicalProcedure', name: t.name, url: `${siteUrl}/treatments/${t.slug}` },
    address: { '@type': 'PostalAddress', streetAddress: CLINIC.addressShort, addressLocality: '강서구', addressRegion: '서울특별시', postalCode: CLINIC.postalCode, addressCountry: 'KR' },
    geo: { '@type': 'GeoCoordinates', latitude: CLINIC.geo.lat, longitude: CLINIC.geo.lng },
    telephone: CLINIC.phone
  }
}

// 마곡 핵심 6장: 대표 사진(og·본문 첫 이미지와 같은 사진)을 담은 MedicalWebPage (2026-10-14)
export function areaWebPageSchema(areaSlug: string, treatmentSlug: string, siteUrl: string) {
  const card = areaSlug === 'magok' ? magokCard(treatmentSlug) : undefined
  const entry = AREA_ENTRIES[`${areaSlug}-${treatmentSlug}`]
  if (!card || !entry) return null
  const url = siteUrl + card.path
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    '@id': `${url}#webpage`,
    url,
    name: card.title,
    headline: card.name,
    description: entry.answer,
    inLanguage: 'ko',
    isPartOf: { '@id': `${siteUrl}/#website` },
    about: { '@type': 'MedicalProcedure', name: getTreatment(treatmentSlug)?.name, url: `${siteUrl}/treatments/${treatmentSlug}` },
    publisher: { '@id': `${siteUrl}/#organization` },
    image: { '@type': 'ImageObject', url: siteUrl + magokCardImg(card.treatment).og, width: 1200, height: 630, caption: card.alt },
    primaryImageOfPage: { '@type': 'ImageObject', url: siteUrl + magokCardImg(card.treatment).og, width: 1200, height: 630 },
    areaServed: { '@type': 'AdministrativeArea', name: '서울 강서구 마곡동' }
  }
}

// 지역 페이지 FAQPage 스키마 (AEO)
export function areaFaqSchema(areaSlug: string, treatmentSlug: string, siteUrl: string) {
  const faqs = areaFaqs(areaSlug, treatmentSlug)
  if (!faqs.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  }
}
