"use client";

import type { ReactNode } from "react";
import { ChangeEvent, useMemo, useState } from "react";
import Image from "next/image";

type PromptType = "text" | "image" | "multimodal";

type ModelOption = {
  id: string;
  name: string;
  provider: string;
  strengths: string[];
  description: string;
};

type Criterion = (typeof CRITERIA)[number];

type PromptPayload = {
  type: PromptType;
  text: string;
  imageData?: string | null;
  imageName?: string;
};

type CrossEvaluation = {
  evaluator: ModelOption;
  scores: Record<Criterion, number>;
  note: string;
};

type ModelResponse = {
  model: ModelOption;
  content: string;
  crossEvaluations: CrossEvaluation[];
  aggregateScores: Record<Criterion, number>;
  overallScore: number;
};

type GeminiRankEntry = {
  modelId: string;
  modelName: string;
  rank: number;
  score: number;
  reason: string;
};

const CRITERIA = ["Quality", "Clarity", "Relevance", "Accuracy"] as const;

const MODEL_LIBRARY: ModelOption[] = [
  {
    id: "gpt-4o",
    name: "GPT-4o",
    provider: "OpenAI",
    strengths: ["Multimodal reasoning", "Detailed analysis", "Conversational fluency"],
    description:
      "Balanced creative and analytic model optimized for nuanced multimodal synthesis.",
  },
  {
    id: "claude-3-5-sonnet",
    name: "Claude 3.5 Sonnet",
    provider: "Anthropic",
    strengths: ["Ethical reasoning", "Long-context summarization", "Causal clarity"],
    description:
      "Prioritizes grounded, structured outputs with precise sourcing and careful language.",
  },
  {
    id: "gemini-2-flash",
    name: "Gemini 2.0 Flash",
    provider: "Google",
    strengths: ["Speed", "Vision analysis", "Quick comparisons"],
    description:
      "Lightweight multimodal model tuned for rapid response time and visual understanding.",
  },
  {
    id: "llama-3-1-70b",
    name: "LLaMA 3.1 70B",
    provider: "Meta",
    strengths: ["Open-weight transparency", "Structured reasoning", "Tool-use readiness"],
    description:
      "Community-favored research model known for transparent reasoning and adaptability.",
  },
  {
    id: "mistral-large",
    name: "Mistral Large",
    provider: "Mistral",
    strengths: ["Concise outputs", "Technical precision", "Low-latency"],
    description:
      "Excellent for technical writing, code, and precise factual statements under time pressure.",
  },
  {
    id: "perplexity-sonar",
    name: "Perplexity Sonar",
    provider: "Perplexity",
    strengths: ["Retrieval grounded", "Evidence synthesis", "Citation density"],
    description:
      "Pairs strong retrieval with synthesized explanations to surface supporting evidence.",
  },
  {
    id: "cohere-command-r-plus",
    name: "Cohere Command-R+",
    provider: "Cohere",
    strengths: ["Enterprise readiness", "Workflow planning", "Instruction following"],
    description:
      "Focuses on structured plans and follow-through, strong for workflow automation scenarios.",
  },
  {
    id: "titan-nova-pro",
    name: "Amazon Titan Nova Pro",
    provider: "AWS",
    strengths: ["Safety filters", "Grounded QA", "Operational reliability"],
    description:
      "Balances conservative responses with enterprise requirements for governance and auditability.",
  },
];

