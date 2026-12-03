// ============================================================
// 마곡베스트치과의원 — 관리자 CMS
// 탭: 예약문의 / 공지사항 / 건강칼럼 / 비포애프터 / 팝업 배너 / 비급여 수가 / 통계
// 에디터: Toast UI Editor (WYSIWYG·한국어) + R2 이미지 업로드
// ============================================================
import { html, raw } from 'hono/html'
import { esc, type DbPost, type DbCase } from './cms'
import type { DbFee } from './info'
import { kstToday, POPUP_KEY_RE } from '../popup'

const fmtDT = (d: string) => (d || '').slice(0, 16).replace('T', ' ')

// ------------------------------------------------------------
// 관리자 전용 셸 (사이트 레이아웃과 분리 — 가볍고 빠르게)
// ------------------------------------------------------------
export function AdminShell(title: string, adminKey: string, active: string, body: any) {
  const tabs = [
    { id: 'reservations', name: '예약 문의', icon: 'fa-calendar-check', href: '/admin' },
    { id: 'notice', name: '공지사항', icon: 'fa-bullhorn', href: '/admin/posts?type=notice' },
    { id: 'column', name: '건강칼럼', icon: 'fa-pen-nib', href: '/admin/posts?type=column' },
    { id: 'cases', name: '비포애프터', icon: 'fa-images', href: '/admin/cases' },
    { id: 'popups', name: '팝업 배너', icon: 'fa-window-restore', href: '/admin/popups' },
    { id: 'fees', name: '비급여 수가', icon: 'fa-won-sign', href: '/admin/fees' },
    { id: 'stats', name: '통계', icon: 'fa-chart-line', href: '/admin/stats' }
  ]
  return html`<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex, nofollow" />
<title>${title} | 마곡베스트치과 관리자</title>
<link rel="icon" type="image/png" href="/static/img/favicon.png" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/css/all.min.css" />
<link rel="stylesheet" href="https://uicdn.toast.com/editor/latest/toastui-editor.min.css" />
<style>
:root{--brand:#0C5B9D;--brand-2:#00B4E5;--ink:#0F1B2D;--ink-2:#3D4A5F;--ink-3:#74829C;--line:#E3E9F2;--bg:#F5F8FC;--r:14px}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Pretendard Variable',Pretendard,-apple-system,sans-serif;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.6}
a{color:inherit;text-decoration:none}
.adm-top{position:sticky;top:0;z-index:50;background:#fff;border-bottom:1px solid var(--line);padding:0 24px;display:flex;align-items:center;gap:24px;height:60px}
.adm-logo{font-weight:800;font-size:1.02rem;color:var(--brand);display:flex;align-items:center;gap:8px;white-space:nowrap}
.adm-tabs{display:flex;gap:4px;overflow-x:auto;flex:1}
.adm-tab{padding:8px 16px;border-radius:10px;font-weight:600;color:var(--ink-3);white-space:nowrap;display:flex;align-items:center;gap:8px;font-size:0.92rem}
.adm-tab:hover{background:var(--bg);color:var(--ink)}
.adm-tab.on{background:var(--brand);color:#fff}
.adm-site{font-size:0.85rem;color:var(--ink-3);white-space:nowrap}
.adm-wrap{max-width:1180px;margin:0 auto;padding:32px 24px 80px}
.adm-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;margin-bottom:24px}
.adm-head h1{font-size:1.5rem;font-weight:800}
.adm-head .sub{color:var(--ink-3);font-size:0.88rem;margin-top:2px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:10px;font-weight:700;font-size:0.9rem;cursor:pointer;border:1px solid var(--line);background:#fff;color:var(--ink-2);transition:all .18s}
.btn:hover{border-color:var(--brand);color:var(--brand)}
.btn-primary{background:var(--brand);border-color:var(--brand);color:#fff}
.btn-primary:hover{background:#1149A8;color:#fff}
.btn-danger{color:#DC2626}
.btn-danger:hover{border-color:#DC2626;background:#FEF2F2;color:#DC2626}
.btn-sm{padding:6px 12px;font-size:0.82rem;border-radius:8px}
.card{background:#fff;border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
table{width:100%;border-collapse:collapse;font-size:0.9rem}
th{background:var(--bg);text-align:left;padding:12px 16px;font-weight:700;color:var(--ink-2);white-space:nowrap}
td{padding:12px 16px;border-top:1px solid var(--line);vertical-align:middle}
tr:hover td{background:#FAFCFF}
.badge{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:99px;font-size:0.76rem;font-weight:700}
.b-pub{background:#EAF6EE;color:#16A34A}.b-draft{background:#F1F3F7;color:#74829C}.b-pin{background:#EAF1FD;color:#0C5B9D}
.form-row{margin-bottom:18px}
.form-row label{display:block;font-weight:700;font-size:0.88rem;margin-bottom:7px;color:var(--ink-2)}
.inp{width:100%;padding:11px 14px;border:1px solid var(--line);border-radius:10px;font:inherit;font-size:0.93rem;background:#fff;transition:border .18s}
.inp:focus{outline:none;border-color:var(--brand);box-shadow:0 0 0 3px rgba(22,86,200,.1)}
textarea.inp{resize:vertical;min-height:80px}
.grid-2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.grid-3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.hint{font-size:0.8rem;color:var(--ink-3);margin-top:5px}
.toast{position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(80px);background:var(--ink);color:#fff;padding:13px 26px;border-radius:12px;font-weight:600;font-size:0.9rem;opacity:0;transition:all .3s;z-index:99;box-shadow:0 8px 30px rgba(0,0,0,.25)}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.toast.err{background:#DC2626}
.up-box{border:2px dashed var(--line);border-radius:12px;padding:20px;text-align:center;cursor:pointer;transition:all .2s;background:#FAFCFF;position:relative;min-height:150px;display:grid;place-items:center}
.up-box:hover{border-color:var(--brand)}
.up-box img{max-width:100%;max-height:180px;border-radius:8px;object-fit:contain}
.up-box .ph{color:var(--ink-3);font-size:0.85rem}
.up-box .ph i{font-size:1.6rem;display:block;margin-bottom:8px;opacity:.5}
.empty{padding:60px 20px;text-align:center;color:var(--ink-3)}
.empty i{font-size:2rem;display:block;margin-bottom:12px;opacity:.35}
.stat-row{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px}
.stat{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:18px 20px}
.stat .n{font-size:1.6rem;font-weight:800;color:var(--brand)}
.stat .l{font-size:0.82rem;color:var(--ink-3);font-weight:600}
.toastui-editor-defaultUI{border-radius:12px;border-color:var(--line)!important}
.toastui-editor-toolbar{border-radius:12px 12px 0 0}
@media(max-width:820px){.grid-2,.grid-3,.stat-row{grid-template-columns:1fr}.adm-wrap{padding:20px 14px 60px}.adm-site{display:none}}
</style>
</head>
<body>
<header class="adm-top">
  <a class="adm-logo" href="/admin?key=${encodeURIComponent(adminKey)}"><i class="fa-solid fa-tooth"></i> 마곡베스트 관리자</a>
  <nav class="adm-tabs">
    ${raw(
      tabs
        .map((t) => {
          const sep = t.href.includes('?') ? '&' : '?'
          return `<a class="adm-tab${active === t.id ? ' on' : ''}" href="${t.href}${sep}key=${encodeURIComponent(adminKey)}"><i class="fa-solid ${t.icon}"></i> ${t.name}</a>`
        })
        .join('')
    )}
  </nav>
  <a class="adm-site" href="/" target="_blank">사이트 보기 <i class="fa-solid fa-arrow-up-right-from-square"></i></a>
</header>
<main class="adm-wrap">${body}</main>
<div class="toast" id="toast"></div>
<script>
const ADMIN_KEY = ${raw(JSON.stringify(adminKey))};
function toast(msg, isErr){ const t=document.getElementById('toast'); t.textContent=msg; t.className='toast show'+(isErr?' err':''); setTimeout(()=>t.classList.remove('show'), 2600); }
async function api(path, opts){ const url = path + (path.includes('?')?'&':'?') + 'key=' + encodeURIComponent(ADMIN_KEY); const res = await fetch(url, opts); return res.json(); }
</script>
</body>
</html>`
}

