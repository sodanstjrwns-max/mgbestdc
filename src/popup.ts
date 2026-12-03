// ─────────────────────────────────────────────
// 홈 팝업 배너 (2026-12-03) — 데이터는 D1 표 popups, 원장이 관리자 「팝업 배너」(/admin/popups)에서 직접 관리
// (고수치과 2026-12-02 「팝업 관리」를 옮겨 온 것 — 끝 날짜 없음(NULL) 허용, 링크는 https:// 또는 사이트 안 경로만)
// - 게시 기간은 서버가 한국 날짜로 판정: enabled=1 AND start_date <= 오늘 AND (end_date 없음 OR end_date >= 오늘), sort_order·id 순.
// - 홈 요청은 이미 D1 에서 사례 3건을 읽으므로 팝업도 같이(동시에) 읽고, 작업 단위 메모리에 30초 보관한다.
//   관리자에서 저장하면 그 자리의 메모리는 바로 비우고, 다른 작업 단위도 늦어도 30초 안에 바뀐다.
// - D1 을 못 읽으면 src/data/popups.ts 비상용 목록(평소 비어 있음)을 쓴다. 팝업이 없으면 홈에 팝업 마크업 자체가 없다.
// - 이미지: R2 popups/<yyyymmdd>-<16hex>.<webp|jpg|png> → /media/popups/… (브라우저 1년·CDN 하루, 키 재사용 금지).
//   /static/img 는 30일 캐시라 팝업 이미지를 두지 않는다.
// - 손으로 넣기: wrangler r2 object put magok-best-dental-media/popups/<새 이름>.webp --file … --content-type image/webp --remote
//   후 popups 표에 한 줄 INSERT(열: image_key, width, height, alt, link_url, start_date, end_date, enabled, sort_order).
// - 화면: 고정 위치 오버레이(레이아웃 밀림 없음), 페이지 load 뒤에 열고 그때 data-src → src 로 이미지를 받는다(첫 화면을 막지 않음).
//   '오늘 하루 보지 않기' = localStorage(한국 날짜), 저장소가 막혀 있으면 이번 방문만 닫힌다.
//   Lenis(홈 스크롤 연출)가 팝업 위 휠을 가로채지 않게 data-lenis-prevent, 열린 동안 뒤 페이지는 휠·터치로 움직이지 않는다.
// ─────────────────────────────────────────────
import { html, raw } from 'hono/html'
import { activeFallbackPopups } from './data/popups'

export type HomePopup = { src: string; width: number; height: number; alt: string; link: string | null }

/** R2 키 형식 — 관리자 업로드·손 입력 모두 이 형식만 화면에 낸다 (점·슬래시 없는 이름) */
export const POPUP_KEY_RE = /^popups\/[A-Za-z0-9][A-Za-z0-9_-]{0,80}\.(?:webp|jpg|png)$/