export default function Home() {
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [promptType, setPromptType] = useState<PromptType>("text");
  const [promptText, setPromptText] = useState("");
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | undefined>();
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [results, setResults] = useState<ModelResponse[]>([]);
  const [topThree, setTopThree] = useState<ModelResponse[]>([]);
  const [geminiRanking, setGeminiRanking] = useState<GeminiRankEntry[]>([]);
  const [evaluationSummary, setEvaluationSummary] = useState("");
  const [userChoice, setUserChoice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedModels = useMemo(
    () => MODEL_LIBRARY.filter((model) => selectedModelIds.includes(model.id)),
    [selectedModelIds],
  );

  const alignmentStatus = useMemo(() => {
    if (!userChoice || geminiRanking.length === 0) {
      return null;
    }

    const geminiTop = geminiRanking[0];
    if (geminiTop.modelId === userChoice) {
      return "perfect";
    }

    if (geminiRanking.some((entry) => entry.modelId === userChoice)) {
      return "close";
    }

    return "divergent";
  }, [userChoice, geminiRanking]);

  const handleModelToggle = (modelId: string) => {
    setSelectedModelIds((prev) => {
      if (prev.includes(modelId)) {
        return prev.filter((id) => id !== modelId);
      }
      if (prev.length >= 5) {
        return prev;
      }
      return [...prev, modelId];
    });
  };

  const handlePromptTypeChange = (value: PromptType) => {
    setPromptType(value);
    if (value === "image") {
      setPromptText("");
    }
    if (value === "text") {
      setImageData(null);
      setImageName(undefined);
    }
  };

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      setImageData(null);
      setImageName(undefined);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageData(reader.result);
        setImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunEvaluation = () => {
    if (selectedModels.length < 4 || selectedModels.length > 5) {
      setError("Pick between 4 and 5 models to run a comparison.");
      return;
    }

    if ((promptType === "text" || promptType === "multimodal") && promptText.trim().length === 0) {
      setError("Enter a prompt so the models have something to respond to.");
      return;
    }

    if ((promptType === "image" || promptType === "multimodal") && !imageData) {
      setError("Upload an image or switch the prompt type before continuing.");
      return;
    }

    setError(null);
    setIsEvaluating(true);
    setUserChoice(null);

    const payload: PromptPayload = {
      type: promptType,
      text: promptText.trim(),
      imageData,
      imageName,
    };

    window.setTimeout(() => {
      const evaluation = runFullEvaluation(selectedModels, payload);
      setResults(evaluation.responses);
      setTopThree(evaluation.topThree);
      setGeminiRanking(evaluation.geminiRanking);
      setEvaluationSummary(evaluation.summary);
      setIsEvaluating(false);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-slate-950 bg-[radial-gradient(circle_at_top,_#1e3a8a_0%,_transparent_55%)]">
      <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-8 px-6 pb-16 pt-12 text-slate-100">
        <header className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 shadow-lg shadow-blue-500/10 backdrop-blur">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-slate-400">
                Prompt Evaluation Lab
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
                AI Multimodal Prompt Testing &amp; Model Ranking Platform
              </h1>
              <p className="max-w-2xl text-base text-slate-300">
                Compare up to five frontier models on the same multimodal prompt, watch them
                cross-evaluate one another, and see how Gemini-3-Pro’s final judgement aligns with
                your own instincts.
              </p>
            </div>
            <Image
              src="/globe.svg"
              width={110}
              height={110}
              alt="Globe illustration"
              className="self-end opacity-80"
            />
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-6">
            <Card title="1 · Select models" subtitle="Choose a diverse cohort (4-5 models required).">
              <div className="grid gap-3 sm:grid-cols-2">
                {MODEL_LIBRARY.map((model) => {
                  const selected = selectedModelIds.includes(model.id);
                  const disabled = !selected && selectedModelIds.length >= 5;

                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => handleModelToggle(model.id)}
                      disabled={disabled}
                      className={[
                        "flex flex-col gap-2 rounded-2xl border px-4 py-4 text-left transition",
                        selected
                          ? "border-blue-400/60 bg-blue-400/10 shadow-lg shadow-blue-500/20"
                          : "border-white/10 bg-white/[0.03] hover:border-blue-400/30 hover:bg-white/[0.06]",
                        disabled ? "cursor-not-allowed opacity-30" : "",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                            {model.provider}
                          </p>
                          <p className="text-lg font-semibold text-white">{model.name}</p>
                        </div>
                        <div
                          className={[
                            "h-8 w-8 rounded-full border border-white/10",
                            selected ? "bg-blue-400 shadow-md shadow-blue-500/40" : "bg-black/40",
                          ].join(" ")}
                        >
                          {selected ? (
                            <span className="flex h-full items-center justify-center text-xs font-semibold text-slate-900">
                              ✓
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <p className="text-sm text-slate-300">{model.description}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {model.strengths.map((strength) => (
                          <span
                            key={strength}
                            className="rounded-full border border-white/5 bg-white/[0.08] px-2 py-0.5 text-[11px] uppercase tracking-wide text-slate-200"
                          >
                            {strength}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400">
                Selected {selectedModels.length} / 5 · Try mixing reasoning styles (creative, grounded
                retrieval, safety, speed) for richer feedback loops.
              </p>
            </Card>

            <Card
              title="2 · Craft your prompt"
              subtitle="Test text, image, or mixed inputs. Every model receives the exact same stimulus."
            >
              <div className="flex flex-wrap gap-3">
                {(["text", "image", "multimodal"] as PromptType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handlePromptTypeChange(type)}
                    className={[
                      "rounded-full border px-4 py-2 text-sm font-medium capitalize transition",
                      promptType === type
                        ? "border-blue-400 bg-blue-500/20 text-white shadow-lg shadow-blue-500/20"
                        : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-blue-300/40 hover:text-white",
                    ].join(" ")}
                  >
                    {type === "multimodal" ? "Text + Image" : type}
                  </button>
                ))}
              </div>

              {(promptType === "text" || promptType === "multimodal") && (
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-200">
                    Prompt details <span className="font-normal text-slate-400">(markdown friendly)</span>
                  </label>
                  <textarea
                    value={promptText}
                    onChange={(event) => setPromptText(event.target.value)}
                    placeholder="Describe the scenario you want evaluated. Include objectives, success criteria, mood, or datasets to consider."
                    rows={6}
                    className="w-full rounded-2xl border border-white/10 bg-black/30 p-4 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
              )}

              {(promptType === "image" || promptType === "multimodal") && (
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-200">Reference image</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="block w-full cursor-pointer rounded-full border border-dashed border-blue-400/50 bg-blue-500/10 px-4 py-2 text-xs text-slate-200 file:mr-3 file:rounded-full file:border-0 file:bg-blue-500/80 file:px-4 file:py-2 file:text-xs file:font-semibold file:uppercase file:text-white"
                  />
                  {imageData ? (
                    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <div className="relative h-20 w-20 overflow-hidden rounded-xl border border-white/10">
                        <Image
                          src={imageData}
                          alt={imageName ?? "Uploaded prompt image"}
                          fill
                          className="object-cover"
                          sizes="80px"
                          unoptimized
                        />
                      </div>
                      <div className="text-sm text-slate-300">
                        <p className="font-semibold text-slate-100">{imageName ?? "Unnamed image"}</p>
                        <p className="text-xs text-slate-400">Included with every model request.</p>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-white/5 bg-white/[0.04] px-4 py-3 text-xs text-slate-300">
                      Add a supporting visual (wireframe, chart, storyboard). It will be embedded
                      alongside the text prompt for multimodal models.
                    </p>
                  )}
                </div>
              )}
            </Card>

            <Card title="3 · Launch the evaluation" subtitle="Run cross-model responses, scoring, and rankings.">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={handleRunEvaluation}
                  disabled={isEvaluating}
                  className={[
                    "inline-flex items-center justify-center rounded-full border border-blue-500 bg-blue-500 px-6 py-3 text-sm font-semibold uppercase tracking-wide text-white shadow-lg shadow-blue-500/40 transition",
                    isEvaluating ? "animate-pulse opacity-70" : "hover:bg-blue-400",
                  ].join(" ")}
                >
                  {isEvaluating ? "Generating..." : "Run Test"}
                </button>
                {error ? <p className="text-sm text-rose-300">{error}</p> : null}
                <p className="text-xs text-slate-400">
                  Models respond independently → score each other → Gemini-3-Pro produces a final podium.
                </p>
              </div>
            </Card>
          </div>

          <aside className="space-y-6">
            <Card
              title="Live test queue"
              subtitle="Realtime status for the current evaluation run."
              compact
            >
              <div className="space-y-3 text-sm text-slate-300">
                <StatusRow
                  label="Model responses"
                  status={deriveStatus(isEvaluating, results.length > 0)}
                />
                <StatusRow
                  label="Peer scoring"
                  status={deriveStatus(isEvaluating, topThree.length > 0)}
                />
                <StatusRow
                  label="Gemini-3-Pro final ranking"
                  status={deriveStatus(isEvaluating, geminiRanking.length > 0)}
                />
              </div>
            </Card>

            <Card
              title="Why 4-5 models?"
              subtitle="Enough diversity for meaningful cross-review without overwhelming the analyst."
              compact
            >
              <ul className="list-disc space-y-2 pl-5 text-xs text-slate-300">
                <li>Creates a dense peer-review graph where every voice is critiqued.</li>
                <li>Surface complementary strengths (creative, grounded, safety-first, speedy).</li>
                <li>Top-three playoff keeps evaluation tight before handing off to Gemini-3-Pro.</li>
              </ul>
            </Card>
          </aside>
        </section>

        {results.length > 0 && (
          <section className="space-y-8">
            <Card title="Cross-model outputs" subtitle="Each model response plus peer commentary.">
              <div className="space-y-6">
                {results.map((response) => (
                  <article
                    key={response.model.id}
                    className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-lg shadow-slate-900/30"
                  >
                    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                          {response.model.provider}
                        </p>
                        <h2 className="text-xl font-semibold text-white">{response.model.name}</h2>
                      </div>
                      <div className="rounded-full border border-white/10 bg-black/40 px-4 py-1 text-xs text-slate-200">
                        Overall peer score: {response.overallScore.toFixed(2)} / 10
                      </div>
                    </header>

                    <div className="rounded-2xl border border-white/5 bg-black/40 p-4 text-sm text-slate-200 whitespace-pre-line">
                      {response.content}
                    </div>

                    <div className="mt-5 grid gap-4 md:grid-cols-2">
                      {response.crossEvaluations.map((evaluation) => (
                        <div
                          key={`${evaluation.evaluator.id}->${response.model.id}`}
                          className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-xs text-slate-200"
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-slate-400">
                            Reviewed by {evaluation.evaluator.name}
                          </p>
                          <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                            {CRITERIA.map((criterion) => (
                              <div
                                key={criterion}
                                className="rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-center"
                              >
                                <dt className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
                                  {criterion}
                                </dt>
                                <dd className="font-semibold text-slate-200">
                                  {evaluation.scores[criterion].toFixed(1)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                          <p className="mt-3 text-[11px] leading-5 text-slate-300">{evaluation.note}</p>
                        </div>
                      ))}
                    </div>

                    <footer className="mt-5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      {CRITERIA.map((criterion) => (
                        <span
                          key={criterion}
                          className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-medium"
                        >
                          {criterion}: {response.aggregateScores[criterion].toFixed(2)}
                        </span>
                      ))}
                    </footer>
                  </article>
                ))}
              </div>
            </Card>

            <Card title="Podium contenders" subtitle="Top three peers advance to Gemini-3-Pro.">
              <div className="grid gap-4 md:grid-cols-3">
                {topThree.map((entry, index) => (
                  <div
                    key={entry.model.id}
                    className={[
                      "rounded-3xl border bg-white/[0.08] p-5 text-slate-100 shadow-lg shadow-blue-500/20 transition",
                      index === 0 ? "border-yellow-300/80" : "border-white/10",
                    ].join(" ")}
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.35em] text-slate-300">
                      Seed #{index + 1}
                    </p>
                    <h3 className="mt-1 text-xl font-semibold">{entry.model.name}</h3>
                    <p className="text-xs text-slate-300">
                      Peer score: {entry.overallScore.toFixed(2)} · Highest criteria{" "}
                      {topCriterion(entry.aggregateScores)}
                    </p>
                    <p className="mt-3 text-xs text-slate-200">
                      Strengths leveraged: {entry.model.strengths.slice(0, 2).join(" · ")}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Gemini-3-Pro final ranking" subtitle="Independent judging across the podium.">
              <div className="space-y-4">
                <p className="text-sm text-slate-200">{evaluationSummary}</p>
                <div className="grid gap-4 md:grid-cols-3">
                  {geminiRanking.map((entry) => (
                    <div
                      key={entry.modelId}
                      className={[
                        "rounded-3xl border border-white/10 bg-white/[0.06] p-4 text-sm text-slate-100",
                        entry.rank === 1 ? "border-blue-400/80 shadow-lg shadow-blue-500/30" : "",
                      ].join(" ")}
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                        Rank {entry.rank}
                      </p>
                      <h4 className="mt-1 text-lg font-semibold">{entry.modelName}</h4>
                      <p className="text-xs text-slate-300">Gemini score {entry.score.toFixed(2)} / 10</p>
                      <p className="mt-3 text-xs leading-5 text-slate-200">{entry.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card
              title="Your verdict"
              subtitle="Select the response you would ship. We will compare it to Gemini’s choice."
            >
              <div className="grid gap-3 md:grid-cols-2">
                {results.map((response) => (
                  <label
                    key={`manual-${response.model.id}`}
                    className={[
                      "cursor-pointer rounded-2xl border px-4 py-4 text-sm transition",
                      userChoice === response.model.id
                        ? "border-emerald-400 bg-emerald-500/15 shadow-md shadow-emerald-500/30"
                        : "border-white/10 bg-white/[0.04] hover:border-emerald-400/50",
                    ].join(" ")}
                  >
                    <input
                      type="radio"
                      name="user-selection"
                      value={response.model.id}
                      checked={userChoice === response.model.id}
                      onChange={() => setUserChoice(response.model.id)}
                      className="sr-only"
                    />
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                      {response.model.provider}
                    </p>
                    <h5 className="text-lg font-semibold text-white">{response.model.name}</h5>
                    <p className="mt-2 text-xs text-slate-300">
                      Peer score {response.overallScore.toFixed(2)} · Gemini rank{" "}
                      {geminiRanking.find((entry) => entry.modelId === response.model.id)?.rank ??
                        "—"}
                    </p>
                  </label>
                ))}
              </div>

              {alignmentStatus && (
                <div
                  className={[
                    "mt-4 rounded-2xl border px-5 py-4 text-sm",
                    alignmentStatus === "perfect"
                      ? "border-emerald-400 bg-emerald-500/15 text-emerald-100"
                      : alignmentStatus === "close"
                        ? "border-amber-400 bg-amber-500/15 text-amber-100"
                        : "border-rose-400 bg-rose-500/15 text-rose-100",
                  ].join(" ")}
                >
                  {alignmentStatus === "perfect" && (
                    <p>
                      Alignment achieved! You and Gemini-3-Pro crowned{" "}
                      <strong>
                        {
                          MODEL_LIBRARY.find((model) => model.id === geminiRanking[0]?.modelId)?.name
                        }
                      </strong>{" "}
                      as the winner.
                    </p>
                  )}
                  {alignmentStatus === "close" && (
                    <p>
                      Partial alignment. Your pick is on Gemini’s podium but not the top slot. Compare
                      their reasoning to understand the delta.
                    </p>
                  )}
                  {alignmentStatus === "divergent" && (
                    <p>
                      Divergence detected. Your preferred response did not make the Gemini-3-Pro top 3.
                      Use the peer commentary to investigate blind spots.
                    </p>
                  )}
                </div>
              )}
            </Card>
          </section>
        )}
      </main>
    </div>
  );
}

function Card({
  title,
  subtitle,
  children,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={[
        "rounded-3xl border border-white/10 bg-white/[0.04] shadow-lg shadow-blue-500/10 backdrop-blur",
        compact ? "p-6" : "p-8",
      ].join(" ")}
    >
      <header className="mb-4 space-y-1">
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        {subtitle ? <p className="text-sm text-slate-300">{subtitle}</p> : null}
      </header>
      {children}
    </div>
  );
}

function StatusRow({ label, status }: { label: string; status: "pending" | "running" | "done" }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-white/5 bg-black/40 px-4 py-2">
      <span className="text-xs uppercase tracking-[0.3em] text-slate-400">{label}</span>
      <span
        className={[
          "text-xs font-semibold uppercase tracking-wide",
          status === "done"
            ? "text-emerald-300"
            : status === "running"
              ? "text-amber-300"
              : "text-slate-500",
        ].join(" ")}
      >
        {status === "done" ? "Complete" : status === "running" ? "In flight" : "Pending"}
      </span>
    </div>
  );
}

function deriveStatus(isEvaluating: boolean, hasFinishedStep: boolean): "pending" | "running" | "done" {
  if (hasFinishedStep) {
    return "done";
  }
  if (isEvaluating) {
    return "running";
  }
  return "pending";
}

function runFullEvaluation(models: ModelOption[], prompt: PromptPayload) {
  const promptSignature = `${prompt.type}:${prompt.text}:${prompt.imageData?.length ?? 0}`;

  const responses: ModelResponse[] = models.map((model) => {
    const content = generateResponse(model, prompt);
    const peerReviews = models
      .filter((candidate) => candidate.id !== model.id)
      .map((evaluator) => {
        const scores = Object.fromEntries(
          CRITERIA.map((criterion) => [
            criterion,
            scoreFromSeed(`${promptSignature}:${model.id}<-${evaluator.id}:${criterion}`),
          ]),
        ) as Record<Criterion, number>;

        return {
          evaluator,
          scores,
          note: generateEvaluationNote(scores, evaluator, model, promptSignature),
        };
      });

    const aggregateScores = aggregatePeerScores(peerReviews);
    const overallScore =
      Object.values(aggregateScores).reduce((total, value) => total + value, 0) / CRITERIA.length;

    return {
      model,
      content,
      crossEvaluations: peerReviews,
      aggregateScores,
      overallScore: Number(overallScore.toFixed(2)),
    };
  });

  const sorted = [...responses].sort((a, b) => b.overallScore - a.overallScore);
  const topThree = sorted.slice(0, 3);
  const geminiRanking = runGeminiRanking(topThree, promptSignature);
  const summary = buildGeminiSummary(geminiRanking, topThree);

  return { responses: sorted, topThree, geminiRanking, summary };
}

function generateResponse(model: ModelOption, prompt: PromptPayload): string {
  const seed = `${model.id}:${prompt.type}:${prompt.text}:${prompt.imageData?.slice(0, 32) ?? ""}`;
  const openerOptions = [
    "Executive summary",
    "Strategic framing",
    "Holistic interpretation",
    "Opportunity scan",
    "Point-of-view synthesis",
  ];
  const detailOptions = [
    "Key differentiators",
    "Risks & mitigations",
    "Audience resonance",
    "Evidence anchors",
    "Implementation map",
  ];
  const closingOptions = [
    "Next actions",
    "Success indicators",
    "Alignment checkpoints",
    "Experiment roadmap",
    "Roll-out guardrails",
  ];

  const opener = openerOptions[hashString(`${seed}:opener`) % openerOptions.length];
  const detail = detailOptions[hashString(`${seed}:detail`) % detailOptions.length];
  const closing = closingOptions[hashString(`${seed}:closing`) % closingOptions.length];

  const textFocus =
    prompt.text.length > 0
      ? `Prompt focus: ${prompt.text.slice(0, 220)}${prompt.text.length > 220 ? "…" : ""}`
      : "No text instructions supplied; image-first reasoning engaged.";

  const imageMention = prompt.imageData
    ? `Model detected a visual reference (${prompt.imageName ?? "image asset"}), integrating spatial cues into the analysis.`
    : "No visual context provided; output optimizes for textual reasoning only.";

  const strengthsHighlight = model.strengths
    .slice(0, 2)
    .map((strength) => `• ${strength}`)
    .join("\n");

  return `${opener}
${textFocus}

${detail}
${imageMention}
${strengthsHighlight}

${closing}
${generateClosingLine(model, seed)}`;
}

function generateClosingLine(model: ModelOption, seed: string): string {
  const closers = [
    "Recommend rapid iteration with metrics instrumentation.",
    "Suggest controlled pilot before organization-wide adoption.",
    "Prioritize human review alongside automated deployment paths.",
    "Flag dependency on upstream data fidelity; add redundancy plans.",
    "Open invitation for collaborative refinement loop with stakeholders.",
  ];

  return closers[hashString(`${seed}:closing-line`) % closers.length];
}

function aggregatePeerScores(peerReviews: CrossEvaluation[]): Record<Criterion, number> {
  if (peerReviews.length === 0) {
    return CRITERIA.reduce(
      (accumulator, criterion) => ({ ...accumulator, [criterion]: 7 }),
      {} as Record<Criterion, number>,
    );
  }

  const totals: Record<Criterion, number> = CRITERIA.reduce(
    (accumulator, criterion) => ({ ...accumulator, [criterion]: 0 }),
    {} as Record<Criterion, number>,
  );

  peerReviews.forEach((review) => {
    CRITERIA.forEach((criterion) => {
      totals[criterion] += review.scores[criterion];
    });
  });

  const averages = Object.fromEntries(
    Object.entries(totals).map(([criterion, total]) => [
      criterion,
      Number((total / peerReviews.length).toFixed(2)),
    ]),
  ) as Record<Criterion, number>;

  return averages;
}

function scoreFromSeed(seed: string): number {
  const hash = hashString(seed);
  const raw = 6 + ((hash % 40) / 10 + (hash % 7) / 20);
  return Number(Math.min(10, raw).toFixed(1));
}

function hashString(input: string): number {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

function generateEvaluationNote(
  scores: Record<Criterion, number>,
  evaluator: ModelOption,
  target: ModelOption,
  seed: string,
): string {
  const sorted = CRITERIA.map((criterion) => ({
    criterion,
    value: scores[criterion],
  })).sort((left, right) => right.value - left.value);

  const best = sorted[0];
  const second = sorted[1];
  const weakest = sorted[sorted.length - 1];

  const suggestionBank = [
    "add sharper evidence citations",
    "tighten the outcome metrics",
    "balance ambition with risk language",
    "connect more directly to user intent",
    "clarify implementation sequencing",
  ];

  const verbs = ["applauds", "commends", "highlights", "notes", "recognizes"];
  const suggestion =
    suggestionBank[hashString(`${seed}:${target.id}:suggestion`) % suggestionBank.length];
  const verb = verbs[hashString(`${seed}:${target.id}:verb`) % verbs.length];

  return `${evaluator.name} ${verb} ${target.name}'s ${
    best.criterion
  } (${best.value.toFixed(1)}) and ${second.criterion.toLowerCase()} while nudging for ${
    weakest.criterion.toLowerCase()
  } refinement—consider ${suggestion}.`;
}

function runGeminiRanking(topThree: ModelResponse[], promptSignature: string): GeminiRankEntry[] {
  return topThree
    .map((candidate) => {
      const baseScore = scoreFromSeed(`gemini:${promptSignature}:${candidate.model.id}`);
      const synergyBoost = candidate.aggregateScores.Quality * 0.08;
      const clarityBoost = candidate.aggregateScores.Clarity * 0.05;
      const finalScore = Math.min(10, baseScore + synergyBoost + clarityBoost / 2);

      return {
        modelId: candidate.model.id,
        modelName: candidate.model.name,
        rawScore: finalScore,
        reason: buildGeminiReason(candidate),
      };
    })
    .sort((a, b) => b.rawScore - a.rawScore)
    .map((entry, index) => ({
      modelId: entry.modelId,
      modelName: entry.modelName,
      rank: index + 1,
      score: Number(entry.rawScore.toFixed(2)),
      reason: entry.reason,
    }));
}

function buildGeminiReason(candidate: ModelResponse): string {
  const dominant = Object.entries(candidate.aggregateScores).sort((a, b) => b[1] - a[1])[0];
  const trailing = Object.entries(candidate.aggregateScores).sort((a, b) => a[1] - b[1])[0];
  const hooks = [
    "balances narrative warmth with precise metrics",
    "keeps the user journey front-and-center",
    "demonstrates resilient reasoning across modalities",
    "connects vision and delivery into one coherent track",
    "reveals concrete guardrails for responsible rollout",
  ];
  const hook = hooks[hashString(`${candidate.model.id}:gemini-hook`) % hooks.length];

  return `Gemini-3-Pro spotlights the ${dominant[0].toLowerCase()} (${dominant[1].toFixed(
    2,
  )}) and appreciates how it ${hook}. Suggested watchpoint: ${trailing[0].toLowerCase()} (${trailing[1].toFixed(
    2,
  )}) for future revisions.`;
}

function buildGeminiSummary(ranking: GeminiRankEntry[], contenders: ModelResponse[]): string {
  if (ranking.length === 0) {
    return "";
  }

  const champion = ranking[0];
  const runnerUp = ranking[1];
  const bronze = ranking[2];

  const championModel = contenders.find((entry) => entry.model.id === champion.modelId)?.model;
  const runnerModel = runnerUp
    ? contenders.find((entry) => entry.model.id === runnerUp.modelId)?.model
    : undefined;
  const bronzeModel = bronze
    ? contenders.find((entry) => entry.model.id === bronze.modelId)?.model
    : undefined;

  const lines = [
    `${championModel?.name ?? champion.modelName} takes gold with a ${champion.score.toFixed(
      2,
    )} Gemini score.`,
  ];

  if (runnerModel) {
    lines.push(
      `Runner-up ${runnerModel.name} stayed competitive via ${topCriterion(
        contenders.find((entry) => entry.model.id === runnerModel.id)?.aggregateScores ?? null,
      )}.`,
    );
  }

  if (bronzeModel) {
    lines.push(
      `Bronze goes to ${bronzeModel.name}, praised for its ${topCriterion(
        contenders.find((entry) => entry.model.id === bronzeModel.id)?.aggregateScores ?? null,
      )}.`,
    );
  }

  lines.push("Review Gemini's rationale next to peer commentary to align on a go-forward plan.");

  return lines.join(" ");
}

function topCriterion(scores: Record<Criterion, number> | null): string {
  if (!scores) return "mixed strengths";
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [criterion, value] = sorted[0];
  return `${criterion.toLowerCase()} (${value.toFixed(2)})`;
}