// ------------------------------------------------------------
// 게시글 목록 (공지/칼럼 공용)
// ------------------------------------------------------------
export function AdminPostList(type: string, rows: DbPost[], adminKey: string) {
  const isNotice = type === 'notice'
  const label = isNotice ? '공지사항' : '건강칼럼'
  const k = encodeURIComponent(adminKey)
  return html`
    <div class="adm-head">
      <div>
        <h1>${label} 관리</h1>
        <div class="sub">총 ${rows.length}건 · 발행된 글만 사이트에 노출됩니다.</div>
      </div>
      <a class="btn btn-primary" href="/admin/posts/new?type=${type}&key=${k}"><i class="fa-solid fa-plus"></i> 새 ${label} 쓰기</a>
    </div>
    <div class="card" style="overflow-x:auto">
      <table style="min-width:760px">
        <thead><tr><th style="width:56px">#</th><th>제목</th>${raw(isNotice ? '<th style="width:80px">고정</th>' : '<th style="width:110px">분류</th>')}<th style="width:90px">상태</th><th style="width:70px">조회</th><th style="width:140px">등록일</th><th style="width:170px">작업</th></tr></thead>
        <tbody>
          ${rows.length === 0 ? html`<tr><td colspan="7"><div class="empty"><i class="fa-regular fa-folder-open"></i>아직 작성된 ${label}이(가) 없습니다.<br/>오른쪽 위 버튼으로 첫 글을 작성해 보세요.</div></td></tr>` : ''}
          ${raw(
            rows
              .map(
                (p) => `
            <tr>
              <td style="color:var(--ink-3)">${p.id}</td>
              <td><a href="/admin/posts/${p.id}/edit?key=${k}" style="font-weight:700;color:var(--brand)">${esc(p.title)}</a></td>
              ${isNotice ? `<td>${p.pinned ? '<span class="badge b-pin"><i class="fa-solid fa-thumbtack"></i> 고정</span>' : '-'}</td>` : `<td>${esc(p.category || '-')}</td>`}
              <td>${p.status === 'published' ? '<span class="badge b-pub">발행됨</span>' : '<span class="badge b-draft">임시저장</span>'}</td>
              <td style="color:var(--ink-3)">${p.views}</td>
              <td style="color:var(--ink-3);white-space:nowrap">${fmtDT(p.created_at)}</td>
              <td style="white-space:nowrap">
                <a class="btn btn-sm" href="/admin/posts/${p.id}/edit?key=${k}"><i class="fa-solid fa-pen"></i> 수정</a>
                <button class="btn btn-sm btn-danger" onclick="delPost(${p.id})"><i class="fa-solid fa-trash"></i></button>
              </td>
            </tr>`
              )
              .join('')
          )}
        </tbody>
      </table>
    </div>
    <script>
      async function delPost(id){
        if(!confirm('정말 삭제하시겠습니까? 복구할 수 없습니다.')) return;
        const j = await api('/api/admin/posts/'+id, { method:'DELETE' });
        if(j.ok){ toast('삭제되었습니다'); setTimeout(()=>location.reload(), 600); } else toast('삭제 실패: '+(j.error||''), true);
      }
    </script>
  `
}

// ------------------------------------------------------------
// 게시글 에디터 (Toast UI) — 신규/수정 공용
// ------------------------------------------------------------
export function AdminPostEditor(type: string, post: DbPost | null, adminKey: string) {
  const isNotice = type === 'notice'
  const label = isNotice ? '공지사항' : '건강칼럼'
  const k = encodeURIComponent(adminKey)
  // 카테고리 = 진료 토픽 기준 (BLOG_CATEGORIES와 동일 — 진료↔칼럼 토픽 허브 자동 연결)
  const CATS = ['임플란트', '충치·신경치료', '심미치료', '교정', '턱관절', '잇몸치료', '보철치료', '발치·사랑니', '예방·검진', '병원소식']
  return html`
    <div class="adm-head">
      <div>
        <h1>${post ? `${label} 수정` : `새 ${label} 쓰기`}</h1>
        <div class="sub">이미지는 에디터에 드래그하거나 붙여넣기(Ctrl+V)로 바로 업로드됩니다.</div>
      </div>
      <a class="btn" href="/admin/posts?type=${type}&key=${k}"><i class="fa-solid fa-list"></i> 목록</a>
    </div>

    <div class="card" style="padding:26px">
      <div class="form-row">
        <label>제목 <span style="color:#DC2626">*</span></label>
        <input class="inp" id="f-title" placeholder="${isNotice ? '예: 8월 여름휴가 진료 일정 안내' : '예: 임플란트 후 첫 일주일, 이것만 지키세요'}" value="${post ? esc(post.title) : ''}" style="font-size:1.05rem;font-weight:700" />
      </div>

      <div class="grid-2">
        <div class="form-row">
          <label>URL 주소(슬러그)</label>
          <input class="inp" id="f-slug" placeholder="비워두면 자동 생성" value="${post ? esc(post.slug) : ''}" />
          <div class="hint">영문·숫자·하이픈만. 예: summer-schedule-2026</div>
        </div>
        ${
          isNotice
            ? html`<div class="form-row">
                <label>상단 고정</label>
                <label style="display:flex;align-items:center;gap:10px;padding:11px 14px;border:1px solid var(--line);border-radius:10px;cursor:pointer;font-weight:600;font-size:0.9rem;color:var(--ink-2)">
                  <input type="checkbox" id="f-pinned" ${post?.pinned ? 'checked' : ''} style="width:17px;height:17px;accent-color:var(--brand)" /> 목록 맨 위에 고정합니다
                </label>
              </div>`
            : html`<div class="form-row">
                <label>분류</label>
                <select class="inp" id="f-category">
                  ${raw(CATS.map((c) => `<option value="${c}" ${post?.category === c ? 'selected' : ''}>${c}</option>`).join(''))}
                </select>
              </div>`
        }
      </div>

      <div class="form-row">
        <label>요약 (검색·목록 노출용)</label>
        <textarea class="inp" id="f-excerpt" rows="2" placeholder="검색 결과와 목록에 표시될 1~2문장 요약 (150자 내외)">${post ? esc(post.excerpt) : ''}</textarea>
      </div>

      <div class="form-row">
        <label>본문 <span style="color:#DC2626">*</span></label>
        <div id="editor"></div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:26px;padding-top:22px;border-top:1px solid var(--line)">
        <div style="display:flex;gap:10px">
          <button class="btn" onclick="save('draft')"><i class="fa-regular fa-floppy-disk"></i> 임시저장</button>
          ${post && post.status === 'published' ? html`<a class="btn" href="${isNotice ? '/notice/' : '/blog/'}${esc(post.slug)}" target="_blank"><i class="fa-solid fa-eye"></i> 사이트에서 보기</a>` : ''}
        </div>
        <button class="btn btn-primary" style="padding:12px 32px" onclick="save('published')"><i class="fa-solid fa-paper-plane"></i> ${post?.status === 'published' ? '수정 발행' : '발행하기'}</button>
      </div>
    </div>

    <script src="https://uicdn.toast.com/editor/latest/toastui-editor-all.min.js"></script>
    <script src="https://uicdn.toast.com/editor/latest/i18n/ko-kr.min.js"></script>
    <script>
      const POST_ID = ${post ? post.id : 'null'};
      const POST_TYPE = ${raw(JSON.stringify(type))};
      const editor = new toastui.Editor({
        el: document.querySelector('#editor'),
        height: '560px',
        initialEditType: 'wysiwyg',
        previewStyle: 'vertical',
        language: 'ko-KR',
        placeholder: '본문을 입력하세요. 사진은 드래그하거나 붙여넣으면 자동 업로드됩니다.',
        initialValue: '',
        usageStatistics: false,
        toolbarItems: [
          ['heading','bold','italic','strike'],
          ['hr','quote'],
          ['ul','ol','indent','outdent'],
          ['table','image','link'],
          ['code','codeblock'],
          ['scrollSync']
        ],
        hooks: {
          async addImageBlobHook(blob, callback) {
            try {
              if (blob.size > 8 * 1024 * 1024) { toast('이미지는 8MB 이하만 업로드할 수 있습니다', true); return; }
              const fd = new FormData();
              fd.append('file', blob);
              const res = await fetch('/api/admin/upload?key=' + encodeURIComponent(ADMIN_KEY), { method: 'POST', body: fd });
              const j = await res.json();
              if (j.ok) { callback(j.url, blob.name || '이미지'); toast('이미지가 업로드되었습니다'); uploadListThumb(blob, j.key); }
              else toast('업로드 실패: ' + (j.error || ''), true);
            } catch(e) { toast('업로드 중 오류가 발생했습니다', true); }
          }
        }
      });
      ${post ? raw(`editor.setHTML(${JSON.stringify(post.content_html).replace(/</g, '\\u003c')});`) : ''}

      // 칼럼 목록 카드용 축소본(폭 720 webp) — 원본과 같은 키로 thumb/ 아래에 저장. 실패해도 글 저장에는 영향 없음
      async function uploadListThumb(blob, key) {
        try {
          if (!key || ['image/jpeg', 'image/png', 'image/webp'].indexOf(blob.type) < 0) return;
          const bmp = await createImageBitmap(blob);
          const w = Math.min(720, bmp.width), h = Math.round(bmp.height * w / bmp.width);
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
          const tb = await new Promise((r) => cv.toBlob(r, 'image/webp', 0.8));
          if (!tb || tb.type !== 'image/webp') return;
          const fd = new FormData(); fd.append('file', tb, 'thumb.webp');
          await fetch('/api/admin/upload?key=' + encodeURIComponent(ADMIN_KEY) + '&thumbOf=' + encodeURIComponent(key), { method: 'POST', body: fd });
        } catch (e) {}
      }

      // 본문 이미지에 width/height 자동 주입 — 레이아웃 이동(CLS) 방지
      async function injectImgSizes(htmlStr) {
        const tmp = document.createElement('div'); tmp.innerHTML = htmlStr;
        const imgs = Array.from(tmp.querySelectorAll('img'));
        await Promise.all(imgs.map(img => new Promise((resolve) => {
          if (img.getAttribute('width') && img.getAttribute('height')) return resolve();
          const probe = new Image();
          const done = () => { if (probe.naturalWidth) { img.setAttribute('width', probe.naturalWidth); img.setAttribute('height', probe.naturalHeight); } resolve(); };
          probe.onload = done; probe.onerror = () => resolve();
          probe.src = img.getAttribute('src');
          setTimeout(resolve, 4000);
        })));
        return tmp.innerHTML;
      }

      let saving = false;
      async function save(status) {
        if (saving) return;
        const title = document.getElementById('f-title').value.trim();
        if (!title) { toast('제목을 입력해 주세요', true); document.getElementById('f-title').focus(); return; }
        const contentHtml = await injectImgSizes(editor.getHTML());
        if (status === 'published' && (!contentHtml || contentHtml === '<p><br></p>')) { toast('본문을 입력해 주세요', true); return; }
        saving = true;
        const payload = {
          id: POST_ID,
          type: POST_TYPE,
          title,
          slug: document.getElementById('f-slug').value.trim(),
          excerpt: document.getElementById('f-excerpt').value.trim(),
          content_html: contentHtml,
          category: document.getElementById('f-category') ? document.getElementById('f-category').value : '',
          pinned: document.getElementById('f-pinned') && document.getElementById('f-pinned').checked ? 1 : 0,
          status
        };
        try {
          const j = await api('/api/admin/posts', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
          if (j.ok) {
            toast(status === 'published' ? '발행되었습니다 🎉' : '임시저장되었습니다');
            if (!POST_ID) setTimeout(()=> location.href = '/admin/posts/' + j.id + '/edit?key=' + encodeURIComponent(ADMIN_KEY), 800);
          } else toast('저장 실패: ' + (j.error || ''), true);
        } catch(e) { toast('저장 중 오류가 발생했습니다', true); }
        saving = false;
      }

      // Ctrl+S 저장
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(POST_ID ? (${raw(JSON.stringify(post?.status || 'draft'))} === 'published' ? 'published' : 'draft') : 'draft'); }
      });
    </script>
  `
}

