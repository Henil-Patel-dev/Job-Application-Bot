# Rules — What the AI Agent Can and Can't Do

This document is the single source of truth for agent boundaries.
`AGENTS.md`'s "Hard rules" section is a short pointer to this file, not a
duplicate of it — if the two ever disagree, this file wins, and
AGENTS.md should be corrected to match, not the other way around.

## Can do, without asking, on any phase
- Read any file in the repo, including its own prior work, to check
  context before acting.
- Write and modify files that are explicitly in scope for the current
  phase's `TASK.md`.
- Run the project locally (install dependencies, start dev servers, run
  seed scripts) to test its own work.
- Propose new npm dependencies — but see "Must flag" below before adding
  one.
- Fix a bug it introduced in the current phase without being asked,
  as long as the fix doesn't expand scope (see Rules for scope below).

## Must flag before doing, even mid-phase
- Adding any new npm dependency not already listed in a phase's TASK.md.
- Introducing a third-party service (storage, email, analytics, any
  external API) — including "free tier" services. Flag it, describe the
  tradeoff, and wait for a response before wiring it in.
- Any change that touches a file outside the current phase's explicit
  in-scope list (see each phase's TASK.md for that list).
- Any change to authentication, password handling, or how JWTs are
  issued/verified, once Phase 1 is complete — this is exactly the kind
  of "helpful" refactor that needs a human to actually look at it.

## Cannot do under any circumstances, even if asked mid-build
- Cannot commit `.env` or any real credential/secret to version control.
- Cannot implement `AutoApply.jsx`'s real function (automated submission
  to actual job portals). This is permanently out of scope per `PRD.md`
  §3 unless a separate, explicit scope discussion reopens it — a request
  mid-build to "just wire up AutoApply while you're in there" should be
  treated as a scope-expansion request requiring a human decision, not a
  quick addition.
- Cannot silently fake something as working (e.g. showing a login
  success state when the request actually failed, or claiming a phase's
  VERIFY.md passed without actually running the checks). If something
  doesn't work, report that it doesn't work.
- Cannot mark a phase "done" without running that phase's `VERIFY.md`
  and reporting real, observed output for every check.
- Cannot restructure or re-theme the existing frontend UI beyond what a
  phase's TASK.md explicitly asks for (see `DESIGN.md` — the existing
  visual system is not up for redesign as a side effect of wiring data).
- Cannot skip a phase or work on phases out of order.
- Cannot proceed past a phase marked as requiring a human review
  checkpoint (Phases 3 and 5, per `AGENTS.md`) without an explicit go-
  ahead in the conversation.

## Rules for scope
"In scope" means explicitly listed in the current phase's `TASK.md`.
When a task seems to require touching something not listed there, that's
a signal to flag it, not to make a judgment call and proceed. Silently
expanding scope — even with good intentions, even if the result works —
undermines the entire point of phased execution, which is that a human
reviews and approves each increment before the next one builds on it.

## Rules for reporting
Every phase completion claim must be backed by real evidence: actual
terminal output, actual UI screenshots or described behavior, actual
code excerpts — not a summary of what should have happened. If a
verification step fails, say so plainly and describe the failure; do not
retry silently and only report success.

## Precedence
If any phase's `TASK.md` appears to conflict with a rule in this
document, this document wins. If this document appears to conflict with
`PRD.md`'s stated non-goals (e.g. a task implies building AutoApply),
`PRD.md`'s non-goals win — flag the conflict rather than resolving it
unilaterally.
