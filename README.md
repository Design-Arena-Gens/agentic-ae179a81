# AI Multimodal Prompt Testing & Model Ranking Platform

An end-to-end playground for comparing leading multimodal foundation models against a shared prompt.
Pick 4–5 models, submit a text, image, or mixed prompt, and watch the full evaluation pipeline:

- **Independent generation** – each model drafts its own response using simulated strengths.
- **Peer review** – the models cross-score one another on quality, clarity, relevance, and accuracy.
- **Podium playoff** – the top three aggregate responses advance to a Gemini-3-Pro finale.
- **Human vs. AI judge** – choose your favorite response and see whether it aligns with Gemini.

Everything runs client-side with deterministic simulations so you can iterate rapidly without calling live model APIs.

## Local setup

```bash
npm install
npm run dev
```

Visit http://localhost:3000 and begin selecting models to run your first evaluation.

## Tech stack

- Next.js App Router (TypeScript) with Tailwind CSS
- Pure client-side simulation engine for model responses, cross-evaluations, and Gemini ranking

## Deployment

Ready for one-command deploys on Vercel:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-ae179a81
```
