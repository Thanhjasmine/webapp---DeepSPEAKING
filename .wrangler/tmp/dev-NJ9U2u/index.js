var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.js
import { DurableObject } from "cloudflare:workers";

// worker/ledger.js
var PRICE = 499e3;
var RATE = 0.1;
var LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
var Refuse = class extends Error {
  static {
    __name(this, "Refuse");
  }
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
var email = /* @__PURE__ */ __name((v) => {
  const s = String(v ?? "").trim().toLowerCase();
  if (s.length > 120 || !/^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[a-z]{2,}$/.test(s)) throw new Refuse(400, "Email ch\u01B0a \u0111\xFAng.");
  return s;
}, "email");
var phone = /* @__PURE__ */ __name((v) => {
  const s = String(v ?? "").replace(/[\s.()-]/g, "").replace(/^(\+|00)?84(?=\d{9}$)/, "0");
  if (!/^(0\d{9}|\+\d{8,15})$/.test(s)) throw new Refuse(400, "S\u1ED1 \u0111i\u1EC7n tho\u1EA1i ch\u01B0a \u0111\xFAng.");
  return s;
}, "phone");
function ledger(run, { now = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "now"), random = /* @__PURE__ */ __name((n) => crypto.getRandomValues(new Uint8Array(n)), "random") } = {}) {
  run(`CREATE TABLE IF NOT EXISTS partners (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, phone TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE, created TEXT NOT NULL)`);
  run(`CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, partner INTEGER, amount INTEGER NOT NULL, commission INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created TEXT NOT NULL, payout TEXT)`);
  run(`CREATE UNIQUE INDEX IF NOT EXISTS one_phone ON orders(phone) WHERE status != 'canceled'`);
  run(`CREATE UNIQUE INDEX IF NOT EXISTS one_email ON orders(email) WHERE status != 'canceled'`);
  run(`CREATE TABLE IF NOT EXISTS mails (id INTEGER PRIMARY KEY, partner INTEGER NOT NULL, ord INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL, sent TEXT, tries INTEGER NOT NULL DEFAULT 0, UNIQUE(partner, ord, kind))`);
  const one = /* @__PURE__ */ __name((...a) => run(...a)[0], "one");
  const queue = /* @__PURE__ */ __name((partner, ord, kind) => run("INSERT OR IGNORE INTO mails (partner, ord, kind) VALUES (?, ?, ?)", partner, ord, kind), "queue");
  const newCode = /* @__PURE__ */ __name(() => {
    for (; ; ) {
      const c = [...random(6)].map((b) => LETTERS[b % LETTERS.length]).join("");
      if (!one("SELECT id FROM partners WHERE code = ?", c)) return c;
    }
  }, "newCode");
  return {
    // Nhập lại đúng email và số điện thoại cũ thì nhận lại link cũ.
    join(d) {
      const e = email(d.email), p = phone(d.phone), old = run("SELECT * FROM partners WHERE email = ? OR phone = ?", e, p);
      if (old.length) {
        if (old.length === 1 && old[0].email === e && old[0].phone === p) return { code: old[0].code };
        throw new Refuse(409, "Email ho\u1EB7c s\u1ED1 \u0111i\u1EC7n tho\u1EA1i n\xE0y \u0111\xE3 c\xF3 link. B\u1EA1n nh\u1EADp \u0111\xFAng c\u1EA3 email v\xE0 s\u1ED1 \u0111i\u1EC7n tho\u1EA1i \u0111\xE3 d\xF9ng l\u1EA7n tr\u01B0\u1EDBc \u0111\u1EC3 l\u1EA5y l\u1EA1i link nh\xE9.");
      }
      const code = newCode();
      run("INSERT INTO partners (email, phone, code, created) VALUES (?, ?, ?, ?)", e, p, code, now());
      queue(one("SELECT id FROM partners WHERE code = ?", code).id, 0, "welcome");
      return { code };
    },
    // Mỗi người chỉ có một đơn. Tự giới thiệu chính mình thì không tính hoa hồng.
    order(d) {
      const name = String(d.name ?? "").trim().slice(0, 80), e = email(d.email), p = phone(d.phone);
      if (!name) throw new Refuse(400, "B\u1EA1n ch\u01B0a nh\u1EADp h\u1ECD t\xEAn.");
      if (one(`SELECT id FROM orders WHERE status != 'canceled' AND (email = ? OR phone = ?)`, e, p)) return { ok: true };
      let from = one("SELECT * FROM partners WHERE code = ?", String(d.ref ?? "").toUpperCase());
      if (from && (from.email === e || from.phone === p)) from = null;
      run("INSERT INTO orders (name, email, phone, partner, amount, commission, created) VALUES (?, ?, ?, ?, ?, ?, ?)", name, e, p, from?.id ?? null, PRICE, from ? Math.round(PRICE * RATE) : 0, now());
      if (from) queue(from.id, one("SELECT max(id) AS id FROM orders").id, "signup");
      return { ok: true };
    },
    report() {
      return {
        partners: run("SELECT * FROM partners ORDER BY id DESC"),
        orders: run("SELECT * FROM orders ORDER BY id DESC"),
        waiting: one("SELECT count(*) AS n FROM mails WHERE sent IS NULL").n
      };
    },
    setOrder(id, status) {
      if (!["pending", "paid", "canceled"].includes(status)) throw new Refuse(400, "Tr\u1EA1ng th\xE1i kh\xF4ng \u0111\xFAng.");
      const o = one("SELECT * FROM orders WHERE id = ?", id);
      if (!o) throw new Refuse(404, "Kh\xF4ng t\xECm th\u1EA5y \u0111\u01A1n.");
      if (o.payout) throw new Refuse(409, "Hoa h\u1ED3ng c\u1EE7a \u0111\u01A1n n\xE0y \u0111\xE3 tr\u1EA3 n\xEAn kh\xF4ng \u0111\u1ED5i \u0111\u01B0\u1EE3c n\u1EEFa.");
      if (o.status === "canceled" && status !== "canceled" && one(`SELECT id FROM orders WHERE status != 'canceled' AND id != ? AND (email = ? OR phone = ?)`, id, o.email, o.phone))
        throw new Refuse(409, "Ng\u01B0\u1EDDi n\xE0y \u0111\xE3 c\xF3 m\u1ED9t \u0111\u01A1n kh\xE1c.");
      run("UPDATE orders SET status = ? WHERE id = ?", status, id);
      if (status === "paid" && o.partner) queue(o.partner, id, "paid");
      if (status !== "paid") run(`DELETE FROM mails WHERE ord = ? AND kind = 'paid' AND sent IS NULL`, id);
    },
    // Chỉ đánh dấu đúng các đơn chủ app đang nhìn thấy, để đơn vừa tới không bị tính là đã trả.
    payout(partner, ids) {
      for (const id of ids) run(`UPDATE orders SET payout = ? WHERE id = ? AND partner = ? AND status = 'paid' AND payout IS NULL`, now(), id, partner);
    },
    waiting: /* @__PURE__ */ __name(() => run(`SELECT m.id, m.kind, p.email, p.code, o.commission FROM mails m JOIN partners p ON p.id = m.partner LEFT JOIN orders o ON o.id = m.ord WHERE m.sent IS NULL ORDER BY m.tries, m.id LIMIT 20`), "waiting"),
    failed: /* @__PURE__ */ __name((id) => run("UPDATE mails SET tries = tries + 1 WHERE id = ?", id), "failed"),
    sent: /* @__PURE__ */ __name((id) => run("UPDATE mails SET sent = ? WHERE id = ?", now(), id), "sent")
  };
}
__name(ledger, "ledger");
var vnd = /* @__PURE__ */ __name((n) => `${String(n).replace(/\B(?=(\d{3})+$)/g, ".")}\u0111`, "vnd");
function letter({ kind, code, commission, email: email2 }, site) {
  const link = `${site}/?ref=${code}`, end = `

Link c\u1EE7a b\u1EA1n: ${link}

C\u1EA3m \u01A1n b\u1EA1n,
DeepSPEAKING`;
  const [subject, text] = {
    welcome: ["Link chia s\u1EBB DeepSPEAKING c\u1EE7a b\u1EA1n", `Ch\xE0o b\u1EA1n,

Link ri\xEAng c\u1EE7a b\u1EA1n \u0111\xE3 s\u1EB5n s\xE0ng. Khi c\xF3 ng\u01B0\u1EDDi \u0111\u0103ng k\xFD kh\xF3a h\u1ECDc qua link n\xE0y v\xE0 thanh to\xE1n, b\u1EA1n nh\u1EADn 10% h\u1ECDc ph\xED, t\u1EE9c ${vnd(PRICE * RATE)} m\u1ED7i ng\u01B0\u1EDDi.`],
    signup: ["C\xF3 ng\u01B0\u1EDDi v\u1EEBa \u0111\u0103ng k\xFD qua link c\u1EE7a b\u1EA1n", `Ch\xE0o b\u1EA1n,

V\u1EEBa c\xF3 m\u1ED9t ng\u01B0\u1EDDi \u0111\u0103ng k\xFD kh\xF3a h\u1ECDc DeepSPEAKING qua link c\u1EE7a b\u1EA1n. Khi ng\u01B0\u1EDDi \u0111\xF3 thanh to\xE1n, b\u1EA1n nh\u1EADn ${vnd(commission)} hoa h\u1ED3ng.`],
    paid: [`B\u1EA1n c\xF3 ${vnd(commission)} hoa h\u1ED3ng`, `Ch\xE0o b\u1EA1n,

M\u1ED9t ng\u01B0\u1EDDi \u0111\u0103ng k\xFD qua link c\u1EE7a b\u1EA1n \u0111\xE3 thanh to\xE1n. B\u1EA1n nh\u1EADn ${vnd(commission)} hoa h\u1ED3ng, b\u1EB1ng 10% h\u1ECDc ph\xED. DeepSPEAKING s\u1EBD li\xEAn h\u1EC7 v\u1EDBi b\u1EA1n \u0111\u1EC3 chuy\u1EC3n ti\u1EC1n.`]
  }[kind];
  return { to: email2, subject, text: text + end };
}
__name(letter, "letter");

