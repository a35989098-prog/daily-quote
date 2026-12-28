const encoder = new TextEncoder();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}

function safeEqual(a, b) {
  const aa = encoder.encode(a);
  const bb = encoder.encode(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}

function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

async function makeSession(secret) {
  const payload = b64url(encoder.encode(JSON.stringify({ exp: Date.now() + 7 * 86400000 })));
  return `${payload}.${await sign(payload, secret)}`;
}

async function validSession(request, secret) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|;\s*)dq_session=([^;]+)/);
  if (!match) return false;
  const [payload, signature] = match[1].split(".");
  if (!payload || !signature) return false;
  if (!safeEqual(signature, await sign(payload, secret))) return false;
  try {
    const decoded = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
    return JSON.parse(decoded).exp > Date.now();
  } catch {
    return false;
  }
}

function cookie(value, maxAge) {
  return `dq_session=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

async function requireAdmin(request, env) {
  if (!env.SESSION_SECRET) return false;
  return validSession(request, env.SESSION_SECRET);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "daily-quote" });
    }

    if (path === "/api/login" && request.method === "POST") {
      if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
        return json({ error: "관리자 비밀번호와 세션 비밀키 설정이 필요합니다." }, 503);
      }
      const body = await request.json().catch(() => ({}));
      const password = String(body.password || "");
      if (!safeEqual(password, env.ADMIN_PASSWORD)) {
        return json({ error: "비밀번호가 올바르지 않습니다." }, 401);
      }
      const token = await makeSession(env.SESSION_SECRET);
      return json({ ok: true }, 200, {
        "set-cookie": cookie(token, 7 * 86400),
        "cache-control": "no-store"
      });
    }

    if (path === "/api/logout" && request.method === "POST") {
      return json({ ok: true }, 200, {
        "set-cookie": cookie("", 0),
        "cache-control": "no-store"
      });
    }

    if (path === "/api/me" && request.method === "GET") {
      return json({ authenticated: await requireAdmin(request, env) }, 200, {
        "cache-control": "no-store"
      });
    }

    if (path === "/api/quotes" && request.method === "GET") {
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      let stmt = "SELECT id, quote_date, content, author, reflection, is_featured FROM quotes";
      const params = [];
      if (from && to) {
        stmt += " WHERE quote_date BETWEEN ? AND ?";
        params.push(from, to);
      }
      stmt += " ORDER BY quote_date DESC, id DESC";
      const result = await env.DB.prepare(stmt).bind(...params).all();
      return json({ quotes: result.results || [] }, 200, {
        "cache-control": "public, max-age=30"
      });
    }

    if (path === "/api/quotes" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      if (String(body.website || "").trim()) return json({ ok: true });

      const date = String(body.quote_date || "");
      const content = String(body.content || "").trim();
      const author = String(body.author || "").trim();
      const reflection = String(body.reflection || "").trim();
      const parsedDate = /^\\d{4}-\\d{2}-\\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
      if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date ||
          !content || content.length > 2000 || author.length > 120 || reflection.length > 5000) {
        return json({ error: "날짜와 입력 내용을 확인해 주세요. 명언은 2,000자, 작가는 120자, 나의 생각은 5,000자 이내로 입력해 주세요." }, 400);
      }
      try {
        await env.DB.prepare(
          `INSERT INTO quotes (quote_date, content, author, reflection, is_featured)
           VALUES (?, ?, ?, ?, 0)`
        ).bind(date, content, author, reflection).run();
        return json({ ok: true });
      } catch {
        return json({ error: "저장 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." }, 500);
      }
    }

    if (path.startsWith("/api/quotes/") && request.method === "DELETE") {
      if (!(await requireAdmin(request, env))) return json({ error: "관리자 로그인이 필요합니다." }, 401);
      const id = Number(path.split("/").pop());
      if (!Number.isInteger(id)) return json({ error: "잘못된 기록입니다." }, 400);
      await env.DB.prepare("DELETE FROM quotes WHERE id = ?").bind(id).run();
      return json({ ok: true });
    }

    return env.ASSETS.fetch(request);
  }
};