export const tickets = [
  [
    "I was charged twice for order AB-1842. Can you check?",
    "billing",
    "AB-1842",
  ],
  ["My parcel CD-2931 never arrived. Where is it?", "delivery", "CD-2931"],
  [
    "My account EF-3150 is locked. Please reset my password.",
    "access",
    "EF-3150",
  ],
  [
    "I cannot sign in to my account GH-7721 after changing my email.",
    "access",
    "GH-7721",
  ],
  ["¿Dónde está mi paquete JK-4913? No ha llegado.", "delivery", "JK-4913"],
];
export const instruction =
  'Route this ticket to billing, access or delivery. Return only JSON with keys "category" and "reference". Copy the reference exactly.';
export function settings(
  ticket = 0,
  cap = 64,
  temp = 0,
  p = 1,
  strict = false,
  padding = 0,
  seed = 42,
  writing = false,
) {
  const prompt =
    (writing
      ? "Write one short, friendly reply to this customer."
      : instruction) +
    "\n" +
    "Prior message: thank you. ".repeat(padding) +
    tickets[ticket][0];
  return { ticket, cap, temp, p, strict, padding, seed, prompt, writing };
}
export type Config = ReturnType<typeof settings>;
export type Trace = {
  config: Config;
  backend: string;
  events: [number, string][];
  finish: string;
  total: number;
  input: number | null;
  output: number | null;
  hidden: boolean;
  cache: number | null;
};
export function inspect(t: Trace) {
  const text = t.events.map((e) => e[1]).join("");
  let valid = false,
    category = false,
    reference = false;
  try {
    const obj = JSON.parse(text);
    valid = true;
    category = obj?.category === tickets[t.config.ticket][1];
    reference = obj?.reference === tickets[t.config.ticket][2];
  } catch {}
  return {
    text,
    valid,
    category,
    reference,
    correct: category && reference,
    first: t.events.find((e) => e[1])?.[0] ?? null,
    rate: t.output !== null && t.total > 0 ? (t.output * 1000) / t.total : null,
  };
}
export const presets = [
  settings(),
  settings(0, 8),
  settings(1, 8),
  settings(1),
  settings(2),
  settings(2, 8),
  settings(3, 8),
  settings(3),
  settings(4),
  settings(0, 64, 0, 1, false, 12),
  settings(0, 64, 0, 1, false, 36),
  settings(0, 64, 0, 1, true),
  settings(1, 64, 0, 1, true),
  settings(2, 64, 0, 1, true),
  settings(3, 64, 0, 1, true),
  ...[42, 43, 44].flatMap((seed) => [
    settings(0, 64, 1.1, 1, false, 0, seed),
    settings(0, 64, 1.1, 0.4, false, 0, seed),
    settings(0, 48, 0, 1, false, 0, seed, true),
    settings(0, 48, 0.9, 1, false, 0, seed, true),
  ]),
];
