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

    try {
      let stmt;
      if (ration) {
        stmt = env.DB.prepare("SELECT * FROM records WHERE ration_no = ? LIMIT 50").bind(ration);
      } else if (q) {
        const t = q.split(/\s+/);
        let sql = "SELECT * FROM records WHERE 1=1";
        let p = [];
        if (gov !== "ALL") { sql += " AND gov = ?"; p.push(gov); }
        if (/^\d+$/.test(q)) {
          sql += " AND ration_no LIKE ?"; p.push(`${q}%`);
        } else {
          if (t[0]) { sql += " AND first_name LIKE ?"; p.push(`${t[0]}%`); }
          if (t[1]) { sql += " AND father_name LIKE ?"; p.push(`${t[1]}%`); }
          if (t[2]) { sql += " AND grand_name LIKE ?"; p.push(`${t[2]}%`); }
        }
        stmt = env.DB.prepare(sql + " LIMIT 50").bind(...p);
      } else {
        stmt = gov !== "ALL"
          ? env.DB.prepare("SELECT * FROM records WHERE gov = ? LIMIT 20").bind(gov)
          : env.DB.prepare("SELECT * FROM records LIMIT 20");
      }
      const { results } = await stmt.all();
      return new Response(JSON.stringify({ success: true, data: results }), { headers: h });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: e.message }), { status: 500, headers: h });
    }
  }
};
