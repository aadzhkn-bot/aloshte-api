export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    const h = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=UTF-8"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: h });

    const gov = (u.searchParams.get("gov") || "ALL").trim();
    const q = (u.searchParams.get("q") || "").trim();
    const ration = (u.searchParams.get("ration") || "").trim();
    const rc = (u.searchParams.get("rc") || "").trim();

    const dbs = [env.DB, env.DB2].filter(Boolean);
    const queryAll = async (sql, p) => {
      const res = await Promise.all(
        dbs.map(db => db.prepare(sql).bind(...p).all().then(r => r.results || []).catch(() => []))
      );
      return res.flat();
    };

    if (ration) {
      let sql = "SELECT * FROM citizens WHERE ration_no = ?";
      const p = [ration];
      if (gov && gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
      if (rc) { sql += " AND rc_no = ?"; p.push(rc); }
      const data = await queryAll(sql + " LIMIT 100", p);
      return new Response(JSON.stringify({ success: true, data }), { headers: h });
    }

    if (!q) return new Response(JSON.stringify({ success: true, data: [] }), { headers: h });

    if (/^\d+$/.test(q)) {
      let sql = "SELECT * FROM citizens WHERE (ration_no LIKE ? OR rc_no = ?)";
      const p = [q + "%", q];
      if (gov && gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
      const data = await queryAll(sql + " LIMIT 80", p);
      return new Response(JSON.stringify({ success: true, data }), { headers: h });
    }

    if (/^\d+\s+\d+$/.test(q)) {
      const parts = q.split(/\s+/);
      let sql = "SELECT * FROM citizens WHERE ration_no LIKE ? AND rc_no = ?";
      const p = [parts[0] + "%", parts[1]];
      if (gov && gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
      const data = await queryAll(sql + " LIMIT 80", p);
      return new Response(JSON.stringify({ success: true, data }), { headers: h });
    }

    const cleanQ = q.replace(/["'*()]/g, ' ').trim();
    const words = cleanQ.split(/\s+/).filter(Boolean);

    const conditions = [];
    const p = [];
    if (gov && gov !== "ALL") {
      conditions.push("gov = ?");
      p.push(gov);
    }

    words.forEach(w => {
      const base = w.replace(/[أإآا]/g, 'ا');
      if (base.startsWith('ا')) {
        const rest = base.slice(1);
        conditions.push("(full_name LIKE ? OR full_name LIKE ? OR full_name LIKE ?)");
        p.push("%ا" + rest + "%", "%أ" + rest + "%", "%إ" + rest + "%");
      } else {
        conditions.push("full_name LIKE ?");
        p.push("%" + w + "%");
      }
    });

    const whereClause = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
    const data = await queryAll(`SELECT * FROM citizens ${whereClause} LIMIT 50`, p);

    return new Response(JSON.stringify({ success: true, data }), { headers: h });
  }
};

