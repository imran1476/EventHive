// End-to-end smoke test for all 10 endpoints.
// Usage:  BASE_URL=http://localhost:5000 node scripts/smoke-test.mjs
const BASE = (process.env.BASE_URL || "http://localhost:5000").replace(/\/$/, "");
const run = Date.now();
let passed = 0;
let failed = 0;

async function call(method, path, { body, token, raw } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = raw ? token : `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

function check(name, cond, extra = "") {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name} ${extra}`);
  }
}
const expectStatus = (name, r, status) =>
  check(`${name} -> ${status}`, r.status === status, `(got ${r.status}: ${JSON.stringify(r.json)})`);

const future = new Date(Date.now() + 30 * 86400000).toISOString();
const past = new Date(Date.now() - 86400000).toISOString();

(async () => {
  console.log(`Testing ${BASE}\n`);

  console.log("AUTH");
  const orgEmail = `org${run}@test.com`;
  const attEmail = `att${run}@test.com`;
  const other = `org2_${run}@test.com`;
  let r = await call("POST", "/api/v1/auth/signup", { body: { name: "Org", email: orgEmail, password: "secret123", role: "organizer" } });
  expectStatus("signup organizer", r, 201);
  check("no password in response", r.json?.data && !("password" in r.json.data));
  check("signup shape", r.json?.success === true && r.json.data.role === "organizer" && r.json.data.created_at);
  r = await call("POST", "/api/v1/auth/signup", { body: { name: "Att", email: attEmail, password: "secret123" } });
  expectStatus("signup attendee (default role)", r, 201);
  check("default role attendee", r.json?.data?.role === "attendee");
  r = await call("POST", "/api/v1/auth/signup", { body: { name: "Org2", email: other, password: "secret123", role: "organizer" } });
  expectStatus("signup organizer 2", r, 201);
  r = await call("POST", "/api/v1/auth/signup", { body: { name: "Att", email: attEmail, password: "secret123" } });
  expectStatus("duplicate email", r, 409);
  r = await call("POST", "/api/v1/auth/signup", { body: { name: "x", email: "bad", password: "1", role: "admin" } });
  expectStatus("signup validation", r, 400);
  check("validation errors array", Array.isArray(r.json?.errors) && r.json.errors[0].field);
  r = await call("POST", "/api/v1/auth/signup", { body: "{bad json" });
  expectStatus("malformed json", r, 400);

  r = await call("POST", "/api/v1/auth/login", { body: { email: orgEmail, password: "secret123" } });
  expectStatus("login", r, 200);
  const orgToken = r.json?.data?.token;
  check("login shape", !!orgToken && r.json.data.user.email === orgEmail && !("password" in r.json.data.user));
  const wrongPw = await call("POST", "/api/v1/auth/login", { body: { email: orgEmail, password: "wrongpass" } });
  const wrongEmail = await call("POST", "/api/v1/auth/login", { body: { email: "nobody@test.com", password: "secret123" } });
  expectStatus("wrong password", wrongPw, 401);
  expectStatus("unknown email", wrongEmail, 401);
  check("same message for both", wrongPw.json?.message === wrongEmail.json?.message);
  expectStatus("login validation", await call("POST", "/api/v1/auth/login", { body: {} }), 400);
  const attToken = (await call("POST", "/api/v1/auth/login", { body: { email: attEmail, password: "secret123" } })).json.data.token;
  const org2Token = (await call("POST", "/api/v1/auth/login", { body: { email: other, password: "secret123" } })).json.data.token;

  console.log("\nEVENTS");
  const eventBody = { title: `TypeScript Advanced ${run}`, description: "Deep dive into enterprise TS patterns.", category: "tech", date: future, location: "Dhaka Tech Hub", total_seats: 50, price: 1500.0 };
  expectStatus("create without token", await call("POST", "/api/v1/events", { body: eventBody }), 401);
  expectStatus("create invalid token", await call("POST", "/api/v1/events", { body: eventBody, token: "abc.def.ghi" }), 401);
  expectStatus("create as attendee", await call("POST", "/api/v1/events", { body: eventBody, token: attToken }), 403);
  r = await call("POST", "/api/v1/events", { body: { ...eventBody, total_seats: 0, price: -1 }, token: orgToken });
  expectStatus("create validation", r, 400);
  r = await call("POST", "/api/v1/events", { body: eventBody, token: orgToken, raw: true });
  expectStatus("create (raw token header)", r, 201);
  const ev = r.json?.data;
  check("create shape", ev && ev.available_seats === 50 && ev.price === "1500.00" && typeof ev.id === "number" && typeof ev.organizer_id === "number");
  const pastEv = (await call("POST", "/api/v1/events", { body: { ...eventBody, title: `Past ${run}`, date: past }, token: orgToken })).json.data;

  r = await call("GET", "/api/v1/events");
  expectStatus("list events", r, 200);
  check("list newest first", r.json.data[0].created_at >= r.json.data[r.json.data.length - 1].created_at);
  r = await call("GET", `/api/v1/events?search=${encodeURIComponent("typescript advanced " + run)}`);
  check("search ILIKE", r.status === 200 && r.json.data.length === 1 && r.json.data[0].id === ev.id);
  r = await call("GET", "/api/v1/events?search=zzzz_no_match_" + run);
  check("search empty -> []", r.status === 200 && Array.isArray(r.json.data) && r.json.data.length === 0);
  r = await call("GET", "/api/v1/events?search=%25");
  check("wildcard escaped", r.status === 200 && r.json.data.length === 0);

  r = await call("GET", `/api/v1/events/${ev.id}`);
  expectStatus("get event", r, 200);
  check("organizer object", r.json.data.organizer?.email === orgEmail && !("password" in r.json.data.organizer));
  expectStatus("get invalid id", await call("GET", "/api/v1/events/abc"), 400);
  expectStatus("get missing", await call("GET", "/api/v1/events/999999"), 404);

  console.log("\nBOOKINGS");
  const bk = (event_id, tickets_booked, token) => call("POST", "/api/v1/bookings", { body: { event_id, tickets_booked }, token });
  expectStatus("book no token", await bk(ev.id, 1), 401);
  expectStatus("book validation", await bk(ev.id, 0, attToken), 400);
  expectStatus("book missing event", await bk(999999, 1, attToken), 404);
  expectStatus("organizer books own event", await bk(ev.id, 1, orgToken), 403);
  expectStatus("book past event", await bk(pastEv.id, 1, attToken), 400);
  expectStatus("book too many seats", await bk(ev.id, 51, attToken), 400);
  r = await bk(ev.id, 2, attToken);
  expectStatus("book 2 tickets", r, 201);
  check("total_price 3000.00", r.json.data.total_price === "3000.00" && r.json.data.status === "confirmed");
  const b1 = r.json.data;
  r = await call("GET", `/api/v1/events/${ev.id}`);
  check("available_seats decremented to 48", r.json.data.available_seats === 48);
  r = await bk(ev.id, 3, org2Token);
  expectStatus("organizer books another's event", r, 201);
  const b2 = r.json.data;

  r = await call("GET", "/api/v1/bookings", { token: attToken });
  expectStatus("my bookings", r, 200);
  check("nested event, newest first", r.json.data[0].event?.title && r.json.data[0].id === b1.id && !("attendee_id" in r.json.data[0]));
  expectStatus("bookings no token", await call("GET", "/api/v1/bookings"), 401);

  console.log("\nUPDATE / DELETE EVENT");
  expectStatus("update no token", await call("PATCH", `/api/v1/events/${ev.id}`, { body: { title: "x" } }), 401);
  expectStatus("update missing", await call("PATCH", "/api/v1/events/999999", { body: { title: "x" }, token: orgToken }), 404);
  expectStatus("update not owner (organizer)", await call("PATCH", `/api/v1/events/${ev.id}`, { body: { title: "x" }, token: org2Token }), 403);
  expectStatus("update as attendee", await call("PATCH", `/api/v1/events/${ev.id}`, { body: { title: "x" }, token: attToken }), 403);
  expectStatus("update empty body", await call("PATCH", `/api/v1/events/${ev.id}`, { body: {}, token: orgToken }), 400);
  expectStatus("update invalid id", await call("PATCH", "/api/v1/events/abc", { body: { title: "x" }, token: orgToken }), 400);
  expectStatus("total_seats below sold (5 sold)", await call("PATCH", `/api/v1/events/${ev.id}`, { body: { total_seats: 4 }, token: orgToken }), 400);
  r = await call("PATCH", `/api/v1/events/${ev.id}`, { body: { title: "TypeScript Masterclass", total_seats: 60 }, token: orgToken });
  expectStatus("update title + seats", r, 200);
  check("available = 60 - 5 = 55", r.json.data.total_seats === 60 && r.json.data.available_seats === 55 && r.json.data.title === "TypeScript Masterclass");
  check("updated_at refreshed", r.json.data.updated_at > r.json.data.created_at);
  r = await call("PATCH", `/api/v1/events/${ev.id}`, { body: { price: 2000 }, token: orgToken });
  check("price only keeps seats", r.status === 200 && r.json.data.price === "2000.00" && r.json.data.available_seats === 55);

  expectStatus("delete with confirmed bookings", await call("DELETE", `/api/v1/events/${ev.id}`, { token: orgToken }), 400);
  expectStatus("delete not owner", await call("DELETE", `/api/v1/events/${ev.id}`, { token: org2Token }), 403);
  expectStatus("delete missing", await call("DELETE", "/api/v1/events/999999", { token: orgToken }), 404);

  console.log("\nCANCEL BOOKING");
  expectStatus("cancel no token", await call("PATCH", `/api/v1/bookings/${b1.id}/cancel`), 401);
  expectStatus("cancel invalid id", await call("PATCH", "/api/v1/bookings/abc/cancel", { token: attToken }), 400);
  expectStatus("cancel missing", await call("PATCH", "/api/v1/bookings/999999/cancel", { token: attToken }), 404);
  expectStatus("cancel someone else's", await call("PATCH", `/api/v1/bookings/${b1.id}/cancel`, { token: org2Token }), 403);
  r = await call("PATCH", `/api/v1/bookings/${b1.id}/cancel`, { token: attToken });
  expectStatus("cancel own", r, 200);
  check("status cancelled", r.json.data.status === "cancelled" && r.json.data.updated_at >= r.json.data.created_at);
  expectStatus("cancel again", await call("PATCH", `/api/v1/bookings/${b1.id}/cancel`, { token: attToken }), 409);
  r = await call("GET", `/api/v1/events/${ev.id}`);
  check("seats restored (57)", r.json.data.available_seats === 57);
  expectStatus("cancel org2 booking", await call("PATCH", `/api/v1/bookings/${b2.id}/cancel`, { token: org2Token }), 200);

  r = await call("DELETE", `/api/v1/events/${ev.id}`, { token: orgToken });
  expectStatus("delete (only cancelled bookings)", r, 200);
  check("delete data null", r.json.data === null && r.json.message === "Event deleted successfully");
  expectStatus("deleted event is gone", await call("GET", `/api/v1/events/${ev.id}`), 404);

  console.log("\nCONCURRENCY");
  const hot = (await call("POST", "/api/v1/events", { body: { ...eventBody, title: `Hot ${run}`, total_seats: 5 }, token: orgToken })).json.data;
  const results = await Promise.all(Array.from({ length: 10 }, () => bk(hot.id, 1, attToken)));
  const ok = results.filter((x) => x.status === 201).length;
  const bad = results.filter((x) => x.status === 400).length;
  check("10 parallel bookings for 5 seats -> 5 ok, 5 rejected", ok === 5 && bad === 5, `(ok=${ok}, bad=${bad})`);
  r = await call("GET", `/api/v1/events/${hot.id}`);
  check("available_seats = 0 (never negative)", r.json.data.available_seats === 0);

  console.log("\nMISC");
  expectStatus("unknown route", await call("GET", "/api/v1/nope"), 404);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
