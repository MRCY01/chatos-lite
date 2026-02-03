import express from "express";
import cors from "cors";

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/chat", async (req, res) => {
  try {
    const prompt = (req.body?.prompt || "").trim();
    if (!prompt) return res.status(400).json({ error: "prompt is required" });

    const r = await fetch("http://127.0.0.1:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.2:3b",
        prompt,
        stream: false
      })
    });

    if (!r.ok) {
      const text = await r.text();
      return res.status(500).json({ error: "ollama error", details: text });
    }

    const data = await r.json();
    return res.json({
      model: data.model,
      response: data.response,
      done: data.done
    });
  } catch (e) {
    return res.status(500).json({ error: "server error", details: String(e) });
  }
});

async function ollamaGenerate(prompt, system) {
  const fullPrompt = system?.trim()
    ? `SYSTEM:\n${system.trim()}\n\nUSER:\n${prompt}`
    : prompt;

  const r = await fetch("http://127.0.0.1:11434/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama3.2:3b",
      prompt: fullPrompt,
      stream: false,
    }),
  });

  if (!r.ok) {
    const text = await r.text();
    throw new Error(`Ollama error: ${text}`);
  }

  return r.json();
}

app.post("/council", async (req, res) => {
  try {
    const prompt = (req.body?.prompt || "").trim();
    if (!prompt) return res.status(400).json({ error: "prompt is required" });

    const members = [
      {
        name: "Strict",
        system:
          "You are strict and factual. If unsure, say you are unsure. Keep it concise.",
      },
      {
        name: "Creative",
        system:
          "You are creative and offer ideas. Still keep it practical and grounded.",
      },
      {
        name: "Skeptic",
        system:
          "You challenge assumptions and point out risks, edge cases, and missing details.",
      },
    ];

    // Run members in parallel
    const answers = await Promise.all(
      members.map(async (m) => {
        const out = await ollamaGenerate(prompt, m.system);
        return { name: m.name, text: (out.response || "").trim() };
      })
    );

    // Judge
    const judgeSystem =
      'Return ONLY JSON like {"winner":"Strict","reason":"..."}';
    const judgePrompt =
      `USER QUESTION:\n${prompt}\n\n` +
      `CANDIDATES:\n` +
      answers.map((a) => `${a.name}:\n${a.text}\n`).join("\n");

    const judgeOut = await ollamaGenerate(judgePrompt, judgeSystem);

    let judge = { winner: answers[0].name, reason: "Default winner (parse failed)." };
    const raw = (judgeOut.response || "").trim();
    try {
      const jsonText = raw.match(/\{[\s\S]*\}/)?.[0];
      if (jsonText) judge = JSON.parse(jsonText);
    } catch {}

    const winner =
      answers.find(
        (a) => a.name.toLowerCase() === String(judge.winner).toLowerCase()
      ) || answers[0];

    return res.json({ prompt, answers, judge, final: winner });
  } catch (e) {
    return res.status(500).json({ error: "server error", details: String(e) });
  }
});


app.listen(3000, "0.0.0.0", () => {
  console.log("Server running: http://127.0.0.1:3000");
  console.log("Test health:   http://127.0.0.1:3000/health");
});


