// Only complete, known IDs map to public labels. Never trim arbitrary prefixes or date suffixes.
const models = new Map<string, string>();
function register(provider: string, label: string, ...ids: string[]) {
  models.set(label.toLowerCase(), label);
  for (const id of ids) {
    models.set(id, label);
    models.set(`${provider}/${id}`, label);
  }
}
for (const label of [
  "GPT-5",
  "GPT-5.1",
  "GPT-5.2",
  "GPT-5.3",
  "GPT-5.4",
  "GPT-5.5",
  "GPT-6",
  "GPT-6.3",
  "GPT-5-Codex",
  "GPT-5.1-Codex",
  "GPT-5.1-Codex-Max",
  "GPT-5.1-Codex-Mini",
  "GPT-5.2-Codex",
  "GPT-5.3-Codex",
  "GPT-5.3-Codex-Spark",
  "GPT-5.6-Luna",
  "GPT-6-Luna",
  "GPT-6-Sol",
  "GPT-6-Astra",
  "GPT-6.1-Sol",
  "GPT-6.1-Terra",
  "GPT-6.2-Sol",
  "GPT-6.2-Astra",
  "GPT-6.3-Astra",
])
  register("openai", label, label.toLowerCase());
for (const label of [
  "Opus 4.5",
  "Opus 4.6",
  "Opus 4.7",
  "Opus 4.8",
  "Sonnet 4.5",
  "Sonnet 4.6",
  "Haiku 4.5",
  "Fable 5",
  "Fable 5.1",
  "Fable 5.2",
  "Opus 5",
  "Opus 5.5",
  "Opus 5.6",
  "Sonnet 5",
  "Sonnet 5.5",
  "Sonnet 5.6",
  "Haiku 5.5",
]) {
  const id = label.toLowerCase().replace(" ", "-");
  register("anthropic", label, id, `claude-${id}`, `claude-${id.replace(".", "-")}`);
}
register("anthropic", "Opus 4.5", "claude-opus-4-5-20251101");
register("anthropic", "Sonnet 4.5", "claude-sonnet-4-5-20250929");
register("anthropic", "Haiku 4.5", "claude-haiku-4-5-20251001");
register("google", "Gemini 3", "gemini-3");
register("google", "Gemini 3 Pro", "gemini-3-pro", "gemini-3-pro-preview");
register("google", "Gemini 3 Flash", "gemini-3-flash", "gemini-3-flash-preview");

export const modelName = (id: string) => models.get(id.toLowerCase());
