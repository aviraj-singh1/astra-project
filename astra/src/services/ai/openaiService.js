/**
 * OpenAI Service — Secondary Provider
 * Key bugs fixed:
 *  1. Filtered out messages with empty/undefined content (breaks API contract)
 *  2. Added explicit check that reply is a non-empty string before returning success
 *  3. Added detailed safe logging (key present, message count, status, parse path)
 * Returns { data, error, provider: "openai" }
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

export const generateOpenAIResponse = async (message, userProfile, recentMessages = [], tasks = []) => {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  console.log("[OpenAI] Key present:", !!apiKey);

  if (!apiKey) {
    return { data: null, error: "OpenAI API key not configured.", provider: "openai" };
  }

  // Filter history: only include messages with non-empty string content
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

  console.log(`[OpenAI] Request started — message count (incl system): ${messages.length}, tasks: ${tasks.length}`);

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        max_tokens: 700,
        temperature: 0.5
      })
    });

    console.log(`[OpenAI] Response status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const errMsg = errorData?.error?.message || `HTTP ${response.status}`;
      console.warn("[OpenAI] API error:", errMsg);
      return { data: null, error: errMsg, provider: "openai" };
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content;

    if (!reply || typeof reply !== "string" || reply.trim().length === 0) {
      const finishReason = data.choices?.[0]?.finish_reason;
      console.warn("[OpenAI] Empty or invalid reply. finish_reason:", finishReason);
      return { data: null, error: `OpenAI returned empty reply (reason: ${finishReason || "unknown"})`, provider: "openai" };
    }

    console.log("[OpenAI] ✅ Success. Reply length:", reply.trim().length);
    return { data: reply.trim(), error: null, provider: "openai" };

  } catch (err) {
    console.warn("[OpenAI] Network/parse error:", err.message);
    return { data: null, error: err.message, provider: "openai" };
  }
};
