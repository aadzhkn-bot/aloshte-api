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
      let stmt;
      if (ration) {
        let sql = "SELECT * FROM records WHERE ration_no = ?";
        let p = [ration];
        if (gov && gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
        if (rc) { sql += " AND rc_no = ?"; p.push(rc); }
        sql += " ORDER BY CAST(seq_no AS INTEGER) ASC LIMIT 50";
        stmt = env.DB.prepare(sql).bind(...p);
      } else if (q) {
        let sql = "SELECT * FROM records WHERE 1=1";
        let p = [];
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
        stmt = env.DB.prepare(sql + " LIMIT 50").bind(...p);
      } else {
        return new Response(JSON.stringify({ success: true, data: [] }), { headers: h });
      }
      const { results } = await stmt.all();
      return new Response(JSON.stringify({ success: true, data: results }), { headers: h });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers: h });
    }
  }
};

