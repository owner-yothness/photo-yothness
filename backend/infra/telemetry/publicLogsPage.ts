import type { Context } from "hono";
import { databaseConfigured, getDatabase } from "../../databases/sql";




export default async function PageSameLogs(c: Context) {
  const timezone = c.req.header("x-vercel-ip-timezone") || "America/Sao_Paulo";
  const locale = c.req.query("hl") || "en-US";

  const oot = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    day: "numeric",
    month: "long",
    year: "numeric",
    minute: "2-digit",
    hour12: false,
    hour: "numeric",
    second: "2-digit"
  });

  if (!databaseConfigured()) return c.html('<meta http-equiv="refresh" content="300"><main class="logs-page"><div class="notice error"><strong>Database unavailable</strong><p>Logs are currently unavailable because the database is not configured.</p></div></main>');

  const sql = getDatabase();

  const rows = await sql`SELECT
    event_type,
    target,
    url,
    SUM(occurrences)::text AS total_searches,
    COUNT(*)::text AS unique_searches,
    TO_CHAR(
      MAX(updated_at) AT TIME ZONE 'UTC',
      'YYYY-MM-DD HH24:MI:SS'
    ) || ' UTC' AS last_activity
  FROM extensions.logs
  GROUP BY event_type, target, url
  ORDER BY
    SUM(occurrences) DESC,
    MAX(updated_at) DESC`;

  const watchStats = await sql`SELECT
    COALESCE(SUM(watch_time), 0)::text AS total_watch_time,
    COUNT(*)::text AS total_records,
    COUNT(DISTINCT video_id)::text AS videos_watched,
    NOW() AS current_time
  FROM public.watch_time`;

  const watch = watchStats[0];
  const totalWatchTime = +(Number(watch?.total_watch_time || 0).toFixed(2));

  const formatWatchTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}h ${m}m ${s}s`;
  };

  const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[c]!));

  const total = rows.reduce((s, r) => s + Number(r.total_searches || 0), 0);
  const destinations = new Set(rows.map(r => r.target)).size;

  const currentTime = oot.format(
    watch?.current_time ? new Date(watch.current_time) : new Date()
  );

  const tableRows = rows.length ? rows.map(r => {
    let u = new URL(r.url, c.req.url);
    let q = u.searchParams.get("q") || "-";

    return `<tr><td><span class="event-badge">${esc(r.event_type)}</span></td><td class="destination">${esc(r.target)}</td><td class="number">${Number(r.total_searches).toLocaleString("en-US")}</td><td class="number">${Number(r.unique_searches).toLocaleString("en-US")}</td><td class="date">${esc(oot.format(new Date(r.last_activity)))}</td><td class="query"><a style="color:inherit;text-decoration:none;" href="${esc(u.href)}">${q === "-" ? `<div style="color:#248">${u.hostname.endsWith("youtube.com") && u.pathname == "/watch" ? '<img style="width:160px;height:90px;border-radius: 8px;object-fit: cover;" src="' + `https://i.ytimg.com/vi_webp/${u.searchParams.get("v")}/hqdefault.webp`+ '">' : "Open Link"}</div>` : esc(q)}</a></td></tr>`;
  }).join("") : '<tr><td class="empty" colspan="6"><span class="empty-icon">⌁</span><strong>No activity yet</strong><p>No searches have been recorded.</p></td></tr>';

  return c.html(`<meta http-equiv="refresh" content="60"><style>*{box-sizing:border-box}body{margin:0;background:#08090d;color:#e5e7eb;font-family:Inter,system-ui,-apple-system,sans-serif}.logs-page{min-height:100vh;padding:48px 24px;background:radial-gradient(ellipse at 50% -20%,#20243a 0%,transparent 60%),#08090d}.logs-container{max-width:1250px;margin:auto}.logs-header{margin-bottom:32px}.eyebrow{color:#818cf8;font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase}.logs-header h1{margin:12px 0 8px;font-size:clamp(28px,5vw,38px);letter-spacing:-1.5px;color:#fff}.subtitle{color:#9298a9;font-size:14px}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;margin-bottom:24px}.stat-card{padding:22px;background:#11131c;border:1px solid #252838;border-radius:14px}.stat-label{color:#9298a9;font-size:12px;font-weight:600}.stat-value{display:block;margin-top:12px;color:#fff;font-size:30px;font-weight:750;letter-spacing:-1px}.privacy{display:flex;align-items:flex-start;gap:12px;padding:16px 18px;margin-bottom:22px;background:rgba(99,102,241,.07);border:1px solid rgba(129,140,248,.2);border-radius:12px;color:#b9bfd3;font-size:13px;line-height:1.6}.privacy-icon{color:#818cf8;font-size:18px}.table-card{overflow:hidden;background:#11131c;border:1px solid #252838;border-radius:14px}.table-heading{display:flex;justify-content:space-between;align-items:center;padding:20px 22px;border-bottom:1px solid #252838}.table-heading h2{margin:0;color:#fff;font-size:15px}.record-count{color:#9298a9;font-size:12px}.table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:13px}th{padding:15px 18px;background:#151823;color:#9298a9;font-size:10px;font-weight:750;text-align:left;text-transform:uppercase;letter-spacing:.8px}td{padding:17px 18px;border-top:1px solid #222532;color:#cbd0df}tbody tr{transition:background .15s}tbody tr:hover{background:#191c28}.event-badge{display:inline-block;padding:5px 9px;background:#252642;border:1px solid #383b69;border-radius:6px;color:#a5a8ff;font-size:11px;font-weight:700}.destination{color:#fff;font-weight:650}.number{font-variant-numeric:tabular-nums;font-weight:650;color:#a5b4fc}.date{color:#9298a9;font-size:12px}.query{max-width:200px;overflow:hidden;text-overflow:ellipsis;color:#9298a9}.empty{padding:55px 20px;text-align:center;white-space:normal}.empty-icon{display:block;margin-bottom:12px;color:#818cf8;font-size:30px}.empty strong{color:#fff}.empty p{color:#9298a9}.notice{max-width:600px;margin:60px auto;padding:24px;background:#171923;border:1px solid #383b69;border-radius:12px}.notice.error{border-color:#783c48;color:#fda4af}.notice p{color:#a1a1aa;line-height:1.6}@media(max-width:650px){.logs-page{padding:28px 14px}.stats{grid-template-columns:1fr;gap:10px}.stat-card{padding:16px}.stat-value{font-size:25px}.table-heading{padding:16px}}</style><main class="logs-page"><div class="logs-container"><header class="logs-header"><span class="eyebrow">Analytics / Overview</span><h1>Analytics Dashboard</h1><p class="subtitle">Monitor search activity, video engagement and statistics.</p><div style="margin-top:14px;color:#9298a9;font-size:12px">◷ Current time · ${esc(timezone)} <strong style="color:#a5b4fc">${esc(currentTime)}</strong></div></header><section class="stats"><div class="stat-card"><span class="stat-label">Total searches</span><strong class="stat-value">${total.toLocaleString("en-US")}</strong></div><div class="stat-card"><span class="stat-label">Unique records</span><strong class="stat-value">${rows.length.toLocaleString("en-US")}</strong></div><div class="stat-card"><span class="stat-label">Destinations</span><strong class="stat-value">${destinations.toLocaleString("en-US")}</strong></div><div class="stat-card"><span class="stat-label">Total watch time</span><strong class="stat-value">${formatWatchTime(totalWatchTime)}</strong></div><div class="stat-card"><span class="stat-label">Videos watched</span><strong class="stat-value">${Number(watch?.videos_watched || 0).toLocaleString("en-US")}</strong></div><div class="stat-card"><span class="stat-label">Watch time records</span><strong class="stat-value">${Number(watch?.total_records || 0).toLocaleString("en-US")}</strong></div></section><aside class="privacy"><span class="privacy-icon">◈</span><div><strong>Privacy protected</strong><br>This page displays aggregate statistics only. Search terms, full URLs and IP addresses are not exposed.</div></aside><section class="table-card"><div class="table-heading"><h2>Activity records</h2><span class="record-count">${rows.length} records</span></div><div class="table-wrap"><table><thead><tr><th>Type</th><th>Destination</th><th>Total searches</th><th>Unique searches</th><th>Last activity (UTC)</th><th>Query</th></tr></thead><tbody>${tableRows}</tbody></table></div></section></div></main>`);
}
