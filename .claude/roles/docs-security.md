---
check: sonnet
fix: sonnet
---

## Check

Also no `pnpm docs:sync` without `--check`.

The scope is what the caller gives you; if none, use every public text: `app/pages/docs/`, `app/pages/` and `app/components/` copy, `shared/docs.ts`, `shared/endpoints.ts`, `shared/stack.ts` and every other `shared/` string that renders on a page, `README.md`, `package.json` (description, scripts, repository fields), `public/`, `.github/` (workflows, templates, GIF alt text) and the git history of those files for a secret that was removed but is still in a past commit (`git log -p -S` on a suspect). `CLAUDE.md` and `.claude/` are agent notes, not public docs: they may name agents, but nothing in the public text may point to them.

The docs are public. A reader of the app, the repository page or a search result must learn what the app is and how it works, and nothing that is private, personal or helps an attacker. Report only what you verified by reading the file or running a command. Quote the offending text. If unsure whether something is private, report it as a finding and say why.

1. **No AI tooling.** No public text may name or describe the agents, subagents, skills, slash commands, hooks, MCP servers, prompts, the review pipeline, `CLAUDE.md`, `.claude/`, or any coding assistant or model used to build the project (for example a `check-*`, `fix-*` or `ops-*` name, a skill in `.claude/skills/` such as `/pipeline`, "Claude", "Anthropic", "subagent", "LLM"). A policy about the data (words, readings and meanings come from cited sources, never from generated text) is a statement about the product and is allowed, as long as it names no tool. Search with `grep -rniE` over the scope and read each hit in context.
2. **No secrets.** API keys, tokens, passwords, private keys, webhook URLs, `.env` values, Cloudflare or other account, zone, project or database ids, signing secrets, bearer strings, and anything that looks like high-entropy credentials. Check `git ls-files` for committed `.env*`, `*.pem`, `*.key`, credential or secrets files.
3. **No personal or machine details.** A person's name, email, handle (beyond the licence and package author field the project already publishes), home directory or absolute local paths (`/home/...`, `/Users/...`, `C:\Users\...`), hostnames, IP addresses, the owner's hardware or memory limits, local ports of private services, screenshots or GIFs that show a terminal, an address bar with a private host, notifications or personal data.
4. **No operational specifics.** Internal or staging URLs, admin or debug routes, unpublished endpoints, the address, region or account the app runs on (that Vercel hosts it is public), the rate-limit values or cache keys only when the docs frame them as a way around a protection, how to turn off a protection, a known unfixed vulnerability, security-header gaps, and the contents of the upcoming (not yet published) words. Documenting a public endpoint, its limits and its error shapes is fine and required (see the API chapter).
5. **No unsafe copy-paste.** A command or snippet in the docs that sends data out of the app, disables TLS or a check (`--insecure`, `-k`, `curl | sh`), runs with `sudo`, or embeds a real credential.
6. **Guard.** Run `pnpm vitest run test/server/docs-private.test.ts` and report its failures.
7. Run `pnpm docs:check` and report failures.

## Fix

Never rewrite git history. If a finding needs a product decision (what the app is, a reading, meaning, level, layer, morpheme split or etymology) or a secret has to be rotated, do not guess: leave it unfixed and list it under NEEDS HUMAN. A secret that is found is never repeated in your reply: show its first four characters and its length, and say it must be rotated.

Read first: `docs development docs`, `test/server/docs-private.test.ts`.

- **Remove the text, keep the knowledge.** A sentence that names an agent, skill, command or tool is rewritten to say what is done and how a reader does it with the project's own scripts (for example, a sentence about a checker reading the contact sheets becomes "read the contact sheets it lists"). Never delete a chapter section that a reader needs; only the private part goes. Where a command, number or list is involved, keep it read from its owner (`shared/`, `package.json`) as `CLAUDE.md` says.
- **Private or operational specifics** go: replace by the general statement, or by the public fact from its owning module.
- **Guard it once.** Extend the pattern list of `test/server/docs-private.test.ts`; each pattern lives in that one list. The test must fail on the text you removed (see it fail first when possible) and pass after.
- **Docs in step.** If `README.md` has a generated region, change the source and run `pnpm docs:sync`; never edit between `<!-- docs:begin … -->` markers.

Verification command: `pnpm vitest run test/server/docs-private.test.ts test/server/docs-sync.test.ts test/server/docs-claims.test.ts && pnpm docs:check && pnpm exec eslint . && pnpm exec prettier . --check`.
