-- One receipt per verified input stream and one per redeemed run ID.
-- The ticket column links both rows to a single successful write attempt.
CREATE TABLE IF NOT EXISTS receipts (
  digest TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  ticket TEXT NOT NULL
) WITHOUT ROWID;

-- A weekly best replaces the previous week on this player's next submission.
CREATE TABLE IF NOT EXISTS bests (
  id INTEGER PRIMARY KEY,
  player TEXT NOT NULL,
  region TEXT NOT NULL,
  weekly INTEGER NOT NULL,
  week INTEGER NOT NULL,
  metric TEXT NOT NULL,
  value INTEGER NOT NULL,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  skin INTEGER NOT NULL,
  score INTEGER NOT NULL,
  peak INTEGER NOT NULL,
  achieved INTEGER NOT NULL,
  UNIQUE (player,region,weekly,metric)
);
CREATE INDEX IF NOT EXISTS standings ON bests
  (region,weekly,week,metric,value DESC,achieved,id);
