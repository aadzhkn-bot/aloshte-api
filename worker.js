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

    try {
      let sql = "";
      let p = [];

      if (ration) {
        sql = "SELECT * FROM records WHERE ration_no = ?";
        p = [ration];
        if (gov && gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
        if (rc) { sql += " AND rc_no = ?"; p.push(rc); }
        sql += " ORDER BY CAST(seq_no AS INTEGER) ASC LIMIT 50";
      } else if (q) {
        sql = "SELECT * FROM records WHERE 1=1";
        if (gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
        if (/^\d+$/.test(q)) {
          sql += " AND ration_no LIKE ?"; p.push(`${q}%`);
        } else {
          const words = q.split(/\s+/);
          for (const w of words) {
            sql += " AND full_name LIKE ?";
            p.push(`%${w}%`);
          }
        }
        sql += " LIMIT 50";
      } else {
        return new Response(JSON.stringify({ success: true, data: [] }), { headers: h });
      }

      const dbs = [env.DB, env.DB2].filter(Boolean);
      const responses = await Promise.all(
        dbs.map(db => db.prepare(sql).bind(...p).all().catch(() => ({ results: [] })))
      );

      let results = responses.flatMap(r => r.results || []);
      if (ration) {
        results.sort((a, b) => (parseInt(a.seq_no) || 0) - (parseInt(b.seq_no) || 0));
      }

      return new Response(JSON.stringify({ success: true, data: results.slice(0, 50) }), { headers: h });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers: h });
    }
  }
};
