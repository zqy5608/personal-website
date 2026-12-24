# Personal Website

Qingyi Zhao — CS / AI job portfolio. Static site, Prussian Blue, Brittany-style single page, JetBrains Mono.

## Visit counter

`src/worker.js` counts visits to `/` in a D1 database after the page has been sent. `src/visit.js` decides what is a person and what is a bot. The database holds no IP address or User-Agent, and no cookie is set.

- See the numbers: run `SELECT * FROM daily;` in the D1 console. Days are in UTC.
- See where people came from: `SELECT referrer, country, COUNT(*) FROM visits GROUP BY 1, 2;`
- See what was filtered out: `SELECT * FROM skipped;`
- Test: `node --test`
