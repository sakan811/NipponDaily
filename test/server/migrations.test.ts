import { describe, expect, it } from "vitest";
import { read, walk } from "../helpers/repo";

/**
 * The study database holds a reader's own answers, and its REST API is open to
 * the internet: a table without row level security, or a function anyone may
 * run, would show them. Reads the migrations as text, in the order they run.
 */

const files = walk("supabase/migrations", [".sql"]).sort();
const sql = files
  .map(read)
  .join("\n")
  .replace(/--.*$/gm, "")
  .replace(/\s+/g, " ");

/** The types of a parameter list, without the names and the defaults. */
const types = (list: string): string =>
  list
    .split(",")
    .map((p) =>
      p
        .trim()
        .replace(/ default .*$/, "")
        .replace(/^\w+ /, ""),
    )
    .join(", ");

const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map(
  (m) => m[1]!,
);
const dropped = new Set(
  [...sql.matchAll(/drop function public\.(\w+\([^)]*\))/g)].map((m) => m[1]!),
);
const functions = [
  ...sql.matchAll(
    /create (?:or replace )?function public\.(\w+)\(((?:[^()]|\(\))*)\)(.*?) as \$\$/g,
  ),
].map((m) => ({ id: `${m[1]}(${types(m[2]!)})`, name: m[1]!, head: m[3]! }));
const live = functions.filter((f) => !dropped.has(f.id));

describe("the database migrations", () => {
  it("are named by the time they were made, each once", () => {
    const stamps = files.map((f) => /\/(\d{14})_[a-z_]+\.sql$/.exec(f)?.[1]);
    expect(stamps).not.toContain(undefined);
    expect(new Set(stamps).size).toBe(files.length);
  });

  it("reads every table and function", () => {
    expect(tables.length).toBe(sql.match(/create table/g)!.length);
    expect(functions.length).toBe(
      sql.match(/create (?:or replace )?function/g)!.length,
    );
  });

  it.each(tables)("%s is closed to every key but the server's", (table) => {
    expect(sql).toContain(
      `alter table public.${table} enable row level security`,
    );
    expect(sql).toMatch(
      new RegExp(
        `revoke all on [^;]*public\\.${table}\\b[^;]* from public, anon, authenticated;`,
      ),
    );
  });

  it.each(live)("$id runs for the server's key alone", ({ id, head }) => {
    expect(head).toContain("set search_path = ''");
    expect(head).not.toContain("security definer");
    expect(sql).toContain(
      `revoke all on function public.${id} from public, anon, authenticated;`,
    );
    expect(sql).toContain(
      `grant execute on function public.${id} to service_role;`,
    );
  });

  it("grant nothing to anyone else", () => {
    for (const [grant] of sql.matchAll(/\bgrant [^;]*;/g))
      expect(grant).toMatch(/ to service_role;$/);
  });

  it("make every function the server asks for", () => {
    const store = read("server/utils/review-store.ts");
    const asked = [
      ...store.matchAll(
        /"((?:deck_)?(?:review|practice)_(?:state|progress)|record_\w+)"|rpc\/(\w+)/g,
      ),
    ].map((m) => (m[1] ?? m[2])!);
    expect(asked.length).toBeGreaterThan(5);
    const names = live.map((f) => f.name);
    for (const name of asked) expect(names).toContain(name);
  });
});
