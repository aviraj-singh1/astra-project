/**
 * AI Service Orchestrator
 * Provider chain: Gemini → Groq → Local Fallback
 *
 * A provider is counted as success ONLY when:
 *  - data is returned
 *  - data is a non-empty, non-whitespace string
 *  - no error is present
 *
 * Always returns { data, error, provider }
 */

import { generateGeminiResponse } from "./geminiService";
import { generateGroqResponse } from "./groqService";
import { generateLocalFallbackResponse } from "./localFallbackService";

const isValidReply = (result) =>
  result &&
  !result.error &&
  typeof result.data === "string" &&
  result.data.trim().length > 0;

export const generateAssistantResponse = async (
  message,
  userProfile,
  recentMessages = [],
  tasks = []
) => {
  console.log("─────────────────────────────────────");
  console.log("[AI Service] New request.");
  console.log("[AI Service] History messages:", recentMessages.length);
  console.log("[AI Service] Pending tasks:", tasks.filter(t => t.status !== "completed").length);

  // ── Step 1: Try Gemini ──
  console.log("[AI Service] Trying Gemini...");
  let geminiResult;
  try {
    geminiResult = await generateGeminiResponse(message, userProfile, recentMessages, tasks);
  } catch (e) {
    geminiResult = { data: null, error: e.message, provider: "gemini" };
    console.error("[AI Service] Gemini threw an exception:", e.message);
  }

  if (isValidReply(geminiResult)) {
    console.log("[AI Service] ✅ Final provider used: Gemini");
    return geminiResult;
  }

  console.warn("[AI Service] ⚠️ Gemini failed:", geminiResult?.error || "unknown");
  console.log("[AI Service] Gemini failed, trying Groq...");

  // ── Step 2: Try Groq ──
  let groqResult;
  try {
    groqResult = await generateGroqResponse(message, userProfile, recentMessages, tasks);
  } catch (e) {
    groqResult = { data: null, error: e.message, provider: "groq" };
    console.error("[AI Service] Groq threw an exception:", e.message);
  }

  if (isValidReply(groqResult)) {
    console.log("[AI Service] ✅ Final provider used: Groq");
    return groqResult;
  }

  console.warn("[AI Service] ⚠️ Groq failed:", groqResult?.error || "unknown");
  console.log("[AI Service] Groq failed, using local fallback.");

  // ── Step 3: Local Fallback (always resolves) ──
  const fallback = generateLocalFallbackResponse(message, tasks);
  console.log("[AI Service] ✅ Final provider used: Local");
  return fallback;
};