// ------------------------------------------------------------
// 비포애프터 목록 + 등록 폼
// ------------------------------------------------------------
export function AdminCases(rows: DbCase[], adminKey: string) {
  const k = encodeURIComponent(adminKey)
  // 카테고리 = 진료 토픽 기준 (진료↔사례 토픽 허브 자동 연결)
  const CATS = ['임플란트', '충치·신경치료', '심미치료', '교정', '턱관절', '잇몸치료', '보철치료', '발치·사랑니', '예방·검진']
  return html`
    <div class="adm-head">
      <div>
        <h1>비포·애프터 관리</h1>
        <div class="sub">총 ${rows.length}건 · 의료광고법에 따라 After 사진은 사이트에서 블러 처리되며 "회원가입 시 확인 가능" 안내가 표시됩니다.</div>
      </div>
      <button class="btn btn-primary" onclick="openForm()"><i class="fa-solid fa-plus"></i> 새 사례 등록</button>
    </div>

    <!-- 등록/수정 폼 -->
    <div class="card" id="case-form" style="padding:26px;margin-bottom:24px;display:none">
      <h2 style="font-size:1.1rem;font-weight:800;margin-bottom:18px" id="cf-title">새 사례 등록</h2>
      <input type="hidden" id="c-id" />
      <div class="grid-2">
        <div class="form-row">
          <label>사례 제목 <span style="color:#DC2626">*</span></label>
          <input class="inp" id="c-title" placeholder="예: 상악 어금니 임플란트 식립 사례" />
        </div>
        <div class="form-row">
          <label>진료 분류</label>
          <select class="inp" id="c-category">${raw(CATS.map((c) => `<option value="${c}">${c}</option>`).join(''))}</select>
        </div>
      </div>
      <div class="grid-3">
        <div class="form-row"><label>연령대</label><input class="inp" id="c-age" placeholder="예: 50대" /></div>
        <div class="form-row"><label>성별</label><select class="inp" id="c-gender"><option value="">선택 안 함</option><option>남성</option><option>여성</option></select></div>
        <div class="form-row"><label>지역</label><input class="inp" id="c-area" placeholder="예: 마곡동" /></div>
      </div>
      <div class="form-row">
        <label>치료 설명</label>
        <textarea class="inp" id="c-desc" rows="3" placeholder="치료 과정 요약. '치료 결과는 개인차가 있을 수 있습니다' 문구는 페이지에 자동 표시됩니다."></textarea>
      </div>
      <div class="grid-2">
        <div class="form-row">
          <label>Before 사진</label>
          <div class="up-box" onclick="document.getElementById('c-before-file').click()" id="c-before-box"><span class="ph"><i class="fa-solid fa-cloud-arrow-up"></i>클릭해서 업로드</span></div>
          <input type="file" id="c-before-file" accept="image/*" style="display:none" onchange="upCase(this,'before')" />
          <input type="hidden" id="c-before" />
        </div>
        <div class="form-row">
          <label>After 사진 <span style="font-weight:400;color:var(--ink-3)">(사이트에는 블러 처리 노출)</span></label>
          <div class="up-box" onclick="document.getElementById('c-after-file').click()" id="c-after-box"><span class="ph"><i class="fa-solid fa-cloud-arrow-up"></i>클릭해서 업로드</span></div>
          <input type="file" id="c-after-file" accept="image/*" style="display:none" onchange="upCase(this,'after')" />
          <input type="hidden" id="c-after" />
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px">
        <button class="btn" onclick="closeForm()">취소</button>
        <button class="btn" onclick="saveCase('draft')"><i class="fa-regular fa-floppy-disk"></i> 임시저장</button>
        <button class="btn btn-primary" onclick="saveCase('published')"><i class="fa-solid fa-paper-plane"></i> 발행하기</button>
      </div>
    </div>

    <div class="card" style="overflow-x:auto">
      <table style="min-width:820px">
        <thead><tr><th style="width:56px">#</th><th style="width:120px">사진</th><th>제목</th><th style="width:110px">분류</th><th style="width:130px">환자정보</th><th style="width:90px">상태</th><th style="width:170px">작업</th></tr></thead>
        <tbody>
          ${rows.length === 0 ? html`<tr><td colspan="7"><div class="empty"><i class="fa-regular fa-images"></i>등록된 사례가 없습니다.<br/>위 버튼으로 첫 사례를 등록해 보세요.</div></td></tr>` : ''}
          ${raw(
            rows
              .map(
                (c) => `
            <tr>
              <td style="color:var(--ink-3)">${c.id}</td>
              <td>${c.before_img ? `<img src="/media/${esc(c.before_img)}" style="width:84px;height:56px;object-fit:cover;border-radius:8px;border:1px solid var(--line)" />` : '<span style="color:var(--ink-3);font-size:0.8rem">사진 없음</span>'}</td>
              <td style="font-weight:700">${esc(c.title)}</td>
              <td>${esc(c.category)}</td>
              <td style="color:var(--ink-3);font-size:0.84rem">${[c.age_group, c.gender, c.area].filter(Boolean).map(esc).join(' · ') || '-'}</td>
              <td>${c.status === 'published' ? '<span class="badge b-pub">발행됨</span>' : '<span class="badge b-draft">임시저장</span>'}</td>
              <td style="white-space:nowrap">
                <button class="btn btn-sm" onclick='editCase(${JSON.stringify(JSON.stringify(c)).replace(/'/g, '&#39;').replace(/</g, '\\u003c')})'><i class="fa-solid fa-pen"></i> 수정</button>
                <button class="btn btn-sm btn-danger" onclick="delCase(${c.id})"><i class="fa-solid fa-trash"></i></button>
              </td>
            </tr>`
              )
              .join('')
          )}
        </tbody>
      </table>
    </div>

    <script>
      function openForm(){ document.getElementById('case-form').style.display='block'; window.scrollTo({top:0,behavior:'smooth'}); }
      function closeForm(){ document.getElementById('case-form').style.display='none'; resetForm(); }
      function resetForm(){
        ['c-id','c-title','c-age','c-area','c-desc','c-before','c-after'].forEach(id=>document.getElementById(id).value='');
        document.getElementById('c-gender').value=''; document.getElementById('c-category').selectedIndex=0;
        document.getElementById('c-before-box').innerHTML='<span class="ph"><i class="fa-solid fa-cloud-arrow-up"></i>클릭해서 업로드</span>';
        document.getElementById('c-after-box').innerHTML='<span class="ph"><i class="fa-solid fa-cloud-arrow-up"></i>클릭해서 업로드</span>';
        document.getElementById('cf-title').textContent='새 사례 등록';
      }
      async function upCase(input, which){
        const f = input.files[0]; if(!f) return;
        if (f.size > 8*1024*1024) { toast('이미지는 8MB 이하만 가능합니다', true); return; }
        const box = document.getElementById('c-'+which+'-box');
        box.innerHTML = '<span class="ph"><i class="fa-solid fa-spinner fa-spin"></i>업로드 중...</span>';
        const fd = new FormData(); fd.append('file', f);
        const res = await fetch('/api/admin/upload?key='+encodeURIComponent(ADMIN_KEY), { method:'POST', body: fd });
        const j = await res.json();
        if(j.ok){ document.getElementById('c-'+which).value = j.key; box.innerHTML = '<img src="'+j.url+'" />'; toast('업로드 완료'); }
        else { box.innerHTML='<span class="ph"><i class="fa-solid fa-cloud-arrow-up"></i>클릭해서 업로드</span>'; toast('업로드 실패: '+(j.error||''), true); }
      }
      function editCase(json){
        const c = JSON.parse(json);
        openForm();
        document.getElementById('cf-title').textContent='사례 수정 (#'+c.id+')';
        document.getElementById('c-id').value=c.id;
        document.getElementById('c-title').value=c.title;
        document.getElementById('c-category').value=c.category;
        document.getElementById('c-age').value=c.age_group||'';
        document.getElementById('c-gender').value=c.gender||'';
        document.getElementById('c-area').value=c.area||'';
        document.getElementById('c-desc').value=c.description||'';
        document.getElementById('c-before').value=c.before_img||'';
        document.getElementById('c-after').value=c.after_img||'';
        if(c.before_img) document.getElementById('c-before-box').innerHTML='<img src="/media/'+c.before_img+'" />';
        if(c.after_img) document.getElementById('c-after-box').innerHTML='<img src="/media/'+c.after_img+'" />';
      }
      async function saveCase(status){
        const title = document.getElementById('c-title').value.trim();
        if(!title){ toast('사례 제목을 입력해 주세요', true); return; }
        const payload = {
          id: document.getElementById('c-id').value ? Number(document.getElementById('c-id').value) : null,
          title,
          category: document.getElementById('c-category').value,
          age_group: document.getElementById('c-age').value.trim(),
          gender: document.getElementById('c-gender').value,
          area: document.getElementById('c-area').value.trim(),
          description: document.getElementById('c-desc').value.trim(),
          before_img: document.getElementById('c-before').value,
          after_img: document.getElementById('c-after').value,
          status
        };
        const j = await api('/api/admin/cases', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
        if(j.ok){ toast(status==='published'?'발행되었습니다 🎉':'임시저장되었습니다'); setTimeout(()=>location.reload(), 700); }
        else toast('저장 실패: '+(j.error||''), true);
      }
      async function delCase(id){
        if(!confirm('정말 삭제하시겠습니까?')) return;
        const j = await api('/api/admin/cases/'+id, { method:'DELETE' });
        if(j.ok){ toast('삭제되었습니다'); setTimeout(()=>location.reload(), 600); } else toast('삭제 실패', true);
      }
    </script>
  `
}

