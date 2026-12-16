export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    const h = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=UTF-8"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: h });

    const dbs = [env.DB, env.DB2].filter(Boolean);
    if (!dbs.length) return new Response(JSON.stringify({ success: false, data: [] }), { headers: h });

    const gov = (u.searchParams.get("gov") || "ALL").trim();
    const q = (u.searchParams.get("q") || "").trim();
    const ration = (u.searchParams.get("ration") || "").trim();
    const rc = (u.searchParams.get("rc") || "").trim();
    let allResults = [];
    for (const db of dbs) {
      const { results: tables } = await db.prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'app_settings'"
      ).all().catch(() => ({ results: [] }));

      for (const t of (tables || [])) {
        const tbl = t.name;
        if (ration) {
          let sql = `SELECT * FROM "${tbl}" WHERE ration_no = ?`;
          const params = [ration];
          if (gov && gov !== "ALL") { sql += " AND gov = ?"; params.push(gov); }
          if (rc) { sql += " AND rc_no = ?"; params.push(rc); }
          sql += " LIMIT 100";
          const { results } = await db.prepare(sql).bind(...params).all().catch(() => ({ results: [] }));
          if (results && results.length) allResults.push(...results);
          continue;
        }
        if (q) {
          const conditions = [];
          const params = [];
          if (gov && gov !== "ALL") { conditions.push("gov = ?"); params.push(gov); }
          if (/^\d+$/.test(q)) {
            conditions.push("(ration_no LIKE ? OR rc_no = ?)");
            params.push(q + "%", q);
          } else if (/^\d+\s+\d+$/.test(q)) {
            const parts = q.split(/\s+/);
            conditions.push("(ration_no LIKE ? AND rc_no = ?)");
            params.push(parts[0] + "%", parts[1]);
          } else {
            const normCol = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(full_name, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ة', 'ه'), 'ى', 'ي')";
            q.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').split(/\s+/).filter(Boolean).forEach(w => {
              conditions.push(`${normCol} LIKE ?`);
              params.push("%" + w + "%");
            });
          }
          const whereClause = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
          const { results } = await db.prepare(`SELECT * FROM "${tbl}" ${whereClause} LIMIT 150`).bind(...params).all().catch(() => ({ results: [] }));
          if (results && results.length) {
            allResults.push(...results);
            if (allResults.length >= 150) break;
          }
        }
      }
      if (allResults.length >= 150) break;
    }

    return new Response(JSON.stringify({ success: true, data: allResults.slice(0, 150) }), { headers: h });
  }
};
