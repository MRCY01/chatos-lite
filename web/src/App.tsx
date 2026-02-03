import { useMemo, useState } from "react";
import "./App.css";

type CouncilAnswer = { name: string; text: string };
type CouncilPayload = {
  final?: { name: string; text: string };
  answers?: CouncilAnswer[];
  judge?: { winner?: string; reason?: string };
};

type Msg =
  | { role: "user"; text: string }
  | { role: "ai"; text: string }
  | { role: "council"; data: CouncilPayload };


export default function App() {
  const [mode, setMode] = useState<"chat" | "council">("council");
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: "ai", text: "Local AI ready. Ask me something." },
  ]);
  const [loading, setLoading] = useState(false);

  const canSend = useMemo(
    () => input.trim().length > 0 && !loading,
    [input, loading]
  );

  async function send() {
    const prompt = input.trim();
    if (!prompt || loading) return;

    setMsgs((m) => [...m, { role: "user", text: prompt }]);
    setInput("");
    setLoading(true);

    try {
      const endpoint =
        mode === "council"
          ? "http://127.0.0.1:3000/council"
          : "http://127.0.0.1:3000/chat";

      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const data = await r.json();

      if (mode === "chat") {
        const reply = data?.response ?? "(no response)";
        setMsgs((m) => [...m, { role: "ai", text: reply }]);
      } else {
        setMsgs((m) => [...m, { role: "council", data }]);
      }

    } catch (e) {
      setMsgs((m) => [
        ...m,
        { role: "ai", text: "Error: " + String(e) },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function CouncilView({ data }: { data: CouncilPayload }) {
    const final = data?.final;
    const answers = data?.answers || [];
    const judge = data?.judge;

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            padding: 12,
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.15)",
            background: "rgba(0,255,180,0.10)",
          }}
        >
          <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 6 }}>
            ✅ Final (winner): {final?.name || judge?.winner || "Unknown"}
          </div>
          <div style={{ whiteSpace: "pre-wrap" }}>{final?.text || "(no final answer)"}</div>
          {judge?.reason && (
            <div style={{ marginTop: 8, fontSize: 12, opacity: 0.75 }}>
              Reason: {judge.reason}
            </div>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10 }}>
          {answers.map((a) => (
            <div
              key={a.name}
              style={{
                padding: 12,
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(255,255,255,0.04)",
              }}
            >
              <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 6 }}>
                {a.name}
              </div>
              <div style={{ whiteSpace: "pre-wrap" }}>{a.text}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }


  return (
    <div
      style={{
        maxWidth: 820,
        margin: "40px auto",
        padding: 16,
        fontFamily: "system-ui",
      }}
    >
      <h1 style={{ marginBottom: 8 }}>ChatOS-lite (Local)</h1>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          onClick={() => setMode("chat")}
          style={{
            padding: "6px 12px",
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.15)",
            background: mode === "chat" ? "rgba(0,255,180,0.2)" : "transparent",
            cursor: "pointer",
          }}
        >
          Single
        </button>
        <button
          onClick={() => setMode("council")}
          style={{
            padding: "6px 12px",
            borderRadius: 8,
            border: "1px solid rgba(255,255,255,0.15)",
            background: mode === "council" ? "rgba(0,255,180,0.2)" : "transparent",
            cursor: "pointer",
          }}
        >
          Council
        </button>
      </div>

      <p style={{ marginTop: 0, opacity: 0.7 }}>
        Frontend → Node API → Ollama → llama3.2:3b
      </p>

      <div
        style={{
          border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: 12,
          padding: 16,
          minHeight: 420,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          background: "rgba(255,255,255,0.03)",
        }}
      >
        {msgs.map((m, i) => {
          const isUser = m.role === "user";
          const isCouncil = m.role === "council";

          return (
            <div
              key={i}
              style={{
                alignSelf: isUser ? "flex-end" : "flex-start",
                maxWidth: isCouncil ? "100%" : "80%",
                padding: "10px 12px",
                borderRadius: 12,
                whiteSpace: "pre-wrap",
                border: "1px solid rgba(255,255,255,0.12)",
                background: isUser
                  ? "rgba(0, 255, 180, 0.08)"
                  : "rgba(255,255,255,0.05)",
              }}
            >
              <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>
                {m.role === "user" ? "You" : m.role === "council" ? "AI Council" : "Local AI"}
              </div>

              {m.role === "council" ? (
                <CouncilView data={m.data} />
              ) : (
                <div>{m.text}</div>
              )}
            </div>
          );
        })}


        {loading && (
          <div style={{ opacity: 0.7, fontSize: 14 }}>
            Thinking…
          </div>
        )}

        <div style={{ marginTop: "auto", display: "flex", gap: 8 }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
            placeholder="Type a message…"
            style={{
              flex: 1,
              padding: "12px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.15)",
              background: "rgba(0,0,0,0.2)",
              color: "inherit",
            }}
          />
          <button
            disabled={!canSend}
            onClick={send}
            style={{
              padding: "12px 16px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.15)",
              background: canSend
                ? "rgba(0, 255, 180, 0.15)"
                : "rgba(255,255,255,0.06)",
              cursor: canSend ? "pointer" : "not-allowed",
              color: "inherit",
            }}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
