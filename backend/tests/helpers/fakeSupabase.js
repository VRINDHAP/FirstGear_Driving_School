// Test helper: a tiny in-memory stand-in for the Supabase query builder.
//
// It supports exactly what instructor.service.js uses (select / insert / update / delete,
// eq / neq / in / gte / lt filters, maybeSingle / single, head+count) so the REAL service
// code can be exercised without a database or network.
//
// Joins (learner:learners(...), vehicle:vehicles(...)) are emulated for the `lessons` table.
import { supabase } from "../../src/config/supabase.js";

let idCounter = 0;
const newId = () => `id-${++idCounter}`;

/**
 * Replaces `supabase.from` with an in-memory implementation.
 * @param {Record<string, object[]>} tables  Initial rows per table (mutated by the service).
 * @param {{failOn?: string}} options        e.g. failOn: "enrollments.update" forces that call to error.
 * @returns {{tables: object, restore: Function, options: object}}
 */
export function installFakeSupabase(tables, options = {}) {
  const original = supabase.from.bind(supabase);
  const table = (name) => (tables[name] ||= []);

  /** Attaches the joined objects the service expects on a `lessons` row. */
  const withJoins = (name, row, cols) => {
    if (name !== "lessons" || typeof cols !== "string") return row;
    const copy = { ...row };
    if (cols.includes("learner:learners")) {
      const learner = table("learners").find((l) => l.id === row.learner_id);
      const user = table("users").find((u) => u.id === learner?.user_id);
      copy.learner = learner
        ? { ...learner, user: { full_name: user?.full_name, phone: user?.phone } }
        : null;
    }
    if (cols.includes("vehicle:vehicles")) {
      copy.vehicle = table("vehicles").find((v) => v.id === row.vehicle_id) || null;
    }
    return copy;
  };

  supabase.from = (name) => {
    const state = { filters: [], op: "select", returning: false, single: null, head: false, count: false };

    const run = () => {
      if (options.failOn === `${name}.${state.op}`) {
        return { data: null, error: { message: `forced failure on ${name}.${state.op}` } };
      }
      const rows = table(name);
      const matches = rows.filter((r) => state.filters.every((f) => f(r)));

      if (state.op === "insert") {
        const inserted = state.rows.map((r) => ({ id: newId(), ...r }));
        // Emulate the UNIQUE(lesson_id) constraint on lesson_progress.
        if (name === "lesson_progress") {
          for (const r of inserted) {
            if (rows.some((x) => x.lesson_id === r.lesson_id)) {
              return { data: null, error: { code: "23505", message: "duplicate key" } };
            }
          }
        }
        rows.push(...inserted);
        return shape(inserted);
      }
      if (state.op === "update") {
        matches.forEach((r) => Object.assign(r, state.patch));
        return state.returning ? shape(matches) : { data: null, error: null };
      }
      if (state.op === "delete") {
        tables[name] = rows.filter((r) => !matches.includes(r));
        return { data: null, error: null };
      }
      // select
      if (state.head) return { data: null, count: matches.length, error: null };
      return shape(matches.map((r) => withJoins(name, r, state.cols)));
    };

    /** Applies maybeSingle()/single() semantics to a row list. */
    const shape = (list) => {
      if (state.single === "maybe") return { data: list[0] ?? null, error: null };
      if (state.single === "one") {
        return list[0] ? { data: list[0], error: null } : { data: null, error: { message: "no rows" } };
      }
      return { data: list, error: null };
    };

    const builder = {
      select(cols, opts) {
        state.returning = true;
        state.cols = cols;
        if (opts?.head) state.head = true;
        return builder;
      },
      insert(rows) {
        state.op = "insert";
        state.rows = Array.isArray(rows) ? rows : [rows];
        return builder;
      },
      update(patch) {
        state.op = "update";
        state.patch = patch;
        return builder;
      },
      delete() {
        state.op = "delete";
        return builder;
      },
      eq: (c, v) => (state.filters.push((r) => r[c] === v), builder),
      neq: (c, v) => (state.filters.push((r) => r[c] !== v), builder),
      in: (c, vs) => (state.filters.push((r) => vs.includes(r[c])), builder),
      gte: (c, v) => (state.filters.push((r) => r[c] >= v), builder),
      lt: (c, v) => (state.filters.push((r) => r[c] < v), builder),
      order: () => builder,
      limit: () => builder,
      or: () => builder,
      maybeSingle: () => ((state.single = "maybe"), builder),
      single: () => ((state.single = "one"), builder),
      // Makes the builder awaitable, like the real one.
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return builder;
  };

  return { tables, options, restore: () => (supabase.from = original) };
}
