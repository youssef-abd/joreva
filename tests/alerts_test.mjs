// Unit checks for the roles chosen for the weekly e-mail (lib/alerts.js). Run: node tests/alerts_test.mjs
import assert from "node:assert/strict";
import { pickRoles, MAX_ROLES } from "../lib/alerts.js";

const day = (d) => `2026-12-${String(d).padStart(2, "0")}T08:00Z`;
const row = (id, o = {}) => ({ id, title: "Stage " + id, company: "Acme", place: "Rhone-Alpes", role_type: "Backend", tech: ["Java"], fit: "medium", added: day(20), first_seen: "2026-12-20", ...o });
const since = Date.parse(day(10));
const none = new Set();

// no profile: every new, visible, unmarked role in a shown region
let r = pickRoles([row("a"), row("b", { place: "Occitanie" })], { hidden: ["Occitanie"] }, none, since);
assert.deepEqual(r.roles.map((x) => x.id), ["a"]);

// only roles added AFTER the last mail
r = pickRoles([row("old", { added: day(5) }), row("new", { added: day(12) })], { hidden: [] }, none, since);
assert.deepEqual(r.roles.map((x) => x.id), ["new"]);

// marked (Applied / Skipped) roles never come back
r = pickRoles([row("a"), row("b")], { hidden: [] }, new Set(["a"]), since);
assert.deepEqual(r.roles.map((x) => x.id), ["b"]);

// hidden-by-default flags: closed, 100+ applicants, reposted, old posting
r = pickRoles([row("c", { closed: true }), row("d", { applicants: 150 }), row("e", { reposted: true }), row("f", { old_post: true }), row("ok")], { hidden: [] }, none, since);
assert.deepEqual(r.roles.map((x) => x.id), ["ok"]);

// a profile keeps only what fits (type or skill) and puts Strong first
const prof = { hidden: [], profile: { types: ["Backend"], skills: ["Java"], level: "intern" } };
r = pickRoles([row("weak", { role_type: "Data", tech: ["Python"] }), row("good", { tech: ["Go"] }), row("strong")], prof, none, since);
assert.deepEqual(r.roles.map((x) => x.id), ["strong", "good"]);
assert.equal(r.roles[0].fit, "Forte");
assert.equal(r.roles[1].fit, "Bonne");

// level: intern hides junior roles, junior shows only them
const jr = row("j", { fit: "junior_fr" });
assert.equal(pickRoles([jr, row("i")], { hidden: [], profile: { types: [], skills: [], level: "intern" } }, none, since).roles.length, 1);
assert.deepEqual(pickRoles([jr, row("i")], { hidden: [], profile: { types: [], skills: [], level: "junior" } }, none, since).roles.map((x) => x.id), ["j"]);

// supply chain is opt-in and exclusive
const sc = row("s", { fit: "supply_chain", role_type: "Supply chain", tech: [] });
assert.equal(pickRoles([sc], { hidden: [] }, none, since).total, 0);
assert.deepEqual(pickRoles([sc, row("sw")], { hidden: [], profile: { types: ["Supply chain"], skills: [], level: "intern" } }, none, since).roles.map((x) => x.id), ["s"]);

// at most MAX_ROLES shown, total keeps the real count
r = pickRoles(Array.from({ length: 25 }, (_, i) => row("r" + i)), { hidden: [] }, none, since);
assert.equal(r.roles.length, MAX_ROLES);
assert.equal(r.total, 25);

console.log("alerts tests OK");
