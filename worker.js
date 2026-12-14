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
        let sql = "SELECT * FROM records WHERE ration_no = ?";
        let p = [ration];
        if (gov && gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
        if (rc) { sql += " AND rc_no = ?"; p.push(rc); }
        const results = await queryAll(sql + " LIMIT 50", p);
        results.sort((a, b) => (parseInt(a.seq_no) || 0) - (parseInt(b.seq_no) || 0));
        return new Response(JSON.stringify({ success: true, data: results }), { headers: h });
      }

      if (q) {
        let sql = "SELECT DISTINCT gov, ration_no, rc_no FROM records WHERE 1=1";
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
        const matches = await queryAll(sql + " LIMIT 10", p);
        if (!matches.length) {
          return new Response(JSON.stringify({ success: true, data: [] }), { headers: h });
        }

        // جلب جميع أفراد كل عائلة مطابقة ودمجهم معاً مرتبين بالتسلسل
        const seen = new Set();
        let merged = [];
        for (const m of matches) {
          const key = `${m.gov}_${m.rc_no}_${m.ration_no}`;
          if (seen.has(key)) continue;
          seen.add(key);

          let famSql = "SELECT * FROM records WHERE gov = ? AND ration_no = ?";
          let famP = [m.gov, m.ration_no];
          if (m.rc_no) { famSql += " AND rc_no = ?"; famP.push(m.rc_no); }
          const members = await queryAll(famSql + " LIMIT 30", famP);
          members.sort((a, b) => (parseInt(a.seq_no) || 0) - (parseInt(b.seq_no) || 0));
          merged.push(...members);
        }

        return new Response(JSON.stringify({ success: true, data: merged }), { headers: h });
      }

      return new Response(JSON.stringify({ success: true, data: [] }), { headers: h });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers: h });
    }
  }
};