// ------------------------------------------------------------
// 예약 문의 탭 (기존 기능 이식)
// ------------------------------------------------------------
export function AdminReservations(rows: any[], dbError: string, counts: { posts: number; columns: number; cases: number }) {
  const STATUS_LABEL: Record<string, string> = { new: '신규', contacted: '연락완료', done: '예약확정', canceled: '취소' }
  const STATUS_COLOR: Record<string, string> = { new: '#0C5B9D', contacted: '#00B4E5', done: '#16A34A', canceled: '#9CA3AF' }
  const newCnt = rows.filter((r) => r.status === 'new').length
  return html`
    <div class="stat-row">
      <div class="stat"><div class="n">${newCnt}</div><div class="l">신규 예약 문의</div></div>
      <div class="stat"><div class="n">${counts.posts}</div><div class="l">발행된 공지사항</div></div>
      <div class="stat"><div class="n">${counts.columns}</div><div class="l">발행된 칼럼</div></div>
      <div class="stat"><div class="n">${counts.cases}</div><div class="l">발행된 진료사례</div></div>
    </div>

    <div class="adm-head">
      <div><h1>예약 문의 관리</h1><div class="sub">총 ${rows.length}건 (최근 200건)</div></div>
    </div>
    ${dbError ? html`<div class="card" style="padding:18px;margin-bottom:18px;color:#DC2626"><i class="fa-solid fa-triangle-exclamation"></i> ${dbError}</div>` : ''}
    <div class="card" style="overflow-x:auto">
      <table style="min-width:760px">
        <thead><tr><th>#</th><th>접수일시</th><th>이름</th><th>연락처</th><th>희망 진료</th><th>문의 내용</th><th>상태</th></tr></thead>
        <tbody>
          ${rows.length === 0 && !dbError ? html`<tr><td colspan="7"><div class="empty"><i class="fa-regular fa-calendar"></i>아직 접수된 예약 문의가 없습니다.</div></td></tr>` : ''}
          ${raw(
            rows
              .map(
                (r: any) => `
            <tr>
              <td style="color:var(--ink-3)">${r.id}</td>
              <td style="white-space:nowrap">${esc(r.created_at)}</td>
              <td style="font-weight:700">${esc(r.name)}</td>
              <td><a href="tel:${esc(r.phone)}" style="color:var(--brand);font-weight:600">${esc(r.phone)}</a></td>
              <td>${esc(r.treatment || '-')}</td>
              <td style="max-width:280px">${esc(r.message || '-')}</td>
              <td>
                <select onchange="updateStatus(${r.id}, this.value)" style="padding:6px 10px;border-radius:8px;border:1px solid var(--line);font-weight:600;font-family:inherit;color:${STATUS_COLOR[r.status] || '#333'}">
                  ${['new', 'contacted', 'done', 'canceled'].map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${STATUS_LABEL[s]}</option>`).join('')}
                </select>
              </td>
            </tr>`
              )
              .join('')
          )}
        </tbody>
      </table>
    </div>
    <script>
      async function updateStatus(id, status) {
        const j = await api('/api/admin/reservation/' + id + '/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
        if (j.ok) toast('상태가 변경되었습니다'); else toast('상태 변경 실패: ' + (j.error || ''), true);
      }
    </script>
  `
}

// ------------------------------------------------------------
// 비급여 수가표 편집 — 항목별 공개/비공개 토글 + 가격 직접 수정
// ------------------------------------------------------------
export function AdminFees(rows: DbFee[], adminKey: string) {
  const sections = Array.from(new Set(rows.map((r) => r.section).filter(Boolean)))
  const pubCnt = rows.filter((r) => r.is_published).length
  return html`
    <div class="adm-head">
      <div>
        <h1>비급여 수가표 관리</h1>
        <div class="sub">총 ${rows.length}개 항목 · 공개 ${pubCnt}개 · <b>공개</b>로 표시된 항목만 <a href="/pricing" target="_blank" style="color:var(--brand)">비용 안내</a> 페이지에 노출됩니다. 항목이 모두 비공개이면 해당 그룹은 표시되지 않습니다.</div>
      </div>
      <div style="display:flex;gap:10px">
        <button class="btn" onclick="addRow()"><i class="fa-solid fa-plus"></i> 항목 추가</button>
        <button class="btn btn-primary" onclick="saveFees()"><i class="fa-solid fa-floppy-disk"></i> 전체 저장</button>
      </div>
    </div>

    <div class="card" style="padding:14px 18px;margin-bottom:18px;color:var(--ink-2);font-size:0.86rem;background:#FAFCFF">
      <i class="fa-solid fa-circle-info" style="color:var(--brand)"></i>
      <b>그룹(섹션)</b>은 같은 이름끼리 자동으로 묶여 표시됩니다. 그룹명을 정확히 같게 입력하세요 (예: <code>인레이 · 크라운</code>, <code>레진 — 충치 치료</code>, <code>레진 — 파절 · 심미</code>, <code>투명교정</code>). 가격은 <code>300,000원</code>, <code>1,000,000 ~ 1,500,000원</code>처럼 자유롭게 입력할 수 있습니다.
    </div>

    <div class="card" style="overflow-x:auto">
      <table style="min-width:940px" id="fee-table">
        <thead><tr>
          <th style="width:150px">그룹</th>
          <th style="width:170px">항목명</th>
          <th>부가 설명</th>
          <th style="width:150px">비용</th>
          <th style="width:80px">기준</th>
          <th style="width:96px">공개</th>
          <th style="width:56px"></th>
        </tr></thead>
        <tbody id="fee-body">
          ${rows.length === 0 ? html`<tr id="fee-empty"><td colspan="7"><div class="empty"><i class="fa-solid fa-won-sign"></i>등록된 수가 항목이 없습니다.<br/>오른쪽 위 "항목 추가"로 추가하세요.</div></td></tr>` : ''}
          ${raw(
            rows
              .map(
                (r) => `
            <tr class="fee-row">
              <td><input class="inp f-section" list="fee-sections" value="${esc(r.section)}" placeholder="그룹명" /></td>
              <td><input class="inp f-name" value="${esc(r.name)}" placeholder="항목명" /></td>
              <td><input class="inp f-detail" value="${esc(r.detail || '')}" placeholder="(선택) 설명" /></td>
              <td><input class="inp f-price" value="${esc(r.price)}" placeholder="예: 300,000원" /></td>
              <td><input class="inp f-unit" value="${esc(r.unit || '')}" placeholder="치아당" /></td>
              <td>
                <label class="fee-toggle">
                  <input type="checkbox" class="f-pub" ${r.is_published ? 'checked' : ''} onchange="syncToggle(this)" />
                  <span class="fee-toggle-txt">${r.is_published ? '공개' : '비공개'}</span>
                </label>
              </td>
              <td style="text-align:center"><button class="btn btn-sm btn-danger" onclick="delRow(this)" title="삭제"><i class="fa-solid fa-trash"></i></button></td>
            </tr>`
              )
              .join('')
          )}
        </tbody>
      </table>
    </div>
    <datalist id="fee-sections">${raw(sections.map((s) => `<option value="${esc(s)}"></option>`).join(''))}</datalist>

    <style>
      #fee-table .inp{padding:8px 10px;font-size:0.86rem}
      .fee-toggle{display:inline-flex;align-items:center;gap:7px;cursor:pointer;font-weight:700;font-size:0.82rem;color:var(--ink-2)}
      .fee-toggle input{width:16px;height:16px;accent-color:var(--brand);cursor:pointer}
      .fee-toggle input:not(:checked)+.fee-toggle-txt{color:var(--ink-3)}
    </style>

    <script>
      const SECTION_HINT = ${raw(JSON.stringify(sections))};
      function syncToggle(cb){ cb.parentElement.querySelector('.fee-toggle-txt').textContent = cb.checked ? '공개' : '비공개'; }
      function delRow(btn){ btn.closest('tr').remove(); }
      function addRow(){
        const empty = document.getElementById('fee-empty'); if (empty) empty.remove();
        const body = document.getElementById('fee-body');
        const lastSection = body.querySelector('.fee-row:last-child .f-section');
        const sec = lastSection ? lastSection.value : (SECTION_HINT[0] || '');
        const tr = document.createElement('tr');
        tr.className = 'fee-row';
        tr.innerHTML =
          '<td><input class="inp f-section" list="fee-sections" placeholder="그룹명"></td>' +
          '<td><input class="inp f-name" placeholder="항목명"></td>' +
          '<td><input class="inp f-detail" placeholder="(선택) 설명"></td>' +
          '<td><input class="inp f-price" placeholder="예: 300,000원"></td>' +
          '<td><input class="inp f-unit" placeholder="치아당"></td>' +
          '<td><label class="fee-toggle"><input type="checkbox" class="f-pub" checked onchange="syncToggle(this)"><span class="fee-toggle-txt">공개</span></label></td>' +
          '<td style="text-align:center"><button class="btn btn-sm btn-danger" onclick="delRow(this)"><i class="fa-solid fa-trash"></i></button></td>';
        body.appendChild(tr);
        tr.querySelector('.f-section').value = sec;
        tr.querySelector('.f-name').focus();
      }
      let savingFees = false;
      async function saveFees(){
        if (savingFees) return;
        const items = [];
        let bad = false;
        document.querySelectorAll('#fee-body .fee-row').forEach((tr) => {
          const section = tr.querySelector('.f-section').value.trim();
          const name = tr.querySelector('.f-name').value.trim();
          const price = tr.querySelector('.f-price').value.trim();
          const detail = tr.querySelector('.f-detail').value.trim();
          const unit = tr.querySelector('.f-unit').value.trim();
          const is_published = tr.querySelector('.f-pub').checked ? 1 : 0;
          if (!name && !price && !section) return; // 완전 빈 줄 무시
          if (!section || !name || !price) { bad = true; }
          items.push({ section, name, detail, price, unit, is_published });
        });
        if (bad) { toast('그룹·항목명·비용은 필수입니다', true); return; }
        if (items.length === 0) { toast('최소 1개 항목이 필요합니다', true); return; }
        savingFees = true;
        try {
          const j = await api('/api/admin/fees', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ items }) });
          if (j.ok) { toast('저장되었습니다 (' + j.count + '개 항목)'); setTimeout(()=>location.reload(), 700); }
          else toast('저장 실패: ' + (j.error || ''), true);
        } catch(e){ toast('저장 중 오류가 발생했습니다', true); }
        savingFees = false;
      }
    </script>
  `
}

// ------------------------------------------------------------
// 홈 팝업 배너 (2026-12-03) — 원장이 휴대폰에서도 직접 쓰는 화면. 큰 버튼·쉬운 말·짧은 안내.
// API: src/popup-admin.ts / 홈 표시: src/popup.ts / 표: migrations/0005_popups.sql
// ------------------------------------------------------------
export type DbPopup = {
  id: number
  image_key: string
  width: number
  height: number
  alt: string
  link_url: string | null
  start_date: string
  end_date: string | null
  enabled: number
  sort_order: number
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
function shortDate(d: string | null | undefined) {
  const t = new Date(String(d || '') + 'T00:00:00Z')
  if (!Number.isFinite(t.getTime())) return String(d || '')
  return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일(${WEEK[t.getUTCDay()]})`
}
export function popupState(p: Pick<DbPopup, 'enabled' | 'start_date' | 'end_date'>, today: string) {
  if (!p.enabled) return { cls: 'off', label: '숨김 — 홈에 안 보임' }
  if (today < p.start_date) return { cls: 'soon', label: `예정 — ${shortDate(p.start_date)}부터 보임` }
  if (p.end_date && today > p.end_date) return { cls: 'done', label: '기간 끝남 — 홈에 안 보임' }
  return { cls: 'live', label: '지금 홈에 보이는 중' }
}
const popupSrc = (p: DbPopup) => (POPUP_KEY_RE.test(String(p.image_key || '')) ? '/media/' + p.image_key : '')

