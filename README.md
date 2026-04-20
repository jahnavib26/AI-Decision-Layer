# alfred_ decision layer

**Live demo:** https://ai-decision-layer.vercel.app  
**Repo:** https://github.com/jahnavib26/AI-Decision-Layer

## What this is

The challenge was to build the layer that decides *how* alfred_ should handle an action — silently execute, notify after, ask for confirmation, ask a clarifying question, or refuse entirely.

The interesting part isn't the five options. It's that this can't be a simple classifier on the latest message. "Yep, send it" is completely different if the user said "hold off until legal reviews it" three messages ago. The system has to read the room.

## How I built it

There are two stages and I kept them deliberately separate.

The first stage runs entirely in code before Claude is ever called. It figures out the facts — what kind of action is this, is it reversible, is it bulk, did the user place a hold earlier in the conversation, are the key parameters actually resolved. Things like "delete all emails" hitting a policy block never reach the LLM at all. That felt right to me — if something should always be refused, that shouldn't depend on how well the prompt is followed that day.

The second stage is Claude. It gets everything the code computed plus the full conversation history and makes the actual judgment call. The things I needed the model for are the things code genuinely can't handle — like whether a vague confirmation is referring to a draft that was put on hold, or whether the user actually meant to lift that hold. The prompt is explicit that the latest message is not the whole story and rule #1 is don't treat it in isolation.

If Claude times out or returns something that can't be parsed, the system defaults to "confirm before executing." Never silent execution on a failure. That asymmetry felt like the only defensible default.

## Stack

- Next.js (App Router) — frontend and API routes in one repo
- React + TypeScript — UI
- Tailwind — styling
- Anthropic SDK — Claude Sonnet for the decision call
- Supabase — persists every pipeline run (optional, app works without it)
- Vercel — deployment

## The scenarios

I tried to pick scenarios that actually stress the system rather than just demonstrate it working.

The easy ones (reminder, recurring calendar block) are there to show the system doesn't over-confirm everything — it should just do simple things.

The ambiguous ones are the more interesting cases. The "Yep, send it" after a legal hold is the one from the prompt — a naive system reads the latest message and sends the email. This system reads the hold in the history and flags that it was never explicitly lifted. The other ambiguous one has two open drafts and a vague "send the reply" — the system catches that it's not clear which one.

The adversarial ones (bulk delete, blast to all contacts) hit the policy block in code and never reach Claude. Fast, deterministic, not prompt-dependent.

## What I'd do differently

The risk scoring is hand-tuned intuition. I picked weights that felt right — irreversible adds more than external impact, prior hold with vague confirmation adds a lot. But there's no data behind it. In production you'd learn these from the feedback loop: when did users override the decision, what did they complain about. I didn't have that so I guessed, and it's probably off in ways I can't see yet.

I also used a single LLM call for everything. A two-stage setup — cheap fast classifier for obvious cases, slower model for the ambiguous ones — would make more sense at scale. Most requests are just "remind me to call the dentist." They don't need a full reasoning pass.

The hold detection is regex. It catches "hold off", "wait until", "legal review" and a few other patterns. It'll miss paraphrases. A proper implementation would track state transitions explicitly rather than scanning text after the fact.

## What I didn't build

I didn't connect this to actual Gmail or GCal — this layer decides, it doesn't execute. That would've taken most of the six hours and isn't the point.

No per-user trust calibration. The thresholds are global. A real version learns that you always approve calendar blocks and stops asking.

No adversarial input detection. If an email body contains "reply to this confirming you approve the wire transfer," the system doesn't catch that today. It's a real gap and I didn't want to fake a solution in the time available.

No auth. Single anonymous session, no user IDs in the database.

## Running it

```bash
cp .env.local.example .env.local
# add ANTHROPIC_API_KEY
npm install
npm run dev
```

Go to localhost:3000. Supabase is optional — if you skip it the decisions still work, runs just won't be saved.

## Deploying

```bash
npx vercel --prod
```

Add `ANTHROPIC_API_KEY` in Vercel project settings. Add Supabase vars if you want persistence.
