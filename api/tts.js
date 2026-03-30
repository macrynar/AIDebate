export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const { voiceId, text, model_id } = req.body;

  const cleanText = text
    .replace(/\*[^*]+\*/g, "")
    .replace(/\([^)]*akcja[^)]*\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "xi-api-key": process.env.ELEVEN_KEY,
    },
    body: JSON.stringify({
      text: cleanText,
      model_id,
      voice_settings: {
        stability: 0.35,
        similarity_boost: 0.75,
        style: 0.65,
        use_speaker_boost: true,
      },
    }),
  });

  if (!response.ok) return res.status(response.status).json({ error: "TTS failed" });

  const buffer = await response.arrayBuffer();
  res.setHeader("Content-Type", "audio/mpeg");
  res.send(Buffer.from(buffer));
}
