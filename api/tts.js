export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const { voiceId, ...body } = req.body;

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "xi-api-key": process.env.ELEVEN_KEY,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) return res.status(response.status).json({ error: "TTS failed" });

  const buffer = await response.arrayBuffer();
  res.setHeader("Content-Type", "audio/mpeg");
  res.send(Buffer.from(buffer));
}