const POPUP_ADMIN_CSS = `
.pa-now{display:inline-block;margin-top:8px;padding:6px 12px;border-radius:8px;background:#EAF1FD;color:var(--brand);font-weight:700;font-size:0.9rem}
.pa-card{padding:24px;margin-bottom:24px}
.pa-card h2{font-size:1.15rem;font-weight:800;margin-bottom:6px}
.pa-form .form-row{margin-bottom:20px}
.pa-form .form-row>label,.pa-form legend{display:block;font-size:1rem;font-weight:800;color:var(--ink);margin-bottom:4px}
.pa-help{font-size:0.86rem;line-height:1.6;color:var(--ink-3);margin:0 0 8px}
.pa-form .inp{font-size:16px;min-height:48px}
.pa-form textarea.inp{min-height:130px;line-height:1.6}
.pa-dates{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.pa-dates label{display:block;font-size:0.88rem;font-weight:700;color:var(--ink-2);margin-bottom:4px}
.pa-quick{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.pa-quick button{min-height:40px;padding:0 14px;border:1px solid var(--line);border-radius:999px;background:#fff;font:inherit;font-size:0.88rem;cursor:pointer;color:var(--ink-2)}
.pa-quick button:hover{border-color:var(--brand);color:var(--brand)}
.pa-file{display:block;width:100%;min-height:58px;padding:14px;border:2px dashed #9DB9DD;border-radius:12px;background:#FAFCFF;font:inherit;font-size:16px}
.pa-preview{display:flex;gap:12px;align-items:flex-start;margin-top:10px}
.pa-preview img{width:120px;height:auto;max-height:200px;object-fit:contain;border:1px solid var(--line);border-radius:8px;background:#fff}
.pa-preview p{font-size:0.88rem;color:var(--ink-2);margin:0}
.pa-check{display:flex;align-items:center;gap:10px;font-size:1rem;font-weight:700;min-height:48px;cursor:pointer}
.pa-check input{width:24px;height:24px;accent-color:var(--brand)}
.pa-radio{display:flex;flex-wrap:wrap;gap:18px}
.pa-radio label{display:flex;align-items:center;gap:8px;font-size:1rem;min-height:44px;cursor:pointer}
.pa-radio input{width:22px;height:22px;accent-color:var(--brand)}
.pa-big{width:100%;justify-content:center;min-height:54px;font-size:1.05rem!important}
.pa-status{min-height:1.5em;margin-top:10px;font-weight:700;color:var(--brand)}
.pa-status[data-error="true"]{color:#DC2626}
.pa-list{list-style:none;margin:0;padding:0;display:grid;gap:16px}
.pa-item{border:1px solid var(--line);border-radius:12px;padding:16px;display:grid;grid-template-columns:132px minmax(0,1fr);gap:16px;background:#fff}
.pa-item.is-off{background:#F7F9FB}
.pa-item.is-off .pa-thumb img{opacity:.55}
.pa-thumb a{display:block}
.pa-thumb img{width:132px;height:auto;max-height:220px;object-fit:contain;border:1px solid var(--line);border-radius:8px;background:var(--bg)}
.pa-meta{min-width:0}
.pa-badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:0.82rem;font-weight:800}
.pa-badge.live{background:#EAF6EE;color:#15803D}
.pa-badge.soon{background:#EAF1FD;color:var(--brand)}
.pa-badge.done,.pa-badge.off{background:#F1F3F7;color:#5B677A}
.pa-period{font-size:1rem;font-weight:800;color:var(--ink);margin:8px 0 4px}
.pa-alt{font-size:0.86rem;color:var(--ink-3);line-height:1.55;margin:0 0 6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pa-link{font-size:0.86rem;color:var(--ink-2);margin:0 0 6px;overflow-wrap:anywhere}
.pa-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.pa-actions .btn{min-height:44px}
.pa-actions .btn[disabled]{opacity:.4;cursor:default}
.pa-edit{grid-column:1/-1;border-top:1px solid var(--line);padding-top:4px}
.pa-edit>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:800;color:var(--brand)}
.pa-edit[open]>summary{margin-bottom:12px}
@media(max-width:640px){
  .pa-card{padding:18px 14px}
  .pa-dates{grid-template-columns:1fr}
  .pa-item{grid-template-columns:92px minmax(0,1fr);gap:12px;padding:14px}
  .pa-thumb img{width:92px}
  .pa-actions .btn{flex:1 1 calc(50% - 8px);justify-content:center}
  .adm-head .btn-primary{width:100%;justify-content:center;min-height:50px}
}
`

