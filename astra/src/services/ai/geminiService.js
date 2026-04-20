/**
 * Gemini AI Service — Primary Provider
 * Key bugs fixed:
 *  1. Gemini rejects requests if conversation history contains empty strings — added strict filter
 *  2. Gemini rejects requests with consecutive same-role turns — deduplication added
 *  3. Added detailed safe logging (key present, request payload size, status, parse path)
 * Returns { data, error, provider: "gemini" }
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

/**
 * Sanitizes conversation history so Gemini doesn't reject the request.
 * Gemini rules:
 *  - All messages must have non-empty text
 *  - Must alternate user/model roles (no consecutive same-role)
 *  - Must start with user turn
 */
const sanitizeHistoryForGemini = (recentMessages) => {
  const mapped = recentMessages
    .filter(m => m.content && m.content.trim().length > 0)
    .map(m => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content.trim() }]
    }));

  // Remove consecutive duplicate roles (keep the last one of each run)
  const deduplicated = [];
  for (const msg of mapped) {
    if (deduplicated.length > 0 && deduplicated[deduplicated.length - 1].role === msg.role) {
      deduplicated[deduplicated.length - 1] = msg; // overwrite with latest
    } else {
      deduplicated.push(msg);
    }
  }

  // Gemini requires history to start with a user turn
  while (deduplicated.length > 0 && deduplicated[0].role !== "user") {
    deduplicated.shift();
  }

  return deduplicated;
};

export const generateGeminiResponse = async (message, userProfile, recentMessages = [], tasks = []) => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  console.log("[Gemini] Key present:", !!apiKey);

  if (!apiKey) {
    return { data: null, error: "Gemini API key not configured.", provider: "gemini" };
  }

  const history = sanitizeHistoryForGemini(recentMessages);
  console.log(`[Gemini] Request started — history turns: ${history.length}, tasks: ${tasks.length}`);

  const contents = [
    ...history,
    { role: "user", parts: [{ text: message.trim() }] }
  ];

  const systemPromptText = buildSystemPrompt(userProfile, tasks);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

    const payload = {
      systemInstruction: {
        parts: [{ text: systemPromptText }]
      },
      contents,
      generationConfig: {
        temperature: 0.5,
        maxOutputTokens: 700
      }
    };

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    console.log(`[Gemini] Response status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const errMsg = errorData?.error?.message || `HTTP ${response.status}`;
      console.warn("[Gemini] API error:", errMsg);
      return { data: null, error: errMsg, provider: "gemini" };
    }

    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!reply || reply.trim().length === 0) {
      const finishReason = data.candidates?.[0]?.finishReason;
      console.warn("[Gemini] Empty or whitespace reply. finishReason:", finishReason);
      return { data: null, error: `Gemini returned empty reply (reason: ${finishReason || "unknown"})`, provider: "gemini" };
    }

    console.log("[Gemini] ✅ Success. Reply length:", reply.trim().length);
    return { data: reply.trim(), error: null, provider: "gemini" };

  } catch (err) {
    console.warn("[Gemini] Network/parse error:", err.message);
    return { data: null, error: err.message, provider: "gemini" };
  }
};
