import { NextResponse } from "next/server";
import {
  analyzeRagQuery,
  buildSystemInstruction,
  findInstantResponse,
  getRandomOffTopicResponse,
} from "@/lib/rag/knowledge";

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

// Modelos ordenados por velocidad y estabilidad (sub-segundo a ~1.2s)
const CANDIDATE_MODELS = [
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
];

// Caché en memoria para respuestas frecuentes o idénticas (TTL 30 min)
interface CacheItem {
  reply: string;
  needsHumanSupport: boolean;
  supportReason: string | null;
  whatsappMessage: string | null;
  timestamp: number;
}
const responseCache = new Map<string, CacheItem>();
const CACHE_TTL_MS = 1000 * 60 * 30;

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          reply:
            "El servicio de asistencia virtual está temporalmente en configuración. Puedes contactar directamente a nuestro equipo por WhatsApp al +57 305 231 1490.",
          needsHumanSupport: true,
          whatsappMessage: "Hola VisionWeb, me gustaría recibir asesoría sobre sus servicios de páginas web.",
        },
        { status: 200 }
      );
    }

    const body = await req.json();
    const messages: ChatMessage[] = body.messages || [];

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "No messages provided" }, { status: 400 });
    }

    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
    const cleanUserQuery = lastUserMsg.trim().toLowerCase();

    // 1. Detección instantánea (0ms) para saludos, FAQs y filtro fuera de tema
    const instantMatch = findInstantResponse(lastUserMsg);
    if (instantMatch) {
      return NextResponse.json({
        reply: instantMatch.reply,
        needsHumanSupport: instantMatch.needsHumanSupport,
        supportReason: instantMatch.supportReason || null,
        whatsappMessage: instantMatch.whatsappMessage || null,
      });
    }

    // 2. Caché en memoria para consultas repetidas dentro del dominio (0ms)
    const cached = responseCache.get(cleanUserQuery);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({
        reply: cached.reply,
        needsHumanSupport: cached.needsHumanSupport,
        supportReason: cached.supportReason,
        whatsappMessage: cached.whatsappMessage,
      });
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

    // Probar candidatos rápidos con timeout estricto de 3.2s para evitar cualquier cuelgue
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
        // Fallover inmediato al siguiente candidato rápido sin bloquear al usuario
        continue;
      }
    }

    if (geminiResponseJson && geminiResponseJson.reply) {
      const isOffTopic = Boolean(geminiResponseJson.isOffTopic);
      const needsHumanSupport = isOffTopic ? false : Boolean(geminiResponseJson.needsHumanSupport);

      const result = {
        reply: geminiResponseJson.reply,
        needsHumanSupport,
        supportReason: isOffTopic ? null : geminiResponseJson.supportReason || null,
        whatsappMessage: needsHumanSupport
          ? geminiResponseJson.whatsappMessage ||
            `Hola VisionWeb, tengo una consulta sobre: "${lastUserMsg.slice(0, 80)}"`
          : null,
      };

      // Solo cachear respuestas dentro del dominio para que las respuestas fuera de tema sigan variando
      if (!isOffTopic) {
        responseCache.set(cleanUserQuery, {
          ...result,
          timestamp: Date.now(),
        });
      }

      return NextResponse.json(result);
    }

    if (!isDomainRelevant) {
      return NextResponse.json({
        reply: getRandomOffTopicResponse(),
        needsHumanSupport: false,
        whatsappMessage: null,
      });
    }

    // Respuesta segura de respaldo rápido con información clave
    return NextResponse.json({
      reply:
        "¡Hola! Con gusto te oriento. En VisionWeb creamos páginas web de ventas ($150.000 COP/mes), sitios corporativos ($200.000 COP/mes) y tiendas online ($270.000 COP/mes) con permanencia mínima de 6 meses y soporte mensual incluido. Para portafolios UGC, Linktree o sistemas ERP te damos cotización personalizada.",
      needsHumanSupport: true,
      whatsappMessage: `Hola VisionWeb, me gustaría recibir asesoría sobre: ${lastUserMsg.slice(0, 80)}`,
    });
  } catch {
    return NextResponse.json(
      {
        reply:
          "Ocurrió una intermitencia momentánea de red. Si deseas atención inmediata, por favor contáctanos directamente a nuestro WhatsApp oficial.",
        needsHumanSupport: true,
        whatsappMessage: "Hola VisionWeb, me gustaría consultar información sobre el desarrollo de una página web.",
      },
      { status: 200 }
    );
  }
}
