-- One row per visitor per day (UTC). No IP address or User-Agent is stored.
CREATE TABLE IF NOT EXISTS visits (
  day      TEXT    NOT NULL,
  visitor  TEXT    NOT NULL,
  country  TEXT    NOT NULL,
  device   TEXT    NOT NULL,
  referrer TEXT    NOT NULL,
  hosting  INTEGER NOT NULL,
  views    INTEGER NOT NULL,
  PRIMARY KEY (day, visitor)
) WITHOUT ROWID;

-- Home page requests that were not counted, and why.
CREATE TABLE IF NOT EXISTS skipped (
  day    TEXT    NOT NULL,
  reason TEXT    NOT NULL,
  hits   INTEGER NOT NULL,
  PRIMARY KEY (day, reason)
) WITHOUT ROWID;

-- Holds only the current day's salt.
CREATE TABLE IF NOT EXISTS salts (
  day  TEXT PRIMARY KEY,
  salt TEXT NOT NULL
) WITHOUT ROWID;

-- SELECT * FROM daily;
CREATE VIEW IF NOT EXISTS daily AS
SELECT
  day,
  SUM(visitors) AS visitors,
  SUM(views)    AS views,
  SUM(unsure)   AS unsure_visitors, -- from a hosting network: a VPN user or a careful bot
  SUM(skipped)  AS skipped_hits
FROM (
  SELECT day, hosting = 0 AS visitors, iif(hosting = 0, views, 0) AS views, hosting AS unsure, 0 AS skipped FROM visits
  UNION ALL
  SELECT day, 0, 0, 0, hits FROM skipped
)
GROUP BY day
ORDER BY day DESC;
