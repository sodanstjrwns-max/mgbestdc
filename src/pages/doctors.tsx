import { html, raw } from 'hono/html'
import { CLINIC, DOCTORS, TREATMENTS, getTreatment, GOOD_HANDS, DIRECTOR_STORY, PATIENT_VOICES } from '../data/clinic'
import { srcset, SIZES } from '../components/img'

export function DoctorsListPage() {
  return html`
    <section class="page-hero" data-ghost="DOCTORS">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><span>의료진</span></nav>
        <span class="eyebrow">의료진 소개</span>
        <h1>의료진 <span class="grad">소개</span></h1>
        <p class="ph-sub">진단부터 치료, 사후 관리까지 한 분의 원장이 책임지는 1인 책임 진료. 마곡베스트치과의원을 이끄는 의료진을 소개합니다.</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        ${raw(
          DOCTORS.map(
            (d) => `
          <div class="doc-card reveal">
            <div class="dc-photo"><img src="/static/img/p2612/dr-kim-stool.webp" srcset="${srcset('/static/img/p2612/dr-kim-stool.webp', 1045)}" sizes="${SIZES.card}" alt="${d.name} ${d.title}" loading="lazy" decoding="async" /></div>
            <div>
              <h2>${d.name} <span style="font-size:1rem;color:var(--ink-3)">${d.title}</span></h2>
              <div class="dc-title">${d.credential}</div>
              <p style="color:var(--ink-2);margin-bottom:18px">${d.intro}</p>
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px">
                ${d.specialties
                  .map((s) => {
                    const t = getTreatment(s)
                    return t ? `<a href="/treatments/${t.slug}" style="font-size:0.82rem;padding:6px 14px;background:var(--brand-soft);color:var(--brand-dark);border-radius:999px;font-weight:600"><i class="fa-solid ${t.icon}"></i> ${t.name}</a>` : ''
                  })
                  .join('')}
              </div>
              <a href="/doctors/${d.slug}" class="btn btn-primary">프로필 자세히 보기 <i class="fa-solid fa-arrow-right"></i></a>
            </div>
          </div>`
          ).join('')
        )}
      </div>
    </section>
  `
}

