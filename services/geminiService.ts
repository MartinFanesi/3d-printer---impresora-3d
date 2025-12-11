import { GoogleGenAI, Chat } from "@google/genai";

const apiKey = process.env.API_KEY || '';

// Initialize the client
const ai = new GoogleGenAI({ apiKey });

// System instruction for the 3D Printing Expert
const SYSTEM_INSTRUCTION = `
Eres un experto tutor en impresión 3D. Tu objetivo es ayudar a principiantes a entender cómo usar una impresora FDM (Fused Deposition Modeling).
Estás integrado en un simulador web.
Tus funciones son:
1. Explicar términos técnicos (Slicer, G-code, Nozzle, Bed leveling, Infill, Supports, etc.).
2. Ayudar a diagnosticar problemas comunes basándote en la descripción del usuario.
3. Sugerir temperaturas para diferentes materiales (PLA, PETG, ABS).
4. Explicar qué está pasando en el simulador.

Reglas:
- Sé conciso y didáctico.
- Usa formato Markdown.
- Responde siempre en Español.
- Si te preguntan por temperaturas: PLA (190-215°C / 50-60°C), PETG (230-250°C / 70-80°C), ABS (230-250°C / 90-110°C).
`;

let chatSession: Chat | null = null;

export const initChat = () => {
  if (!apiKey) {
    console.warn("API Key is missing. AI features will not work.");
    return null;
  }
  
  chatSession = ai.chats.create({
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.7,
      maxOutputTokens: 500,
    }
  });
  return chatSession;
};

export const sendMessageToGemini = async (message: string): Promise<string> => {
  if (!chatSession) {
    initChat();
  }
  
  if (!chatSession) {
    return "Error: No se pudo conectar con el servicio de IA. Verifica tu API Key.";
  }

  try {
    const response = await chatSession.sendMessage({ message });
    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Lo siento, hubo un error al procesar tu consulta. Inténtalo de nuevo.";
  }
};
