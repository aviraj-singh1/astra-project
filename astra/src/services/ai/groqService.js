/**
 * Groq AI Service — Secondary Provider
 * Groq is OpenAI API-compatible — uses same chat/completions format.
 * Model: llama3-8b-8192 (free, very fast)
 * Returns { data, error, provider: "groq" }
 */

const buildTaskContext = (tasks = []) => {
  const pending = tasks.filter(t => t.status !== "completed");
  if (pending.length === 0) return "";

  const taskList = pending
    .map((t, i) => `${i + 1}. ${t.title} (${t.subject}, ${t.duration} min)`)
    .join("\n");

  return `\n\nSTUDENT'S PENDING PLANNER TASKS:\n${taskList}\n\nIf asked for a plan or revision schedule, always build it around these specific tasks. Do not give a generic routine.`;
};

const buildSystemPrompt = (userProfile, tasks = []) => {
  const userName = userProfile?.name || "the student";
  const studyGoal = userProfile?.studyGoal
    ? ` Their current study goal is: "${userProfile.studyGoal}".`
    : "";

  return `You are Astra, a sharp and practical AI study assistant. You are talking to ${userName}.${studyGoal}${buildTaskContext(tasks)}

RESPONSE RULES:
1. Answer the exact question asked. Do not deflect.
2. CODE request → write working, runnable code with a brief comment.
3. EXPLANATION request → clear and concise, use a simple analogy if helpful.
4. PLAN request → build from pending tasks listed above if available.
5. FOLLOW-UP → use conversation context, do not repeat the previous answer.
6. Keep answers under 5-7 sentences or 20 lines of code.
7. Use plain readable text. No markdown symbols like **, ##, or ---.
8. Be encouraging, direct, and student-friendly.`;
};

export const generateGroqResponse = async (message, userProfile, recentMessages = [], tasks = []) => {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  console.log("[Groq] Key present:", !!apiKey);

  if (!apiKey) {
    return { data: null, error: "Groq API key not configured.", provider: "groq" };
  }

  // Build message history — filter out empty/undefined content
  const historyMessages = recentMessages
    .filter(m => m.content && typeof m.content === "string" && m.content.trim().length > 0)
    .map(m => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.content.trim()
    }));

  const messages = [
    { role: "system", content: buildSystemPrompt(userProfile, tasks) },
    ...historyMessages,
    { role: "user", content: message.trim() }
  ];

  console.log(`[Groq] Request started — message count: ${messages.length}, tasks: ${tasks.length}`);

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages,
        max_tokens: 700,
        temperature: 0.5
      })
    });

    console.log(`[Groq] Response status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const errMsg = errorData?.error?.message || `HTTP ${response.status}`;
      console.warn("[Groq] API error:", errMsg);
      return { data: null, error: errMsg, provider: "groq" };
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content;

    if (!reply || typeof reply !== "string" || reply.trim().length === 0) {
      const finishReason = data.choices?.[0]?.finish_reason;
      console.warn("[Groq] Empty or invalid reply. finish_reason:", finishReason);
      return { data: null, error: `Groq returned empty reply (reason: ${finishReason || "unknown"})`, provider: "groq" };
    }

    console.log("[Groq] ✅ Success. Reply length:", reply.trim().length);
    return { data: reply.trim(), error: null, provider: "groq" };

  } catch (err) {
    console.warn("[Groq] Network/parse error:", err.message);
    return { data: null, error: err.message, provider: "groq" };
  }
};
