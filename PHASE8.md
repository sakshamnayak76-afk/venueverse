# Phase 8: AI seat assistant

## What this adds
- "Ask AI for seats" button on every page (bottom right). On an event page it searches that event.
- LangGraph agent (`backend/app/agent/graph.py`):
  parse request -> (ask a follow-up if there's nothing to go on) -> search events -> gather sections
  -> rank -> (nothing fits? relax ONE filter and say so) -> explain
- The LLM only reads the request and words the explanation. Events, prices, free seats and the
  ranking come from the database and plain code (`tools.py`, `ranking.py`).
- Grounding check: if the AI's reply mentions a rupee amount we didn't give it, the reply is
  thrown away and a safe template is used.
- "Show in 3D" on a recommendation opens the event and flies the camera to that block (?focus=L1-D).
- View scores are labelled estimates (from seat position: distance to the court, side-on angle).
- Rate limit: 10 questions per minute per visitor (keeps you inside Groq's free tier).
- Works WITHOUT a Groq key (rule-based mode); add a key for AI-written replies.
- 12 new tests (42 backend total), including a fake AI that invents a price and gets rejected.

## Install it
1. `docker compose down`
2. Unzip and copy:
       rm -rf /tmp/phase8 && unzip -o ~/Downloads/venueverse-phase8.zip -d /tmp/phase8
       cp -r /tmp/phase8/venueverse/. ~/projects/venueverse/
3. `docker compose up --build`   (--build installs LangGraph and the Groq client)
4. Click "Ask AI for seats" and try: 2 tickets for basketball in Chennai, budget ₹2,000, good view

## Turn on the AI (free Groq key)
1. Sign in at https://console.groq.com -> API Keys -> Create API Key
2. In backend/.env (copy backend/.env.example if you haven't):  GROQ_API_KEY=gsk_...
3. `docker compose up --build`. Replies no longer show "Rule-based mode".
   Never commit backend/.env.

## Save to GitHub
    git add -A
    git commit -m "Phase 8: LangGraph seat assistant grounded in live availability"
    git push
