// ─────────────────────────────────────────────
// 홈 팝업 배너 — 비상용 코드 목록 (평소 비어 있음)
// - 평소 팝업은 D1 표 popups 에 있고, 원장이 관리자 「팝업 배너」(/admin/popups)에서 직접 등록·수정·삭제한다.
//   표 구조·손으로 넣는 법: migrations/0005_popups.sql, src/popup.ts 주석.
// - 이 목록은 D1 을 읽지 못할 때만 쓰인다. 관리자에서 숨긴 팝업이 장애 때 되살아나지 않도록 평소에는 비워 둔다.
// - 이미지 속 문구는 원장이 준 그대로. 사이트에서 문구를 덧붙이지 않는다(의료광고).
// ─────────────────────────────────────────────

export interface PopupItem {
  /** 이미지 주소 (/media/popups/… 또는 /static/…) */
  src: string
  width: number
  height: number
  /** 이미지 속 글자 — 접근성·검색·AI 답변용 */
  alt: string
  /** 게시 시작일 (KST, YYYY-MM-DD) */
  from: string
  /** 게시 마지막 날 (KST, YYYY-MM-DD) — 없으면 끝 없음 */
  until?: string | null
  /** 누르면 이동할 주소 (선택). 없으면 이미지를 새 창에서 크게 보여 준다. */
  link?: string | null
}

export const POPUPS: PopupItem[] = []

/** 오늘(KST) 게시 중인 비상용 팝업 */
export function activeFallbackPopups(today: string): PopupItem[] {
  return POPUPS.filter((p) => today >= p.from && (!p.until || today <= p.until))
}