// 등록·수정 폼의 공통 칸
function popupFieldsHtml(prefix: string, p: DbPopup | null, today: string) {
  return html`
    <div class="form-row">
      <label for="${prefix}-alt">이미지 속 글자 <span style="color:#DC2626">*</span></label>
      <p class="pa-help">이미지에 적힌 내용을 그대로 옮겨 적어 주세요. 검색(네이버·구글·AI 답변)과 화면을 소리로 읽어 주는 음성 안내에 쓰입니다. 날짜·요일·시간은 꼭 넣어 주세요.</p>
      <textarea id="${prefix}-alt" class="inp" name="alt" required maxlength="3000" placeholder="예: 12월 진료안내 — 12월 25일(금) 성탄절은 휴진합니다. 매주 수요일은 오후만 진료합니다.">${p?.alt || ''}</textarea>
    </div>
    <div class="form-row">
      <label for="${prefix}-link">누르면 이동할 주소 (선택)</label>
      <p class="pa-help">비워 두면 누를 때 이미지를 크게 보여 줍니다. 사이트 안 페이지는 <b>/reservation</b>(예약 문의)·<b>/facility</b>(시설·장비)처럼, 바깥 주소는 https:// 부터 붙여 넣어 주세요.</p>
      <input id="${prefix}-link" class="inp" name="link_url" maxlength="500" inputmode="url" autocomplete="off" placeholder="예: /reservation" value="${p?.link_url || ''}" />
    </div>
    <div class="form-row">
      <label for="${prefix}-start">언제부터 언제까지 보일까요?</label>
      <p class="pa-help">시작하는 날 0시부터 마지막 날 밤 12시까지 홈페이지 첫 화면에 뜹니다(한국 시간). <b>마지막 날을 비워 두면</b> 「숨기기」를 누를 때까지 계속 보입니다.</p>
      <div class="pa-dates">
        <div><label for="${prefix}-start">시작하는 날 <span style="color:#DC2626">*</span></label><input id="${prefix}-start" class="inp" type="date" name="start_date" required value="${p?.start_date || today}" /></div>
        <div><label for="${prefix}-end">마지막 날 (선택)</label><input id="${prefix}-end" class="inp" type="date" name="end_date" value="${p?.end_date || ''}" /></div>
      </div>
      <div class="pa-quick" role="group" aria-label="마지막 날 빠르게 고르기">
        <button type="button" data-pa-until="7">일주일</button>
        <button type="button" data-pa-until="month">이번 달 말까지</button>
        <button type="button" data-pa-until="30">한 달</button>
        <button type="button" data-pa-until="none">끝 날짜 없이</button>
      </div>
    </div>
    <label class="pa-check"><input type="checkbox" name="enabled" value="1" ${!p || p.enabled ? 'checked' : ''} /> 홈페이지에 공개 (끄면 기간 안이어도 숨겨집니다)</label>`
}

