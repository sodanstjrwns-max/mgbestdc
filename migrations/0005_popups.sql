-- ─────────────────────────────────────────────
-- 홈 팝업 배너 (2026-12-03) — 원장이 관리자 「팝업 배너」(/admin/popups)에서 직접 등록·수정·삭제
-- - 홈('/')에는 enabled=1 이고 오늘(한국 날짜)이 start_date~end_date 안에 드는 것만 sort_order·id 순으로 뜬다.
--   end_date 가 비어 있으면(NULL) 「숨기기」 전까지 계속 보인다.
-- - 이미지는 R2(magok-best-dental-media)의 image_key 에 있고, 화면 주소는 '/media/' || image_key.
--   키는 popups/<yyyymmdd>-<16자리 16진수>.<webp|jpg|png>, 한 번 쓴 키는 다시 쓰지 않는다(브라우저 1년 캐시).
-- - 손으로 넣을 때도 아래 CHECK 가 형식을 지킨다(날짜 YYYY-MM-DD, 키 popups/…, 크기 양수, 글자 필수).
-- - 표 하나만 새로 만든다(기존 표는 건드리지 않음).
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS popups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  image_key TEXT NOT NULL CHECK (image_key GLOB 'popups/?*.webp' OR image_key GLOB 'popups/?*.jpg' OR image_key GLOB 'popups/?*.png'),
  width INTEGER NOT NULL CHECK (width > 0 AND width < 20000),
  height INTEGER NOT NULL CHECK (height > 0 AND height < 20000),
  alt TEXT NOT NULL CHECK (length(trim(alt)) > 0),          -- 이미지 속 글자(대체 텍스트) — 검색·음성 안내용
  link_url TEXT,                                             -- 누르면 이동할 주소(선택, https:// 또는 /경로). 없으면 이미지 크게 보기
  start_date TEXT NOT NULL CHECK (start_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),   -- 한국 날짜, 그날 0시부터
  end_date TEXT CHECK (end_date IS NULL OR (end_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]' AND end_date >= start_date)), -- 한국 날짜, 그날 밤 12시까지 (NULL = 끝 없음)
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),                                    -- 1 공개, 0 숨김
  sort_order INTEGER NOT NULL DEFAULT 0,                                                           -- 작을수록 먼저
  created_at DATETIME DEFAULT (datetime('now', '+9 hours')),
  updated_at DATETIME DEFAULT (datetime('now', '+9 hours'))
);
CREATE INDEX IF NOT EXISTS idx_popups_live ON popups (enabled, start_date);
