// Esta función se despliega sola si subes el proyecto a Vercel
// (cualquier archivo dentro de /api se convierte en un endpoint).
// La clave ANTHROPIC_API_KEY se configura en Vercel > Settings > Environment
// Variables, nunca aquí en el código ni en el navegador.
import Anthropic from "@anthropic-ai/sdk";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }
  const { prompt } = req.body || {};
  if (!prompt) {
    return res.status(400).json({ error: "Falta el prompt" });
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Falta configurar ANTHROPIC_API_KEY en el servidor" });
  }

  try {
    const client = new Anthropic({ apiKey });
    const response = await client.messages.create({
      model: "claude-opus-5",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });
    const textBlock = response.content.find((b) => b.type === "text");
    if (!textBlock) {
      return res.status(500).json({ error: "Respuesta vacía de la IA" });
    }
    return res.status(200).json({ text: textBlock.text });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Error llamando a la IA" });
  }
}