export function AdminPopups(items: DbPopup[], today: string = kstToday()) {
  const live = items.filter((p) => popupState(p, today).cls === 'live').length
  return html`
<style>${raw(POPUP_ADMIN_CSS)}</style>
<div class="adm-head">
  <div>
    <h1>팝업 배너</h1>
    <div class="sub">홈페이지 첫 화면에 뜨는 안내 이미지(팝업)를 직접 올리고 고칠 수 있습니다. 여러 장이면 아래 목록 순서대로 옆으로 넘겨 보게 나옵니다. 저장하면 1~2분 안에 홈페이지에 반영됩니다.</div>
    <span class="pa-now">오늘 ${shortDate(today)} 기준 홈에 보이는 팝업: ${live}장</span>
  </div>
  <button type="button" class="btn btn-primary" id="pa-open" aria-controls="pa-new-card" aria-expanded="${items.length ? 'false' : 'true'}"><i class="fa-solid fa-plus"></i> 새 팝업 올리기</button>
</div>

<div class="card pa-card" id="pa-new-card" ${items.length ? 'hidden' : ''}>
  <h2>새 팝업 올리기</h2>
  <p class="pa-help" style="margin-bottom:18px">정사각형(1080×1080)이나 세로형(1080×1350) 이미지가 휴대폰에서 잘 보입니다. 다른 비율도 잘리지 않고 그대로 나옵니다.</p>
  <form class="pa-form" id="pa-new" novalidate>
    <div class="form-row">
      <label for="pa-new-image">팝업 이미지 <span style="color:#DC2626">*</span></label>
      <p class="pa-help">JPG·PNG·WebP. 큰 파일은 올릴 때 자동으로 알맞게 줄입니다.</p>
      <input id="pa-new-image" class="pa-file" type="file" name="image" accept="image/jpeg,image/png,image/webp" required />
      <div class="pa-preview" data-pa-preview hidden></div>
    </div>
    ${popupFieldsHtml('pa-new', null, today)}
    <fieldset class="form-row" style="border:0;padding:0;margin:6px 0 18px">
      <legend>어디에 넣을까요?</legend>
      <div class="pa-radio"><label><input type="radio" name="position" value="first" checked /> 맨 앞 (가장 먼저 보임)</label><label><input type="radio" name="position" value="last" /> 맨 뒤</label></div>
    </fieldset>
    <button type="submit" class="btn btn-primary pa-big">팝업 올리기</button>
    <p class="pa-status" role="status" aria-live="polite"></p>
  </form>
</div>

<div class="card pa-card">
  <h2>등록된 팝업 (${items.length})</h2>
  <p class="pa-help" style="margin-bottom:16px">위에 있을수록 먼저 보입니다. 「↑ 앞으로」·「↓ 뒤로」로 순서를 바꾸고, 「수정하기」에서 날짜·글자·이미지를 고칠 수 있습니다. 기간이 끝난 팝업은 홈에서 저절로 사라지니 지우지 않아도 됩니다.</p>
  ${items.length ? '' : html`<div class="empty"><i class="fa-regular fa-window-restore"></i>아직 등록된 팝업이 없습니다.<br />위에서 첫 팝업을 올려 주세요.</div>`}
  <ol class="pa-list" id="pa-list">
    ${items.map((p, i) => {
      const st = popupState(p, today)
      const src = popupSrc(p)
      return html`
    <li class="pa-item${st.cls === 'live' ? '' : ' is-off'}" data-id="${p.id}">
      <div class="pa-thumb">${src ? html`<a href="${src}" target="_blank" rel="noopener" title="원본 크게 보기"><img src="${src}" alt="${p.alt}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async" /></a>` : ''}</div>
      <div class="pa-meta">
        <span class="pa-badge ${st.cls}">${st.label}</span>
        <p class="pa-period">${shortDate(p.start_date)} ~ ${p.end_date ? shortDate(p.end_date) : '끝 날짜 없음 (숨길 때까지)'}</p>
        <p class="pa-alt">${p.alt}</p>
        ${p.link_url ? html`<p class="pa-link">누르면 → ${p.link_url}</p>` : ''}
        <div class="pa-actions">
          <button type="button" class="btn btn-sm" data-pa-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="${i + 1}번째 팝업을 앞으로">↑ 앞으로</button>
          <button type="button" class="btn btn-sm" data-pa-move="1" ${i === items.length - 1 ? 'disabled' : ''} aria-label="${i + 1}번째 팝업을 뒤로">↓ 뒤로</button>
          <button type="button" class="btn btn-sm${p.enabled ? '' : ' btn-primary'}" data-pa-toggle="${p.enabled ? 0 : 1}">${p.enabled ? '숨기기' : '다시 공개'}</button>
          <button type="button" class="btn btn-sm btn-danger" data-pa-delete>삭제</button>
        </div>
      </div>
      <details class="pa-edit">
        <summary>수정하기</summary>
        <form class="pa-form" data-pa-edit="${p.id}" novalidate>
          <div class="form-row">
            <label for="pa-e${p.id}-image">이미지 바꾸기 (선택)</label>
            <p class="pa-help">새 파일을 고르지 않으면 지금 이미지를 그대로 둡니다. 지금 크기: 가로 ${p.width} × 세로 ${p.height}</p>
            <input id="pa-e${p.id}-image" class="pa-file" type="file" name="image" accept="image/jpeg,image/png,image/webp" />
            <div class="pa-preview" data-pa-preview hidden></div>
          </div>
          ${popupFieldsHtml('pa-e' + p.id, p, today)}
          <button type="submit" class="btn btn-primary pa-big">고친 내용 저장</button>
          <p class="pa-status" role="status" aria-live="polite"></p>
        </form>
      </details>
    </li>`
    })}
  </ol>
</div>
${raw(`<script>${POPUP_ADMIN_JS}</script>`)}`
}