/** 누르면 이동할 주소 — https:// 주소 또는 사이트 안 경로(/…, // 로 시작하는 것은 제외)만 */
export function popupLinkOk(v: string): boolean {
  if (!v || v.length > 500) return false
  if (/[\s\\<>"'`\x00-\x1f\x7f]/.test(v)) return false
  return /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?::\d{1,5})?(?:[/?#]|$)/.test(v) || /^\/(?![/\\])/.test(v)
}

/** 한국 날짜 YYYY-MM-DD */
export function kstToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10)
}

export const LIVE_POPUPS_SQL = `SELECT image_key, width, height, alt, link_url FROM popups
  WHERE enabled = 1 AND start_date <= ?1 AND (end_date IS NULL OR end_date >= ?1)
  ORDER BY sort_order ASC, id ASC LIMIT 12`

export function rowToHomePopup(r: any): HomePopup | null {
  const key = String(r?.image_key || '')
  const width = Number(r?.width)
  const height = Number(r?.height)
  const alt = String(r?.alt || '').trim()
  if (!POPUP_KEY_RE.test(key) || !(width > 0 && height > 0) || !alt) return null
  const link = r?.link_url ? String(r.link_url).trim() : ''
  return { src: '/media/' + key, width, height, alt, link: link && popupLinkOk(link) ? link : null }
}

const MEMO_MS = 30_000
let memo: { day: string; at: number; items: HomePopup[] } | null = null

/** 오늘 홈에 띄울 팝업. 실패해도 예외를 던지지 않는다(홈은 항상 뜬다). */
export async function loadHomePopups(db: D1Database | undefined, now: Date = new Date()): Promise<HomePopup[]> {
  const day = kstToday(now)
  if (memo && memo.day === day && Date.now() - memo.at < MEMO_MS) return memo.items
  try {
    if (!db) throw new Error('no DB')
    const { results } = await db.prepare(LIVE_POPUPS_SQL).bind(day).all()
    const items = (results || []).map(rowToHomePopup).filter(Boolean) as HomePopup[]
    memo = { day, at: Date.now(), items }
    return items
  } catch {
    return activeFallbackPopups(day).map((p) => ({ src: p.src, width: p.width, height: p.height, alt: p.alt, link: p.link && popupLinkOk(p.link) ? p.link : null }))
  }
}

/** 관리자 저장 뒤: 이 작업 단위의 메모리를 비운다 */
export function invalidateHomePopups() {
  memo = null
}

const CSS = `
.mp-overlay{position:fixed;inset:0;z-index:9990;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(14,27,46,.6);opacity:0;transition:opacity .25s var(--ease);touch-action:pinch-zoom;overscroll-behavior:contain}
.mp-overlay[hidden]{display:none}
.mp-overlay.is-open{opacity:1}
.mp-dialog{--mp-w:min(460px,calc(100vw - 32px));position:relative;width:var(--mp-w);max-height:100%;display:flex;flex-direction:column;background:var(--paper);border-radius:var(--radius);box-shadow:var(--sh-lg);overflow:hidden;font-family:var(--sans);outline:none;transform:translateY(8px);transition:transform .3s var(--ease)}
.mp-overlay.is-open .mp-dialog{transform:none}
.mp-head{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 18px;border-bottom:1px solid var(--line)}
.mp-title{flex:1;min-width:0;margin:0;font-family:var(--sans);font-size:15px;font-weight:700;line-height:1.4;letter-spacing:-.01em;color:var(--ink)}
.mp-count{font-size:13px;color:var(--ink-3);font-variant-numeric:tabular-nums}
.mp-x{width:44px;height:44px;border:0;border-radius:10px;background:none;color:var(--ink);font-size:26px;line-height:1;cursor:pointer;display:grid;place-items:center}
.mp-x:hover{background:var(--bg-1);color:var(--pine)}
.mp-track{display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;background:var(--bg-1);touch-action:pan-x pinch-zoom;overscroll-behavior-x:contain;
height:min(calc(100vh - 200px),calc(var(--mp-w) * var(--mp-ratio,1)));height:min(calc(100dvh - 200px),calc(var(--mp-w) * var(--mp-ratio,1)))}
.mp-track::-webkit-scrollbar{display:none}
.mp-slide{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always;margin:0;display:flex}
.mp-slide a{display:flex;align-items:center;justify-content:center;width:100%;height:100%}
.mp-slide img{display:block;width:100%;height:100%;max-width:none;object-fit:contain}
.mp-dots{display:flex;justify-content:center;align-items:center;gap:2px;padding:6px 0 2px}
.mp-nav{width:40px;height:40px;margin:0 8px;border:1px solid var(--line-2);border-radius:50%;background:var(--paper);color:var(--ink);font-size:20px;line-height:1;cursor:pointer;display:grid;place-items:center}
.mp-nav:hover{border-color:var(--pine);color:var(--pine)}
.mp-nav[disabled]{opacity:.3;cursor:default}
.mp-dot{width:28px;height:32px;border:0;background:none;cursor:pointer;display:grid;place-items:center;padding:0}
.mp-dot::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--line-2)}
.mp-dot[aria-current="true"]::before{width:20px;border-radius:4px;background:var(--pine)}
.mp-foot{display:flex;border-top:1px solid var(--line);margin-top:4px}
.mp-foot button{flex:1;min-height:50px;border:0;background:none;font:inherit;font-family:var(--sans);font-size:14.5px;color:var(--ink-2);cursor:pointer}
.mp-foot button+button{border-left:1px solid var(--line);color:var(--pine);font-weight:700}
.mp-foot button:hover{background:var(--bg-1)}
.mp-overlay :focus-visible{outline:2px solid var(--pine);outline-offset:-2px}
.mp-overlay .mp-dialog:focus,.mp-overlay .mp-dialog:focus-visible{outline:none}
@media (prefers-reduced-motion:reduce){.mp-overlay,.mp-dialog{transition:none}.mp-dialog{transform:none}}
`

const JS = `(function(){
var o=document.getElementById('mb-popup');if(!o)return;
var K='mb-popup-hide',today=new Date(Date.now()+324e5).toISOString().slice(0,10);
try{if(localStorage.getItem(K)===today)return}catch(e){}
var d=o.querySelector('.mp-dialog'),t=o.querySelector('.mp-track'),s=[].slice.call(o.querySelectorAll('.mp-slide')),dots=[].slice.call(o.querySelectorAll('.mp-dot')),
pv=o.querySelector('.mp-prev'),nx=o.querySelector('.mp-next'),cnt=o.querySelector('.mp-count'),last=null,i=0,opened=false;
function rm(){return matchMedia('(prefers-reduced-motion: reduce)').matches}
function cur(){return Math.round(t.scrollLeft/Math.max(1,t.clientWidth))}
function sync(){i=Math.min(s.length-1,Math.max(0,cur()));dots.forEach(function(b,k){b.setAttribute('aria-current',k===i?'true':'false')});
s.forEach(function(x,k){x.setAttribute('aria-hidden',k===i?'false':'true');x.querySelectorAll('a').forEach(function(a){a.tabIndex=k===i?0:-1})});
if(pv){pv.disabled=i===0;nx.disabled=i===s.length-1}if(cnt)cnt.textContent=(i+1)+' / '+s.length}
function go(k){k=Math.max(0,Math.min(s.length-1,k));t.scrollTo({left:k*t.clientWidth,behavior:rm()?'auto':'smooth'})}
function close(hide){if(hide){try{localStorage.setItem(K,today)}catch(e){}}
o.classList.remove('is-open');o.hidden=true;document.removeEventListener('keydown',key,true);if(last&&last.focus)try{last.focus({preventScroll:true})}catch(e){}}
function key(e){if(e.key==='Escape'){e.preventDefault();close(false);return}
if(e.key==='ArrowRight'&&s.length>1){e.preventDefault();go(i+1)}
if(e.key==='ArrowLeft'&&s.length>1){e.preventDefault();go(i-1)}
if(e.key==='Tab'){var f=[].slice.call(d.querySelectorAll('button:not([disabled]),a[href]')).filter(function(x){return x.offsetParent!==null&&x.tabIndex>=0});if(!f.length)return;
var a=f[0],z=f[f.length-1];if(e.shiftKey&&(document.activeElement===a||document.activeElement===d||!d.contains(document.activeElement))){e.preventDefault();z.focus()}else if(!e.shiftKey&&(document.activeElement===z||!d.contains(document.activeElement))){e.preventDefault();a.focus()}}}
function open(){if(opened)return;opened=true;try{if(localStorage.getItem(K)===today)return}catch(e){}
o.querySelectorAll('img[data-src]').forEach(function(m){m.src=m.getAttribute('data-src');m.removeAttribute('data-src')});
last=document.activeElement;o.hidden=false;requestAnimationFrame(function(){o.classList.add('is-open')});sync();d.focus({preventScroll:true});document.addEventListener('keydown',key,true)}
var tm;t.addEventListener('scroll',function(){clearTimeout(tm);tm=setTimeout(sync,60)},{passive:true});
if(pv){pv.addEventListener('click',function(){go(i-1)});nx.addEventListener('click',function(){go(i+1)})}
dots.forEach(function(b,k){b.addEventListener('click',function(){go(k)})});
o.querySelector('.mp-x').addEventListener('click',function(){close(false)});
o.querySelector('.mp-close').addEventListener('click',function(){close(false)});
o.querySelector('.mp-today').addEventListener('click',function(){close(true)});
o.addEventListener('click',function(e){if(e.target===o)close(false)});
o.addEventListener('wheel',function(e){if(!(t.contains(e.target)&&Math.abs(e.deltaX)>Math.abs(e.deltaY)))e.preventDefault()},{passive:false});
window.addEventListener('resize',function(){if(!o.hidden)go(i)});
function later(){setTimeout(open,700)}
if(document.readyState==='complete')later();else{window.addEventListener('load',later,{once:true});setTimeout(open,6000)}
})();`

// 링크가 있으면 그 주소로(바깥 주소만 새 창), 없으면 이미지를 새 창에서 크게 보기
function slideLink(p: HomePopup) {
  if (!p.link) return html`<a href="${p.src}" target="_blank" rel="noopener" title="크게 보기(새 창)">`
  const external = /^https:\/\//i.test(p.link) && !/^https:\/\/(?:www\.)?mgbestdc\.kr(?:[/?#:]|$)/i.test(p.link)
  return external
    ? html`<a href="${p.link}" target="_blank" rel="noopener" title="자세히 보기(새 창)">`
    : html`<a href="${p.link}" title="자세히 보기">`
}

/** 이미지 비율(세로/가로) 중 가장 긴 것에 팝업 높이를 맞춘다 — 다른 비율은 잘리지 않고 여백으로 */
export function popupRatio(items: HomePopup[]): number {
  const r = Math.max(...items.map((p) => p.height / p.width))
  return Math.min(1.8, Math.max(0.5, Number.isFinite(r) ? r : 1))
}

export function homePopup(items: HomePopup[]) {
  if (!items.length) return ''
  const many = items.length > 1
  const ratio = popupRatio(items).toFixed(4)
  return html`<style>${raw(CSS)}</style>
<div class="mp-overlay" id="mb-popup" hidden data-lenis-prevent>
  <div class="mp-dialog" role="dialog" aria-modal="true" aria-labelledby="mp-title" tabindex="-1" style="--mp-ratio:${ratio}">
    <div class="mp-head">
      <h2 class="mp-title" id="mp-title">마곡베스트치과 안내</h2>
      ${many ? html`<span class="mp-count" aria-live="polite">1 / ${items.length}</span>` : ''}
      <button type="button" class="mp-x" aria-label="팝업 닫기">×</button>
    </div>
    <div class="mp-track" role="group" aria-label="안내 이미지 ${items.length}장${many ? ', 옆으로 넘겨 보기' : ''}">
      ${items.map((p, k) => html`<figure class="mp-slide" aria-roledescription="slide" aria-label="${k + 1} / ${items.length}">${slideLink(p)}<img data-src="${p.src}" alt="${p.alt}" width="${p.width}" height="${p.height}" decoding="async"></a></figure>`)}
    </div>
    ${many ? html`<div class="mp-dots"><button type="button" class="mp-nav mp-prev" aria-label="이전 안내">‹</button>${items.map((_, k) => html`<button type="button" class="mp-dot" aria-label="${k + 1}번째 안내 보기" aria-current="${k === 0 ? 'true' : 'false'}"></button>`)}<button type="button" class="mp-nav mp-next" aria-label="다음 안내">›</button></div>` : ''}
    <div class="mp-foot">
      <button type="button" class="mp-today">오늘 하루 보지 않기</button>
      <button type="button" class="mp-close">닫기</button>
    </div>
  </div>
</div>
<script>${raw(JS)}</script>`
}
