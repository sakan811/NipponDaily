# shared/

- Modules named in `server-only.ts` read every entry, future days included: `app/` must never import them. A new `shared/` module that reaches `data/words` must be added to that list (`test/server/server-only-modules.test.ts` fails otherwise).
- Facts live here; see root rule 5. `docs.ts` is the chapter list and `count.ts` holds `countWord()`.