// 관리자 화면 스크립트 — 이미지 크기 읽기·큰 이미지 줄이기·저장·순서·공개·삭제 (ADMIN_KEY 는 AdminShell 이 정의)
const POPUP_ADMIN_JS = `document.addEventListener('DOMContentLoaded',function(){
'use strict';
var MAX=8*1024*1024,MAX_IN=25*1024*1024,TYPES=['image/jpeg','image/png','image/webp'];
function todayKST(){return new Date(Date.now()+324e5).toISOString().slice(0,10)}
function addDays(s,n){var d=new Date((s||todayKST())+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function monthEnd(s){var d=new Date((s||todayKST())+'T00:00:00Z');return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10)}
function withKey(u){return u+(u.indexOf('?')<0?'?':'&')+'key='+encodeURIComponent(ADMIN_KEY)}
async function call(url,opt){
  var ctl=new AbortController(),tm=setTimeout(function(){ctl.abort()},60000);
  try{var r=await fetch(withKey(url),Object.assign({credentials:'same-origin'},opt,{signal:ctl.signal}));var d=await r.json().catch(function(){return{}});
    if(r.status===401)throw new Error('로그인이 끝났습니다. 관리자 화면에 다시 로그인한 뒤 시도해 주세요.');
    if(!r.ok||!d.ok)throw new Error(d.error||'저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');return d}
  catch(e){if(e.name==='AbortError')throw new Error('응답이 늦습니다. 목록을 새로 고쳐 저장됐는지 확인해 주세요.');throw e}
  finally{clearTimeout(tm)}
}
function json(m,b){return{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}}
function loadImg(url){return new Promise(function(ok,no){var i=new Image();i.onload=function(){ok(i)};i.onerror=function(){no(new Error('이미지를 열지 못했습니다. 다른 파일로 시도해 주세요.'))};i.src=url})}
function toBlob(cv,type,q){return new Promise(function(ok){try{cv.toBlob(function(b){ok(b)},type,q)}catch(e){ok(null)}})}
function kb(n){return n<1048576?Math.round(n/1024)+'KB':(n/1048576).toFixed(1)+'MB'}
// 고른 파일 → {file,width,height,url}. 300KB 넘거나 가로 2000px·세로 3000px 넘으면 가로 1440px 이하 WebP(안 되면 JPG)로 줄인다.
async function prepare(file){
  if(TYPES.indexOf(file.type)<0)throw new Error('JPG·PNG·WebP 이미지만 올릴 수 있습니다. (지금 파일 형식: '+(file.type||'알 수 없음')+')');
  if(file.size>MAX_IN)throw new Error('파일이 너무 큽니다('+kb(file.size)+'). 25MB 이하 이미지로 다시 골라 주세요.');
  var url=URL.createObjectURL(file),img=await loadImg(url),w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h)throw new Error('이미지 크기를 읽지 못했습니다.');
  if(file.size>300*1024||w>2000||h>3000){
    try{var k=Math.min(1,1440/w,2400/h),cw=Math.max(1,Math.round(w*k)),ch=Math.max(1,Math.round(h*k)),cv=document.createElement('canvas');
      cv.width=cw;cv.height=ch;var g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cw,ch);g.imageSmoothingQuality='high';g.drawImage(img,0,0,cw,ch);
      var b=await toBlob(cv,'image/webp',0.9);if(!b||b.type!=='image/webp')b=await toBlob(cv,'image/jpeg',0.9);
      if(b&&(b.type==='image/webp'||b.type==='image/jpeg')&&(b.size<file.size*0.85||(k<1&&b.size<file.size)||file.size>MAX)){file=new File([b],'popup.'+(b.type==='image/webp'?'webp':'jpg'),{type:b.type});w=cw;h=ch}
    }catch(e){/* 줄이기 실패 시 원본 그대로 */}
  }
  if(file.size>MAX)throw new Error('8MB 이하 이미지만 올릴 수 있습니다. 지금 파일: '+kb(file.size));
  return{file:file,width:w,height:h,url:url};
}
function setStatus(f,msg,err){var s=f.querySelector('.pa-status');s.textContent=msg;s.dataset.error=err?'true':'false'}
var openBtn=document.getElementById('pa-open'),card=document.getElementById('pa-new-card');
openBtn.addEventListener('click',function(){card.hidden=false;openBtn.setAttribute('aria-expanded','true');card.scrollIntoView({behavior:'smooth',block:'start'});var fi=document.getElementById('pa-new-image');if(fi)setTimeout(function(){fi.focus({preventScroll:true})},300)});
var dirty=new Set();
window.addEventListener('beforeunload',function(e){if(dirty.size){e.preventDefault();e.returnValue=''}});
document.querySelectorAll('form.pa-form').forEach(function(f){
  var input=f.querySelector('input[type=file]'),box=f.querySelector('[data-pa-preview]'),ready=null;
  f.addEventListener('input',function(){dirty.add(f)});
  f.querySelectorAll('[data-pa-until]').forEach(function(b){b.addEventListener('click',function(){
    var st=f.elements.start_date.value||todayKST(),v=b.dataset.paUntil;
    f.elements.end_date.value=v==='none'?'':v==='month'?monthEnd(st):addDays(st,Number(v)-1);dirty.add(f)})});
  input.addEventListener('change',async function(){
    ready=null;box.hidden=true;box.replaceChildren();var file=input.files[0];if(!file)return;
    setStatus(f,'이미지를 확인하는 중…');
    try{ready=await prepare(file);var im=document.createElement('img');im.src=ready.url;im.alt='고른 이미지 미리보기';
      var p=document.createElement('p');p.textContent='가로 '+ready.width+' × 세로 '+ready.height+' · '+kb(ready.file.size)+(ready.file!==file?' (알맞게 줄였어요)':'');
      box.append(im,p);box.hidden=false;setStatus(f,'')}
    catch(e){input.value='';setStatus(f,e.message,true)}
  });
  f.addEventListener('submit',async function(e){
    e.preventDefault();var btn=f.querySelector('[type=submit]');if(btn.disabled)return;
    var isNew=!f.dataset.paEdit,st=f.elements.start_date.value,en=f.elements.end_date.value,alt=f.elements.alt.value.trim();
    if(isNew&&!ready)return setStatus(f,'팝업 이미지를 먼저 골라 주세요.',true);
    if(input.files[0]&&!ready)return setStatus(f,'이미지를 확인하는 중입니다. 잠시 뒤 다시 눌러 주세요.',true);
    if(!alt)return setStatus(f,'이미지 속 글자를 적어 주세요.',true);
    if(!st)return setStatus(f,'시작하는 날을 골라 주세요.',true);
    if(en&&en<st)return setStatus(f,'마지막 날이 시작하는 날보다 빠릅니다.',true);
    var fd=new FormData(f);fd.delete('image');
    if(ready){fd.set('image',ready.file,ready.file.name);fd.set('width',String(ready.width));fd.set('height',String(ready.height))}
    if(!f.elements.enabled.checked)fd.delete('enabled');
    btn.disabled=true;setStatus(f,'저장하는 중입니다…');
    try{await call(isNew?'/api/admin/popups':'/api/admin/popups/'+f.dataset.paEdit,{method:isNew?'POST':'PUT',body:fd});
      dirty.delete(f);setStatus(f,'저장했습니다. 1~2분 안에 홈페이지에 반영됩니다.');toast('저장했습니다');setTimeout(function(){location.reload()},900)}
    catch(err){setStatus(f,err.message,true);btn.disabled=false}
  });
});
var list=document.getElementById('pa-list');
function ids(){return[].slice.call(list.children).map(function(li){return Number(li.dataset.id)})}
list&&list.addEventListener('click',async function(e){
  var b=e.target.closest('button');if(!b||b.disabled||!b.closest('.pa-actions'))return;var li=b.closest('li'),id=Number(li.dataset.id);
  try{
    if(b.dataset.paMove){var a=ids(),i=a.indexOf(id),j=i+Number(b.dataset.paMove);if(j<0||j>=a.length)return;a[i]=a[j];a[j]=id;
      b.disabled=true;await call('/api/admin/popups-order',json('PUT',{ids:a}));toast('순서를 바꿨습니다');setTimeout(function(){location.reload()},500)}
    else if(b.dataset.paToggle){b.disabled=true;await call('/api/admin/popups/'+id+'/enabled',json('PUT',{enabled:Number(b.dataset.paToggle)}));toast(b.dataset.paToggle==='1'?'다시 공개했습니다':'숨겼습니다');setTimeout(function(){location.reload()},500)}
    else if(b.hasAttribute('data-pa-delete')){if(!confirm('이 팝업을 지울까요? 지우면 되돌릴 수 없습니다.\\n(잠깐 내리려면 「숨기기」를 누르세요.)'))return;
      b.disabled=true;await call('/api/admin/popups/'+id,{method:'DELETE'});toast('삭제했습니다');setTimeout(function(){location.reload()},500)}
  }catch(err){toast(err.message,true);b.disabled=false}
});
});`