// worker/index.js
var json = /* @__PURE__ */ __name((d, status = 200) => Response.json(d, { status, headers: { "cache-control": "no-store" } }), "json");
var Book = class extends DurableObject {
  static {
    __name(this, "Book");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.book = ledger((q, ...v) => ctx.storage.sql.exec(q, ...v).toArray());
  }
  // Lỗi do người dùng nhập trả về dạng { status, message } để không mất mã lỗi khi qua RPC.
  call(name, ...a) {
    try {
      return { data: this.ctx.storage.transactionSync(() => this.book[name](...a)) ?? { ok: true } };
    } catch (e) {
      if (e instanceof Refuse) return { status: e.status, message: e.message };
      throw e;
    }
  }
  // Thư nào gửi không được thì nằm lại, chủ app bấm gửi lại trong báo cáo. Mỗi lúc chỉ một lượt gửi.
  mail(site) {
    if (!this.env.MAIL_URL) return { error: "Ch\u01B0a n\u1ED1i h\u1ED9p th\u01B0 g\u1EEDi email." };
    return this.sending ??= this.#mail(site).finally(() => {
      this.sending = null;
    });
  }
  async #mail(site) {
    let bad = 0;
    for (let m; bad < 3 && (m = this.book.waiting()[0]); ) {
      try {
        const r = await fetch(this.env.MAIL_URL, { method: "POST", body: JSON.stringify(letter(m, site)), signal: AbortSignal.timeout(2e4) });
        if (!r.ok || !(await r.json()).ok) throw new Error(`HTTP ${r.status}`);
        this.book.sent(m.id);
      } catch (e) {
        console.error("email", m.id, e.message);
        this.book.failed(m.id);
        bad++;
      }
    }
    return bad ? { error: "C\xF3 email ch\u01B0a g\u1EEDi \u0111\u01B0\u1EE3c. B\u1EA1n th\u1EED l\u1EA1i sau nh\xE9." } : { ok: true };
  }
};
async function same(a, b) {
  const h = /* @__PURE__ */ __name((s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)), "h");
  return crypto.subtle.timingSafeEqual(await h(a), await h(b));
}
__name(same, "same");
var worker_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname, post = req.method === "POST";
    const book = env.BOOK.get(env.BOOK.idFromName("main"));
    const ask = /* @__PURE__ */ __name(async (name, ...a) => {
      const r = await book.call(name, ...a);
      return r.message ? json({ error: r.message }, r.status) : json(r.data);
    }, "ask");
    const mail = /* @__PURE__ */ __name(() => ctx.waitUntil(book.mail(url.origin)), "mail");
    try {
      if (path === "/api/status") return json({ live: true, mail: !!env.MAIL_URL });
      const { success } = await env.LIMIT.limit({ key: `${path.startsWith("/api/admin/") ? "admin" : "public"}:${req.headers.get("cf-connecting-ip")}` });
      const admin = path.startsWith("/api/admin/");
      if (admin) {
        if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12) return json({ error: "Ch\u01B0a \u0111\u1EB7t m\u1EADt kh\u1EA9u qu\u1EA3n l\xFD (ADMIN_KEY, \xEDt nh\u1EA5t 12 k\xFD t\u1EF1) trong Cloudflare." }, 503);
        const ok = await same((req.headers.get("authorization") || "").replace(/^Bearer /, ""), env.ADMIN_KEY);
        if (!ok) return success ? json({ error: "M\u1EADt kh\u1EA9u ch\u01B0a \u0111\xFAng." }, 401) : json({ error: "Th\u1EED qu\xE1 nhi\u1EC1u l\u1EA7n. B\u1EA1n \u0111\u1EE3i m\u1ED9t ph\xFAt nh\xE9." }, 429);
        if (path === "/api/admin/report" && req.method === "GET") return ask("report");
      } else if (!success) return json({ error: "B\u1EA1n g\u1EEDi h\u01A1i nhanh. \u0110\u1EE3i m\u1ED9t ph\xFAt r\u1ED3i th\u1EED l\u1EA1i nh\xE9." }, 429);
      if (!post) return json({ error: "Kh\xF4ng c\xF3 trang n\xE0y." }, 404);
      if (!req.headers.get("content-type")?.startsWith("application/json") || +req.headers.get("content-length") > 5e3) return json({ error: "Y\xEAu c\u1EA7u kh\xF4ng \u0111\xFAng." }, 400);
      const d = await req.json().catch(() => null);
      if (!d || typeof d !== "object") return json({ error: "Y\xEAu c\u1EA7u kh\xF4ng \u0111\xFAng." }, 400);
      const m = path.match(/^\/api\/admin\/(orders|partners)\/(\d{1,9})$/);
      let r;
      if (path === "/api/partners") r = await ask("join", { email: d.email, phone: d.phone });
      else if (path === "/api/orders") r = await ask("order", { name: d.name, email: d.email, phone: d.phone, ref: d.ref });
      else if (m?.[1] === "orders") r = await ask("setOrder", +m[2], String(d.status));
      else if (m) r = await ask("payout", +m[2], (Array.isArray(d.orders) ? d.orders : []).filter(Number.isInteger).slice(0, 500));
      else if (path === "/api/admin/mails") {
        const x = await book.mail(url.origin);
        return json(x, x.error ? 502 : 200);
      } else return json({ error: "Kh\xF4ng c\xF3 trang n\xE0y." }, 404);
      if (r.ok) mail();
      return r;
    } catch (e) {
      console.error(e);
      return json({ error: "M\xE1y ch\u1EE7 \u0111ang b\u1EADn. B\u1EA1n th\u1EED l\u1EA1i sau \xEDt ph\xFAt nh\xE9." }, 500);
    }
  }
};

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-7rchZj/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-7rchZj/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Book,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
