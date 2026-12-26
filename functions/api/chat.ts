/**
 * Cloudflare Pages Function for VisionWeb AI RAG Chatbot
 * Route: /api/chat
 * Runs on Cloudflare Edge Runtime with access to context.env.GEMINI_API_KEY
 */

import {
  analyzeRagQuery,
  buildSystemInstruction,
  findInstantResponse,
  getRandomOffTopicResponse,
} from "../../src/lib/rag/knowledge";

interface Env {
  GEMINI_API_KEY?: string;
  [key: string]: unknown;
}

interface GeminiParsedResponse {
  reply?: string;
  needsHumanSupport?: boolean;
  supportReason?: string | null;
  whatsappMessage?: string | null;
  isOffTopic?: boolean;
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

// Modelos ultrarrápidos para Edge Runtime (sub-segundo a ~1.2s)
const CANDIDATE_MODELS = [
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
};

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  try {
    const { request, env } = context;
    const apiKey = env.GEMINI_API_KEY || (typeof process !== "undefined" && process.env?.GEMINI_API_KEY);

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          reply:
            "El servicio de asistencia virtual está temporalmente en configuración. Puedes contactar directamente a nuestro equipo por WhatsApp al +57 305 231 1490.",
          needsHumanSupport: true,
          whatsappMessage: "Hola VisionWeb, me gustaría recibir asesoría sobre sus servicios de páginas web.",
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { messages?: ChatMessage[] };
    const messages: ChatMessage[] = body.messages || [];

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: "No messages provided" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";

    // 1. Detección instantánea (0ms) en el Edge (saludos, FAQs y filtro fuera de tema)
    const instantMatch = findInstantResponse(lastUserMsg);
    if (instantMatch) {
      return new Response(
        JSON.stringify({
          reply: instantMatch.reply,
          needsHumanSupport: instantMatch.needsHumanSupport,
          supportReason: instantMatch.supportReason || null,
          whatsappMessage: instantMatch.whatsappMessage || null,
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    const { context: ragContext, isDomainRelevant } = analyzeRagQuery(lastUserMsg);
    const enrichedSystemInstruction = buildSystemInstruction(ragContext, isDomainRelevant);

    const recentMessages = messages.slice(-5);
    const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];

    for (const msg of recentMessages) {
      const role = msg.role === "assistant" ? "model" : "user";
      contents.push({
        role,
        parts: [{ text: msg.content }],
      });
    }

    let geminiResponseJson: GeminiParsedResponse | null = null;

    for (const model of CANDIDATE_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: enrichedSystemInstruction }],
            },
            contents,
            generationConfig: {
              temperature: isDomainRelevant ? 0.2 : 0.6,
              topP: 0.9,
              maxOutputTokens: 350,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(3200),
        });

        if (!response.ok) {
          continue;
        }

        const data = (await response.json()) as GeminiApiResponse;
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

        if (rawText) {
          try {
            geminiResponseJson = JSON.parse(rawText);
            break;
          } catch {
            const cleanText = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
            geminiResponseJson = JSON.parse(cleanText);
            break;
          }
        }
      } catch {
        continue;
      }
    }

    if (geminiResponseJson && geminiResponseJson.reply) {
      const isOffTopic = Boolean(geminiResponseJson.isOffTopic);
      const needsHumanSupport = isOffTopic ? false : Boolean(geminiResponseJson.needsHumanSupport);

      return new Response(
        JSON.stringify({
          reply: geminiResponseJson.reply,
          needsHumanSupport,
          supportReason: isOffTopic ? null : geminiResponseJson.supportReason || null,
          whatsappMessage: needsHumanSupport
            ? geminiResponseJson.whatsappMessage ||
              `Hola VisionWeb, tengo una consulta sobre: "${lastUserMsg.slice(0, 80)}"`
            : null,
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    if (!isDomainRelevant) {
      return new Response(
        JSON.stringify({
          reply: getRandomOffTopicResponse(),
          needsHumanSupport: false,
          whatsappMessage: null,
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    return new Response(
      JSON.stringify({
        reply:
          "¡Hola! Con gusto te oriento. En VisionWeb creamos páginas web de ventas ($150.000 COP/mes), sitios corporativos ($200.000 COP/mes) y tiendas online ($270.000 COP/mes) con contrato mínimo de 6 meses y soporte mensual incluido. Para portafolios UGC, Linktree o sistemas ERP te damos cotización personalizada.",
        needsHumanSupport: true,
        whatsappMessage: `Hola VisionWeb, me gustaría recibir asesoría sobre: ${lastUserMsg.slice(0, 80)}`,
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch {
    return new Response(
      JSON.stringify({
        reply:
          "Ocurrió una intermitencia momentánea. Si deseas atención inmediata, por favor contáctanos directamente a nuestro WhatsApp oficial.",
        needsHumanSupport: true,
        whatsappMessage: "Hola VisionWeb, me gustaría consultar información sobre el desarrollo de una página web.",
      }),
      { status: 200, headers: corsHeaders }
    );
  }
}
