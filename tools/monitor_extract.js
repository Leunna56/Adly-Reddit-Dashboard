// Run on https://aisearch.srv1523015.hstgr.cloud/ (logged in).
// Builds the compact ai_monitor.js payload for the Adly Reddit Dashboard:
// every section for all our threads (every date), plus out.since = the same
// "ours"-dependent sections counting only threads first posted since Sep 1, 2026.
// Stores it in window.__AIM and adds a "Copy for dashboard" button.
(async () => {
  const get = async q => (await fetch('/api/data' + q, { cache: 'no-store' })).json();
  const j = await get('');
  const js = await get('?since=2026-09-01&since_mode=first');
  const E = ['google', 'ai_overview', 'chatgpt', 'gemini', 'perplexity', 'claude'];
  const r3 = x => (x == null ? null : Math.round(x * 1000) / 1000);
  // per brand, per engine sums: n, ours, prev_ours, reddit, prev_reddit, site, present, mention
  const mkBe = rows => {
    const be = {};
    rows.forEach(r => E.forEach(e => {
      const x = r.engines[e]; if (!x) return;
      const b = (be[r.brand] = be[r.brand] || {});
      const s = (b[e] = b[e] || [0, 0, 0, 0, 0, 0, 0, 0]);
      s[0]++; s[1] += x.ours || 0; s[2] += x.prev_ours || 0; s[3] += x.reddit || 0;
      s[4] += x.prev_reddit || 0; s[5] += x.site || 0; s[6] += x.present || 0; s[7] += x.mention || 0;
    }));
    Object.values(be).forEach(b => Object.keys(b).forEach(e => { b[e] = b[e].map(r3); }));
    return be;
  };
  const nc = d => { const o = {}; (d.threads_not_cited || []).forEach(t => { o[t.brand] = (o[t.brand] || 0) + 1; }); return o; };
  const engKeys = o => (Array.isArray(o) ? o : o && typeof o === 'object' ? Object.keys(o).filter(k => o[k]) : []);
  const part = d => ({
    trend: d.trend.map(t => [t.date, ...E.map(e => (t[e] ? [r3(t[e].ours), r3(t[e].reddit)] : [null, null]))]),
    be: mkBe(d.rows),
    changes: d.changes.filter(c => c.what === 'our thread').map(c => [c.brand, c.engine, c.query, c.dir]),
    threads_by_brand: d.visibility.by_brand,
    not_cited: nc(d),
    top_threads: d.threads.filter(t => t.ours).sort((a, b) => b.count - a.count).slice(0, 15)
      .map(t => [t.title, t.url, t.count, engKeys(t.engines), t.brands]),
    subreddits: (d.subreddits.rows || []).map(s => [s.subreddit, s.threads, s.visible, s.citations, s.posts_90d, s.removal_rate_90d, s.opp_threads]),
    opportunities: d.opportunities.slice(0, 80).map(o => [o.title, o.url, o.subreddit, o.brands, o.google_pos, o.ai_citations, engKeys(o.engines), o.weeks_seen, (o.queries || []).slice(0, 3), o.branded]),
    opportunities_total: d.opportunities.length,
  });
  const out = Object.assign({
    run: { id: j.run.id, date: String(j.run.started_at).slice(0, 10), finished: j.run.finished_at, cost: r3(j.run.cost), checks: j.run.checks_ok },
    settings: j.settings,
    extracted_at: new Date().toISOString(),
    brands: j.brands.map(b => [b.name, b.group, b.domain]),
    headline: j.headline.map(h => [h.brand, h.avg, h.prev, h.terms.map(t => [t.term, t.desktop, t.mobile])]),
    dropped: (j.visibility.dropped || []).length,
    traffic: { start: j.traffic.week_start, end: j.traffic.week_end,
      brands: j.traffic.brands.map(t => [t.brand, t.has_ga4, t.ai, t.ai_prev, (t.ai_by || []).slice(0, 3), t.reddit, t.reddit_prev, t.ai_series, t.reddit_series]) },
    competitors: j.competitors.brands.map(c => [c.brand, c.answers, r3(c.own && c.own.rate),
      (c.competitors || []).slice().sort((a, b) => b.rate - a.rate).slice(0, 5).map(x => [x.name, r3(x.rate)]),
      (c.unlisted || []).slice(0, 5).map(x => [x.name, r3(x.rate)])]),
    xposts: { ours: j.xposts.ours_total, ours_prev: j.xposts.ours_prev, any: j.xposts.any_x_total, posts: j.xposts.tracked_posts, accounts: j.xposts.tracked_accounts, synced: j.xposts.synced_at },
    domains: j.domains.slice(0, 12).map(d => [d.domain, d.type, d.count]),
    share_unresolved: (j.share_unresolved || []).length,
  }, part(j));
  out.since = Object.assign({ date: js.since, mode: js.since_mode }, part(js));
  const text = 'window.AI_MONITOR = ' + JSON.stringify(out) + ';\n';
  window.__AIM = text;
  let btn = document.getElementById('__aim_copy');
  if (!btn) {
    btn = document.createElement('button');
    btn.id = '__aim_copy';
    btn.textContent = 'Copy for dashboard';
    btn.style.cssText = 'position:fixed;top:12px;left:50%;z-index:99999;padding:14px 22px;font-size:16px;background:#ff4500;color:#fff;border:0;border-radius:8px';
    btn.onclick = async () => { await navigator.clipboard.writeText(window.__AIM); btn.textContent = 'Copied ' + window.__AIM.length + ' chars'; };
    document.body.appendChild(btn);
  }
  return JSON.stringify({ run: out.run, chars: text.length });
})();