export function DoctorDetailPage(slug: string) {
  const d = DOCTORS.find((x) => x.slug === slug)
  if (!d) return null
  const specialties = d.specialties.map((s) => getTreatment(s)).filter(Boolean)
  return html`
    <section class="page-hero" data-ghost="PROFILE">
      <div class="container">
        <nav class="breadcrumb"><a href="/">홈</a><span class="sep">/</span><a href="/doctors">의료진</a><span class="sep">/</span><span>${d.name} ${d.title}</span></nav>
        <span class="eyebrow">${d.title}</span>
        <h1><span class="grad">${d.name}</span></h1>
        <p class="ph-sub">${d.credential}</p>
      </div>
    </section>

    <section class="pad">
      <div class="container">
        <div class="doctor-feature">
          <div class="doctor-photo reveal reveal-wipe">
            <img src="/static/img/p2612/dr-kim-standing.webp" srcset="${srcset('/static/img/p2612/dr-kim-standing.webp', 1045)}" sizes="${SIZES.half}" alt="${d.name} ${d.title}" width="1045" height="1306" loading="lazy" decoding="async" />
            <div class="ph-label"><span class="pn">${d.name} ${d.title}</span><br /><span class="pc">${d.credential}</span></div>
          </div>
          <div class="reveal reveal-d1">
            <h2 class="section-title" style="font-size:1.8rem">진료 철학</h2>
            <p class="section-lead">${d.philosophy}</p>
            <p style="margin-top:16px;color:var(--ink-2)">${d.intro}</p>
            <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:24px">
              ${raw(specialties.map((t: any) => `<a href="/treatments/${t.slug}" class="btn btn-ghost"><i class="fa-solid ${t.icon}"></i> ${t.name}</a>`).join(''))}
            </div>
          </div>
        </div>

        <div class="reveal" style="margin-top:64px">
          <h2 class="section-title" style="font-size:1.8rem;margin-bottom:24px">학력 및 경력</h2>
          <div class="cred-list" style="grid-template-columns:1fr 1fr;gap:14px 40px;display:grid">
            ${raw(d.career.map((c) => `<div class="cred-item"><i class="fa-solid fa-circle-check" style="font-size:0.9rem;margin-top:3px"></i><span>${c}</span></div>`).join(''))}
          </div>
        </div>
      </div>
    </section>

    ${slug === 'kim-min' ? html`
    <!-- '손이 좋다'의 의미 — 원장님 육성 -->
    <section class="pad tone">
      <div class="container narrow">
        <div class="reveal">
          <span class="eyebrow">${GOOD_HANDS.label}</span>
          <h2 class="story-quote">${raw(GOOD_HANDS.title.replace('빠른 치료', '<span class="grad">빠른 치료</span>'))}</h2>
          <p class="story-body">${GOOD_HANDS.body}</p>
          <div class="voice-chips">
            ${raw(PATIENT_VOICES.map((v) => `<span class="voice-chip">${v}</span>`).join(''))}
          </div>
          <p class="story-attr">— ${GOOD_HANDS.attribution}</p>
          <div class="dr-strip dr-strip-2">
            <video autoplay muted loop playsinline preload="metadata" poster="/static/img/video/clip-loupe-poster.jpg" aria-label="확대경을 착용하고 진료하는 김민 대표원장"><source src="/media/video/clip-loupe.mp4" type="video/mp4" /></video>
            <video autoplay muted loop playsinline preload="metadata" poster="/static/img/video/clip-care-poster.jpg" aria-label="진료 중인 김민 대표원장"><source src="/media/video/clip-care.mp4" type="video/mp4" /></video>
          </div>
        </div>
      </div>
    </section>

    <!-- 원장님 육성 스토리 3편 -->
    <section class="pad">
      <div class="container narrow">
        <div class="story-flow">
          <article class="story-item reveal">
            <div class="si-head"><span class="si-label">${DIRECTOR_STORY.hometown.label}</span><h3>${DIRECTOR_STORY.hometown.title}</h3></div>
            <div class="si-body"><p>${DIRECTOR_STORY.hometown.body}</p><p class="si-close">${DIRECTOR_STORY.hometown.closing}</p></div>
          </article>
          <article class="story-item reveal">
            <div class="si-head"><span class="si-label">${DIRECTOR_STORY.responsibility.label}</span><h3>${DIRECTOR_STORY.responsibility.title}</h3></div>
            <div class="si-body"><p>${DIRECTOR_STORY.responsibility.body}</p><p class="si-close">${DIRECTOR_STORY.responsibility.closing}</p></div>
          </article>
          <article class="story-item reveal">
            <div class="si-head"><span class="si-label">${DIRECTOR_STORY.meaning.label}</span><h3>${DIRECTOR_STORY.meaning.title}</h3></div>
            <div class="si-body"><p>${DIRECTOR_STORY.meaning.body}</p></div>
          </article>
        </div>
      </div>
    </section>
    ` : ''}

    <section class="pad-sm"><div class="cta-band">
      <div class="cta-inner"><div class="reveal" style="text-align:center">
        <h2 style="color:#fff">${d.name} 대표원장과 상담하기</h2>
        <p style="color:rgba(255,255,255,0.9);max-width:560px;margin:14px auto 28px">정확한 진단과 충분한 설명으로 환자분께 맞는 치료를 안내드립니다.</p>
        <div class="cta-actions"><a href="/reservation" class="btn btn-white btn-lg">예약 문의</a><a href="tel:${CLINIC.phoneRaw}" class="btn btn-glass btn-lg" style="border-color:rgba(255,255,255,0.4)"><i class="fa-solid fa-phone"></i> ${CLINIC.phone}</a></div>
      </div></div>
    </div></section>
  `
}

// Physician 스키마 — 화면에 있는 정보만. compact=목록(/doctors): 이름·직함·자격·진료 분야·목록 사진까지
// (학력 = 졸업 학교 데이터가 레포에 없어 alumniOf 는 넣지 않는다. '연수'는 졸업이 아님)
export function personSchema(slug: string, siteUrl: string, opts: { compact?: boolean } = {}) {
  const d = DOCTORS.find((x) => x.slug === slug)
  if (!d) return null
  // 경력의 "…학회 정회원" → memberOf (2026-11-10)
  const societies = d.career.filter((c) => /학회\s*정회원$/.test(c)).map((c) => c.replace(/\s*정회원$/, ''))
  return {
    '@context': 'https://schema.org',
    '@type': 'Physician',
    '@id': `${siteUrl}/doctors/${d.slug}/#physician`,
    name: d.name,
    jobTitle: d.title,
    description: d.credential,
    image: `${siteUrl}/static/img/p2612/${opts.compact ? 'dr-kim-stool.webp' : 'dr-kim-standing.webp'}`,
    url: `${siteUrl}/doctors/${d.slug}`,
    medicalSpecialty: 'Dentistry',
    worksFor: { '@id': `${siteUrl}/#organization` },
    knowsAbout: d.specialties.map((s) => getTreatment(s)?.name).filter(Boolean),
    ...(opts.compact
      ? {}
      : {
          workLocation: {
            '@type': 'Place',
            name: CLINIC.name,
            address: { '@type': 'PostalAddress', streetAddress: CLINIC.addressShort, addressLocality: '강서구', addressRegion: '서울특별시', addressCountry: 'KR' }
          },
          ...(societies.length ? { memberOf: societies.map((name) => ({ '@type': 'Organization', name })) } : {}),
          hasCredential: d.career.map((c) => ({ '@type': 'EducationalOccupationalCredential', name: c }))
        })
  }
}
