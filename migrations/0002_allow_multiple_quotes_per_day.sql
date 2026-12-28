-- 기존 기록을 보존하면서 날짜별 여러 기록을 허용합니다.
CREATE TABLE quotes_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_date TEXT NOT NULL,
  content TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  reflection TEXT NOT NULL DEFAULT '',
  is_featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO quotes_new (id, quote_date, content, author, reflection, is_featured, created_at, updated_at)
SELECT id, quote_date, content, author, reflection, is_featured, created_at, updated_at FROM quotes;
DROP TABLE quotes;
ALTER TABLE quotes_new RENAME TO quotes;
CREATE INDEX idx_quotes_date ON quotes(quote_date DESC, id DESC);
