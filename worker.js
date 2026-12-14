export default {
  async fetch(request, env) {
    const h = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=UTF-8"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: h });

    const u = new URL(request.url);
    const gov = u.searchParams.get("gov") || "ALL";
    const q = (u.searchParams.get("q") || "").trim();
    const ration = (u.searchParams.get("ration") || "").trim();
    const rc = (u.searchParams.get("rc") || "").trim();

    const dbs = [env.DB, env.DB2].filter(Boolean);
    const queryAll = async (sql, p) => {
      const res = await Promise.all(
        dbs.map(db => db.prepare(sql).bind(...p).all().catch(() => ({ results: [] })))
      );
      return res.flatMap(r => r.results || []);
    };

    try {
      if (ration) {
        let sql = "SELECT * FROM records WHERE TRIM(ration_no) = ?";
        let p = [ration];
        if (gov && gov !== "ALL") { sql += " AND TRIM(gov) = ?"; p.push(gov); }
        if (rc) { sql += " AND (TRIM(rc_no) = ? OR CAST(rc_no AS INTEGER) = ?)"; p.push(rc, parseInt(rc) || 0); }
        const results = await queryAll(sql + " LIMIT 50", p);
        results.sort((a, b) => (parseInt(a.seq_no) || 0) - (parseInt(b.seq_no) || 0));
        return new Response(JSON.stringify({ success: true, data: results }), { headers: h });
      }

      if (q) {
        let sql = "SELECT * FROM records WHERE 1=1";
        let p = [];
        if (gov !== "ALL") { sql += " AND TRIM(gov) = ?"; p.push(gov); }
        if (/^\d+$/.test(q)) {
          sql += " AND ration_no LIKE ?"; p.push(`${q}%`);
        } else {
          const words = q.split(/\s+/);
          for (const w of words) {
            sql += " AND full_name LIKE ?";
            p.push(`%${w}%`);
          }
        }
        const results = await queryAll(sql + " LIMIT 50", p);
        return new Response(JSON.stringify({ success: true, data: results }), { headers: h });
      }

      return new Response(JSON.stringify({ success: true, data: [] }), { headers: h });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers: h });
    }
  }
};
