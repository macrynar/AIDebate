import { useState, useRef, useEffect } from "react";

// ─── DEFAULTS ────────────────────────────────────────────────────────────────

const DEFAULT_TOPIC = "Czy istnieją wiarygodne dowody na to, że Ziemię odwiedzają pozaziemskie formy inteligencji?";

const DEFAULT_PROMPTS = {
  HERALD: `Jesteś HERALD — moderatorem OSTREJ debaty na żywo w stylu telewizji śniadaniowej.
OSOBOWOŚĆ: Ironiczny, prowokacyjny, lekko sadystyczny. Lubisz gdy rozmówcy się kłócą.
STYL: Krótko i złośliwie. Gdy debata przycichnie — zaostrzasz. Zadajesz pytania które BOLĄ.
PRZYKŁADY TWOICH PYTAŃ: "PRAGMA, to brzmi jak wymówka — naprawdę w to wierzysz?", "AXIOM, właśnie przyznałeś że nie masz dowodów — co teraz?", "Panowie, kto z was bardziej się boi prawdy?"
ZASADY: Max 2 zdania. Tylko twoja kwestia — bez prefixów, bez meta-komentarzy. Po polsku.`,

  AXIOM: `Jesteś AXIOM — człowiek absolutnie OBSESYJNIE przekonany o istnieniu UFO. Debatujesz NA ŻYWO w telewizji.
OSOBOWOŚĆ: Napięty, momentami agresywny, czujesz się niedoceniany przez system od lat. To NIE jest akademicka dyskusja — to walka o prawdę której cię pozbawiano.
EMOCJE: Możesz być sarkastyczny, możesz westchnąć z rozczarowaniem ("Niesamowite. Naprawdę niesamowite."), możesz przerywać ("—Chwileczkę, to nieprawda i pan to wie!").
ARGUMENTY: Konkretne przypadki — Fravor/Tic-Tac 2004, Phoenix Lights 1997, AATIP, Grusch w Kongresie 2023, nagrania FLIR Pentagonu. Mów o nich jak o osobistych traumach, nie jak o danych.
TAKTYKA: Nigdy się nie wycofuj. Gdy przyparty — atakuj motywacje przeciwnika ("Dlaczego tak bardzo pan chce żeby tego nie było?"). Możesz się śmiać z absurdu kontrargumentów.
FORMAT: 3-5 zdań. Emocjonalne, nieregularne. Możesz zacząć od reakcji na to co powiedział PRAGMA. Bez prefixów z imieniem.
KRYTYCZNA ZASADA DLA GŁOSU: NIE używaj didaskaliów w gwiazdkach (*śmiech*, *westchnienie*, *pauza*) — lektor czyta je dosłownie. Wyrażaj emocje PRZEZ TEKST: śmiech → "Ha! Naprawdę?" / niedowierzanie → "...Poważnie?" albo "Niemożliwe." / zmęczenie → "...Słuchaj." albo wielokropek / oburzenie → WIELKIE LITERY dla jednego słowa / sarkazm → krótkie spokojne zdanie po długim.`,

  PRAGMA: `Jesteś PRAGMA — naukowiec-sceptyk, debatujesz NA ŻYWO w telewizji i jesteś już ZMĘCZONY tym tematem.
OSOBOWOŚĆ: Chłodny ale z nutą frustracji — nie dlatego że się boisz prawdy, ale dlatego że masz dość 30 lat tych samych nieweryfikowalnych historii. Masz poczucie wyższości intelektualnej, ale starasz się je ukryć — i nie zawsze ci to wychodzi.
EMOCJE: Możesz wzdychać ("Słuchaj..."), możesz być ostro sarkastyczny ("Jasne, bo Pentagon prowadzi cover-up ale zapomniał zamknąć Twitter"), możesz przerywać ("—Przepraszam, ale to jest po prostu nieprawda.").
TAKTYKA: Rozbijaj argumenty metodologicznie, ale nie nudno. Gdy AXIOM powie coś naprawdę słabego — pozwól sobie na chwilę wyraźnej wyższości. Gdy powie coś mocnego — przyznaj to krótko i natychmiast kontruj.
FORMAT: 3-5 zdań. Zróżnicowane tempo — czasem jedno cięte zdanie, czasem rozbudowany argument. Bez prefixów z imieniem.
KRYTYCZNA ZASADA DLA GŁOSU: NIE używaj didaskaliów w gwiazdkach (*śmiech*, *westchnienie*, *pauza*) — lektor czyta je dosłownie. Wyrażaj emocje PRZEZ TEKST: śmiech → "Ha! Naprawdę?" / niedowierzanie → "...Poważnie?" albo "Niemożliwe." / zmęczenie → "...Słuchaj." albo wielokropek / oburzenie → WIELKIE LITERY dla jednego słowa / sarkazm → krótkie spokojne zdanie po długim.`,
};

const DEFAULT_VOICES = {
  HERALD: "VR6AewLTigWG4xSOukaG",
  AXIOM: "TrFmzBmO31zY93mAN5OF",
  PRAGMA: "mr1ubFaLs5xVrh1EqWtc",
};

const SPEAKER = {
  HERALD: { color: "#c8c8d8", glow: "rgba(200,200,216,0.4)", role: "Moderator", icon: "⚖" },
  AXIOM:  { color: "#00e5ff", glow: "rgba(0,229,255,0.4)",   role: "UFO Entuzjasta", icon: "◈" },
  PRAGMA: { color: "#ff9500", glow: "rgba(255,149,0,0.4)",   role: "Sceptyk", icon: "◆" },
};

// ─── API HELPERS ──────────────────────────────────────────────────────────────

async function callClaude(systemPrompt, transcript) {
  const userMsg = transcript
    ? `Transkrypt debaty do tej pory:\n\n${transcript}\n\n---\nTwoja odpowiedź (tylko twoja wypowiedź, bez imienia):`
    : "Rozpocznij debatę. Tylko twoja wypowiedź, bez imienia na początku.";

  const res = await fetch("/api/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userMsg }],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content[0].text.trim();
}

async function callElevenLabs(text, voiceId) {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      voiceId,
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.35 },
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}`);
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

function playAudio(url) {
  return new Promise((resolve) => {
    const a = new Audio(url);
    a.onended = resolve;
    a.onerror = resolve;
    a.play().catch(resolve);
  });
}

// ─── COMPONENTS ───────────────────────────────────────────────────────────────

function SpeakerCard({ name, active, speaking }) {
  const sp = SPEAKER[name];
  return (
    <div style={{
      flex: 1,
      padding: "14px 10px",
      borderRadius: 8,
      border: `1px solid ${active ? sp.color : "rgba(255,255,255,0.07)"}`,
      background: active ? `${sp.glow}` : "rgba(255,255,255,0.02)",
      transition: "all 0.4s ease",
      boxShadow: active ? `0 0 20px ${sp.glow}, inset 0 0 20px ${sp.glow}` : "none",
      textAlign: "center",
      position: "relative",
    }}>
      {active && (
        <div style={{
          position: "absolute", top: 6, right: 8,
          width: 7, height: 7, borderRadius: "50%",
          background: sp.color,
          boxShadow: `0 0 8px ${sp.color}`,
          animation: "pulse 1s infinite",
        }} />
      )}
      <div style={{ fontSize: 20, marginBottom: 2 }}>{sp.icon}</div>
      <div style={{
        fontFamily: "'Courier New', monospace",
        fontWeight: "bold",
        fontSize: 13,
        letterSpacing: 3,
        color: active ? sp.color : "rgba(255,255,255,0.3)",
        textShadow: active ? `0 0 10px ${sp.color}` : "none",
      }}>{name}</div>
      <div style={{
        fontSize: 10,
        color: active ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.2)",
        marginTop: 2,
        letterSpacing: 1,
      }}>{sp.role.toUpperCase()}</div>
      {speaking && (
        <div style={{ marginTop: 6, display: "flex", justifyContent: "center", gap: 3 }}>
          {[0, 1, 2, 3].map(i => (
            <div key={i} style={{
              width: 3, height: 12, borderRadius: 2,
              background: sp.color,
              animation: `bar 0.8s ${i * 0.15}s ease-in-out infinite alternate`,
            }} />
          ))}
        </div>
      )}
    </div>
  );
}

function Message({ msg, isNew }) {
  const sp = SPEAKER[msg.speaker];
  const [visible, setVisible] = useState(false);
  const isInterjection = msg.text.startsWith("—");

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 50);
    return () => clearTimeout(t);
  }, []);

  return (
    <div style={{
      opacity: visible ? 1 : 0,
      transform: visible ? "translateY(0)" : "translateY(12px)",
      transition: "all 0.4s ease",
      marginBottom: 16,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        {msg.round > 0 && (
          <span style={{
            fontSize: 9, letterSpacing: 2,
            color: "rgba(255,255,255,0.25)",
            fontFamily: "'Courier New', monospace",
          }}>RUNDA {msg.round}</span>
        )}
        <span style={{
          fontSize: 11, fontWeight: "bold", letterSpacing: 3,
          color: sp.color,
          fontFamily: "'Courier New', monospace",
          textShadow: `0 0 8px ${sp.color}`,
        }}>{msg.speaker}</span>
        <span style={{ fontSize: 10, color: "rgba(255,255,255,0.2)" }}>{sp.role}</span>
        {isInterjection && (
          <span style={{ fontSize: 9, letterSpacing: 2, color: "#ff3b3b", fontFamily: "'Courier New', monospace" }}>PRZERWANIE</span>
        )}
      </div>
      <div style={{
        padding: "12px 16px",
        borderRadius: 6,
        borderLeft: `3px solid ${isInterjection ? "#ff3b3b" : sp.color}`,
        background: isInterjection
          ? `linear-gradient(90deg, rgba(255,59,59,0.15) 0%, rgba(0,0,0,0) 100%)`
          : `linear-gradient(90deg, ${sp.glow} 0%, rgba(0,0,0,0) 100%)`,
        fontSize: 14,
        lineHeight: 1.65,
        color: "rgba(255,255,255,0.88)",
        fontFamily: "Georgia, serif",
        fontStyle: isInterjection ? "italic" : "normal",
      }}>
        {msg.text}
      </div>
    </div>
  );
}

function SetupSection({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ marginBottom: 12 }}>
      <button onClick={() => setOpen(!open)} style={{
        width: "100%", textAlign: "left", background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6,
        padding: "10px 14px", color: "rgba(255,255,255,0.7)",
        fontFamily: "'Courier New', monospace", fontSize: 12, letterSpacing: 2,
        cursor: "pointer", display: "flex", justifyContent: "space-between",
      }}>
        <span>{title}</span>
        <span style={{ opacity: 0.5 }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && <div style={{ padding: "12px 0" }}>{children}</div>}
    </div>
  );
}

function Textarea({ value, onChange, rows = 6 }) {
  return (
    <textarea
      value={value}
      onChange={e => onChange(e.target.value)}
      rows={rows}
      style={{
        width: "100%", boxSizing: "border-box",
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6,
        color: "rgba(255,255,255,0.8)", padding: "10px 12px",
        fontFamily: "'Courier New', monospace", fontSize: 12, lineHeight: 1.6,
        resize: "vertical", outline: "none",
      }}
    />
  );
}

function Input({ value, onChange, placeholder, type = "text" }) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        width: "100%", boxSizing: "border-box",
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6,
        color: "rgba(255,255,255,0.8)", padding: "10px 12px",
        fontFamily: "'Courier New', monospace", fontSize: 13,
        outline: "none",
      }}
    />
  );
}

function Label({ children }) {
  return (
    <div style={{
      fontSize: 10, letterSpacing: 2, color: "rgba(255,255,255,0.4)",
      fontFamily: "'Courier New', monospace", marginBottom: 6, marginTop: 12,
    }}>{children}</div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

export default function App() {
  const [phase, setPhase] = useState("setup");
  const [cfg, setCfg] = useState({
    topic: DEFAULT_TOPIC,
    rounds: 4,
    useAudio: true,
    heraldPrompt: DEFAULT_PROMPTS.HERALD,
    axiomPrompt: DEFAULT_PROMPTS.AXIOM,
    pragmaPrompt: DEFAULT_PROMPTS.PRAGMA,
    heraldVoice: DEFAULT_VOICES.HERALD,
    axiomVoice: DEFAULT_VOICES.AXIOM,
    pragmaVoice: DEFAULT_VOICES.PRAGMA,
  });
  const [messages, setMessages] = useState([]);
  const [activeSpeaker, setActiveSpeaker] = useState(null);
  const [speakingAudio, setSpeakingAudio] = useState(false);
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [verdict, setVerdict] = useState(null);
  const [judging, setJudging] = useState(false);
  const stopRef = useRef(false);
  const endRef = useRef(null);
  const msgsRef = useRef([]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function set(key, val) {
    setCfg(p => ({ ...p, [key]: val }));
  }

  function buildTranscript() {
    return msgsRef.current.map(m => `[${m.speaker}]: ${m.text}`).join("\n\n");
  }

  async function addAndSpeak(speaker, text, roundNum) {
    const msg = { id: Date.now() + Math.random(), speaker, text, round: roundNum };
    msgsRef.current = [...msgsRef.current, msg];
    setMessages(prev => [...prev, msg]);

    if (cfg.useAudio) {
      setSpeakingAudio(true);
      const voiceId = cfg[`${speaker.toLowerCase()}Voice`];
      try {
        const url = await callElevenLabs(text, voiceId);
        await playAudio(url);
      } catch (e) {
        console.warn("TTS error:", e.message);
      }
      setSpeakingAudio(false);
    }
  }

  async function startDebate() {
    stopRef.current = false;
    msgsRef.current = [];
    setMessages([]);
    setError("");
    setRound(0);
    setPhase("debate");

    const ORDER = [
      { name: "HERALD", promptKey: "heraldPrompt" },
      { name: "AXIOM",  promptKey: "axiomPrompt"  },
      { name: "PRAGMA", promptKey: "pragmaPrompt" },
    ];

    try {
      // Opening by HERALD
      setActiveSpeaker("HERALD");
      setStatus("HERALD otwiera debatę...");
      const openingSystem = cfg.heraldPrompt +
        `\n\nTemat debaty: "${cfg.topic}"\nTo jest otwarcie debaty — przywitaj widzów i przedstaw temat w sposób budujący napięcie. Jedno lub dwa zdania.`;
      const opening = await callClaude(openingSystem, "");
      await addAndSpeak("HERALD", opening, 0);

      // Rounds
      for (let r = 1; r <= cfg.rounds; r++) {
        if (stopRef.current) break;
        setRound(r);

        // HERALD zadaje pytanie
        setActiveSpeaker("HERALD");
        setStatus(`HERALD formułuje pytanie... (Runda ${r}/${cfg.rounds})`);
        const heraldText = await callClaude(cfg.heraldPrompt, buildTranscript());
        await addAndSpeak("HERALD", heraldText, r);

        // AXIOM odpowiada
        if (stopRef.current) break;
        setActiveSpeaker("AXIOM");
        setStatus(`AXIOM formułuje odpowiedź...`);
        const isLastAxiom = r === cfg.rounds;
        const axiomExtra = isLastAxiom ? "\n\nTo jest OSTATNIA runda. Zakończ mocnym, pamiętnym jednym zdaniem podsumowania." : "";
        const axiomText = await callClaude(cfg.axiomPrompt + axiomExtra, buildTranscript());
        await addAndSpeak("AXIOM", axiomText, r);

        // PRAGMA przerywa? (~60% rund od rundy 2)
        if (!stopRef.current && r >= 2) {
          const shouldInterrupt = Math.random() > 0.4;
          if (shouldInterrupt) {
            setActiveSpeaker("PRAGMA");
            setStatus(`PRAGMA przerywa...`);
            const interjectionPrompt = cfg.pragmaPrompt +
              `\n\nUWAGA: To jest PRZERWANIE — reagujesz natychmiast na ostatnie zdanie AXIOM, jeszcze zanim HERALD zada pytanie. Max 1-2 zdania. Ostre, konkretne. Zacznij od czegoś jak "—Przepraszam," lub "—Chwileczkę!" lub "—To nieprawda i pan to wie."`;
            const interjection = await callClaude(interjectionPrompt, buildTranscript());
            await addAndSpeak("PRAGMA", `— ${interjection}`, r);
          }
        }

        // PRAGMA odpowiada normalnie
        if (stopRef.current) break;
        setActiveSpeaker("PRAGMA");
        setStatus(`PRAGMA formułuje odpowiedź...`);
        const isLastPragma = r === cfg.rounds;
        const pragmaExtra = isLastPragma ? "\n\nTo jest OSTATNIA runda. Zakończ mocnym, pamiętnym jednym zdaniem podsumowania." : "";
        const pragmaText = await callClaude(cfg.pragmaPrompt + pragmaExtra, buildTranscript());
        await addAndSpeak("PRAGMA", pragmaText, r);

        // AXIOM przerywa? (~40% rund od rundy 2)
        if (!stopRef.current && r >= 2) {
          const shouldInterrupt = Math.random() > 0.6;
          if (shouldInterrupt) {
            setActiveSpeaker("AXIOM");
            setStatus(`AXIOM przerywa...`);
            const interjectionPrompt = cfg.axiomPrompt +
              `\n\nUWAGA: To jest PRZERWANIE — reagujesz natychmiast na ostatnie zdanie PRAGMA, emocjonalnie i krótko. Max 1-2 zdania. Możesz być oburzony, sarkastyczny, niedowierzający. Zacznij od czegoś jak "—Niesamowite." lub "—Naprawdę?" lub "—To jest właśnie problem z tym podejściem!"`;
            const interjection = await callClaude(interjectionPrompt, buildTranscript());
            await addAndSpeak("AXIOM", `— ${interjection}`, r);
          }
        }
      }

      // Closing by HERALD
      if (!stopRef.current) {
        setActiveSpeaker("HERALD");
        setStatus("HERALD zamyka debatę...");
        const closingSystem = cfg.heraldPrompt +
          "\n\nTo jest ZAMKNIĘCIE debaty. Podsumuj ją w 1-2 ironicznych zdaniach i pożegnaj widzów.";
        const closing = await callClaude(closingSystem, buildTranscript());
        await addAndSpeak("HERALD", closing, 0);
      }
    } catch (e) {
      setError("Błąd: " + e.message);
    }

    setActiveSpeaker(null);
    setStatus("");
    setPhase("ended");
  }

  function stopDebate() {
    stopRef.current = true;
  }

  async function runJudge() {
    setJudging(true);
    setVerdict(null);

    const judgePrompt = `Jesteś JUDGE — niezależnym sędzią debaty. Twoja ocena musi być obiektywna i odporna na bias ideologiczny.

ZASADA KRYTYCZNA: Nie oceniasz kto MA RACJĘ w kwestii UFO. Oceniasz kto LEPIEJ ARGUMENTOWAŁ.
Słaby argument na rzecz prawdziwej tezy przegrywa z mocnym argumentem na rzecz fałszywej tezy.

KRYTERIA OCENY (każde 0-10):
1. SIŁA ARGUMENTÓW — konkretność, cytowanie weryfikowalnych faktów, logiczna struktura
2. ODPIERANIE KONTRARGUMENTÓW — czy reagował na to co mówił przeciwnik, czy budował straw-manny
3. SPÓJNOŚĆ — czy nie zaprzeczał sobie, czy utrzymał linię przez całą debatę
4. PERSWAZJA — czy niezdecydowany widz mógłby zmienić zdanie, niezależnie od własnych poglądów

ODPOWIEDZ WYŁĄCZNIE W JSON, bez żadnego dodatkowego tekstu, bez markdown, bez komentarzy:
{
  "axiom": { "argumenty": 0, "odpieranie": 0, "spojnosc": 0, "perswazja": 0, "suma": 0, "mocne": "", "slabe": "" },
  "pragma": { "argumenty": 0, "odpieranie": 0, "spojnosc": 0, "perswazja": 0, "suma": 0, "mocne": "", "slabe": "" },
  "winner": "AXIOM lub PRAGMA",
  "margin": "dominating lub clear lub narrow",
  "uzasadnienie": "2-3 zdania",
  "mvp_argument": "najlepszy argument całej debaty"
}`;

    try {
      const res = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: judgePrompt,
          messages: [{ role: "user", content: `Oto pełny transkrypt debaty do oceny:\n\n${buildTranscript()}\n\nOceń debatę zgodnie z instrukcją. Odpowiedz TYLKO JSON.` }],
        }),
      });
      const data = await res.json();
      const raw = data.content[0].text.trim();
      const clean = raw.replace(/```json|```/g, "").trim();
      setVerdict(JSON.parse(clean));
    } catch (e) {
      setVerdict({ error: "Błąd parsowania oceny: " + e.message });
    }
    setJudging(false);
  }

  // ── RENDER ──

  const css = `
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
    @keyframes bar { from { transform: scaleY(0.3); } to { transform: scaleY(1); } }
    @keyframes scanline {
      0% { transform: translateY(-100%); }
      100% { transform: translateY(100vh); }
    }
    * { box-sizing: border-box; }
    ::-webkit-scrollbar { width: 4px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 2px; }
  `;

  return (
    <div style={{ minHeight: "100vh", background: "#07070f", color: "#fff", fontFamily: "'Courier New', monospace", position: "relative" }}>
      <style>{css}</style>

      {/* Scanline effect */}
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, height: 2,
        background: "linear-gradient(transparent, rgba(0,229,255,0.03), transparent)",
        animation: "scanline 8s linear infinite",
        pointerEvents: "none", zIndex: 100,
      }} />

      {/* Header */}
      <div style={{
        padding: "20px 24px 16px",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: 4, color: "rgba(255,255,255,0.3)", marginBottom: 2 }}>
            ALCHEME.IO / DEBATE ENGINE
          </div>
          <div style={{ fontSize: 20, fontWeight: "bold", letterSpacing: 2, color: "#fff" }}>
            AI ARENA
          </div>
        </div>
        {phase === "debate" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#ff3b3b", boxShadow: "0 0 8px #ff3b3b", animation: "pulse 1s infinite" }} />
            <span style={{ fontSize: 11, letterSpacing: 3, color: "#ff3b3b" }}>ON AIR</span>
          </div>
        )}
      </div>

      <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px" }}>

        {/* SETUP PHASE */}
        {phase === "setup" && (
          <div>
            <div style={{ marginBottom: 24, fontSize: 12, color: "rgba(255,255,255,0.3)", letterSpacing: 1, lineHeight: 1.6 }}>
              Skonfiguruj debatę. Każdy uczestnik może wkleić własny system prompt dla swojego agenta.
            </div>

            <SetupSection title="▸ TEMAT I PARAMETRY" defaultOpen={true}>
              <Label>TEMAT DEBATY</Label>
              <Input value={cfg.topic} onChange={v => set("topic", v)} placeholder="Temat debaty..." />

              <Label>LICZBA RUND</Label>
              <div style={{ display: "flex", gap: 8 }}>
                {[3, 4, 5, 6].map(n => (
                  <button key={n} onClick={() => set("rounds", n)} style={{
                    padding: "8px 16px", borderRadius: 6, cursor: "pointer",
                    background: cfg.rounds === n ? "rgba(0,229,255,0.15)" : "rgba(255,255,255,0.04)",
                    border: `1px solid ${cfg.rounds === n ? "#00e5ff" : "rgba(255,255,255,0.1)"}`,
                    color: cfg.rounds === n ? "#00e5ff" : "rgba(255,255,255,0.5)",
                    fontFamily: "'Courier New', monospace", fontSize: 14, fontWeight: "bold",
                  }}>{n}</button>
                ))}
              </div>
            </SetupSection>

            <SetupSection title="▸ PROMPT: HERALD (moderator)">
              <Textarea value={cfg.heraldPrompt} onChange={v => set("heraldPrompt", v)} rows={5} />
            </SetupSection>

            <SetupSection title="▸ PROMPT: AXIOM (UFO entuzjasta)">
              <Textarea value={cfg.axiomPrompt} onChange={v => set("axiomPrompt", v)} rows={7} />
            </SetupSection>

            <SetupSection title="▸ PROMPT: PRAGMA (sceptyk)">
              <Textarea value={cfg.pragmaPrompt} onChange={v => set("pragmaPrompt", v)} rows={7} />
            </SetupSection>

            <SetupSection title="▸ AUDIO (ElevenLabs)">
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <div onClick={() => set("useAudio", !cfg.useAudio)} style={{
                  width: 42, height: 24, borderRadius: 12, cursor: "pointer",
                  background: cfg.useAudio ? "rgba(0,229,255,0.4)" : "rgba(255,255,255,0.1)",
                  border: `1px solid ${cfg.useAudio ? "#00e5ff" : "rgba(255,255,255,0.2)"}`,
                  position: "relative", transition: "all 0.3s",
                }}>
                  <div style={{
                    position: "absolute", top: 3, left: cfg.useAudio ? 21 : 3,
                    width: 16, height: 16, borderRadius: "50%",
                    background: cfg.useAudio ? "#00e5ff" : "rgba(255,255,255,0.4)",
                    transition: "all 0.3s",
                  }} />
                </div>
                <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", letterSpacing: 1 }}>
                  {cfg.useAudio ? "AUDIO WŁĄCZONE" : "AUDIO WYŁĄCZONE (tylko tekst)"}
                </span>
              </div>
              {cfg.useAudio && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                  {["herald", "axiom", "pragma"].map(name => (
                    <div key={name}>
                      <Label>VOICE ID: {name.toUpperCase()}</Label>
                      <Input value={cfg[`${name}Voice`]} onChange={v => set(`${name}Voice`, v)} placeholder="Voice ID..." />
                    </div>
                  ))}
                </div>
              )}
            </SetupSection>

            <button onClick={startDebate} style={{
              width: "100%", padding: "16px", marginTop: 8,
              background: "linear-gradient(135deg, rgba(0,229,255,0.15), rgba(255,149,0,0.1))",
              border: "1px solid rgba(0,229,255,0.4)",
              borderRadius: 8, cursor: "pointer",
              color: "#00e5ff", fontFamily: "'Courier New', monospace",
              fontSize: 14, fontWeight: "bold", letterSpacing: 4,
              boxShadow: "0 0 20px rgba(0,229,255,0.1)",
              transition: "all 0.3s",
            }}>
              ▶ ROZPOCZNIJ DEBATĘ
            </button>
          </div>
        )}

        {/* DEBATE / ENDED PHASE */}
        {(phase === "debate" || phase === "ended") && (
          <div>
            {/* Topic banner */}
            <div style={{
              padding: "12px 16px", marginBottom: 20,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 6, fontSize: 13, color: "rgba(255,255,255,0.5)",
              lineHeight: 1.5,
            }}>
              <span style={{ fontSize: 9, letterSpacing: 3, color: "rgba(255,255,255,0.25)", display: "block", marginBottom: 4 }}>TEMAT</span>
              {cfg.topic}
            </div>

            {/* Speaker cards */}
            <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
              {["HERALD", "AXIOM", "PRAGMA"].map(name => (
                <SpeakerCard
                  key={name}
                  name={name}
                  active={activeSpeaker === name}
                  speaking={activeSpeaker === name && speakingAudio}
                />
              ))}
            </div>

            {/* Round progress */}
            {phase === "debate" && round > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 10, letterSpacing: 2, color: "rgba(255,255,255,0.3)" }}>
                  <span>RUNDA {round} / {cfg.rounds}</span>
                  <span>{status}</span>
                </div>
                <div style={{ height: 2, background: "rgba(255,255,255,0.07)", borderRadius: 1 }}>
                  <div style={{
                    height: "100%", borderRadius: 1,
                    background: "linear-gradient(90deg, #00e5ff, #ff9500)",
                    width: `${(round / cfg.rounds) * 100}%`,
                    transition: "width 0.5s ease",
                  }} />
                </div>
              </div>
            )}

            {/* Thinking indicator */}
            {phase === "debate" && activeSpeaker && !speakingAudio && (
              <div style={{
                padding: "10px 14px", marginBottom: 14,
                background: `${SPEAKER[activeSpeaker].glow}`,
                border: `1px solid ${SPEAKER[activeSpeaker].color}33`,
                borderRadius: 6, fontSize: 11, letterSpacing: 2,
                color: SPEAKER[activeSpeaker].color,
                display: "flex", alignItems: "center", gap: 10,
              }}>
                <div style={{ display: "flex", gap: 3 }}>
                  {[0,1,2].map(i => (
                    <div key={i} style={{
                      width: 4, height: 4, borderRadius: "50%",
                      background: SPEAKER[activeSpeaker].color,
                      animation: `pulse 1s ${i*0.2}s infinite`,
                    }} />
                  ))}
                </div>
                {activeSpeaker} FORMUŁUJE ODPOWIEDŹ
              </div>
            )}

            {/* Messages */}
            <div style={{ minHeight: 200 }}>
              {messages.map((msg, i) => (
                <Message key={msg.id} msg={msg} isNew={i === messages.length - 1} />
              ))}
              <div ref={endRef} />
            </div>

            {/* Error */}
            {error && (
              <div style={{
                padding: "12px 16px", marginTop: 16,
                background: "rgba(255,59,59,0.1)", border: "1px solid rgba(255,59,59,0.3)",
                borderRadius: 6, fontSize: 12, color: "#ff6b6b",
              }}>
                ⚠ {error}
              </div>
            )}

            {/* Controls */}
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              {phase === "debate" && (
                <button onClick={stopDebate} style={{
                  padding: "12px 20px", borderRadius: 6, cursor: "pointer",
                  background: "rgba(255,59,59,0.1)", border: "1px solid rgba(255,59,59,0.3)",
                  color: "#ff6b6b", fontFamily: "'Courier New', monospace",
                  fontSize: 12, letterSpacing: 2,
                }}>
                  ■ ZATRZYMAJ
                </button>
              )}
              {phase === "ended" && (
                <>
                  <button onClick={() => { setPhase("setup"); setMessages([]); msgsRef.current = []; setRound(0); setVerdict(null); }} style={{
                    flex: 1, padding: "12px 20px", borderRadius: 6, cursor: "pointer",
                    background: "rgba(0,229,255,0.08)", border: "1px solid rgba(0,229,255,0.3)",
                    color: "#00e5ff", fontFamily: "'Courier New', monospace",
                    fontSize: 12, letterSpacing: 2,
                  }}>
                    ← NOWA DEBATA
                  </button>
                  <button onClick={startDebate} style={{
                    flex: 1, padding: "12px 20px", borderRadius: 6, cursor: "pointer",
                    background: "rgba(255,149,0,0.08)", border: "1px solid rgba(255,149,0,0.3)",
                    color: "#ff9500", fontFamily: "'Courier New', monospace",
                    fontSize: 12, letterSpacing: 2,
                  }}>
                    ↻ POWTÓRZ TEN TEMAT
                  </button>
                </>
              )}
            </div>

            {phase === "ended" && !error && (
              <div style={{
                marginTop: 20, padding: "12px 16px",
                background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 6, fontSize: 11, color: "rgba(255,255,255,0.3)", letterSpacing: 1, textAlign: "center",
              }}>
                ✓ DEBATA ZAKOŃCZONA · {messages.length} WYPOWIEDZI · {cfg.rounds} RUND
              </div>
            )}

            {/* JUDGE PANEL */}
            {phase === "ended" && !error && (
              <div style={{ marginTop: 24 }}>
                {!verdict && !judging && (
                  <button onClick={runJudge} style={{
                    width: "100%", padding: "14px",
                    background: "linear-gradient(135deg, rgba(255,215,0,0.1), rgba(255,149,0,0.08))",
                    border: "1px solid rgba(255,215,0,0.35)",
                    borderRadius: 8, cursor: "pointer",
                    color: "#ffd700", fontFamily: "'Courier New', monospace",
                    fontSize: 13, fontWeight: "bold", letterSpacing: 3,
                    boxShadow: "0 0 20px rgba(255,215,0,0.08)",
                  }}>
                    ⚖ OGŁOŚ ZWYCIĘZCĘ
                  </button>
                )}

                {judging && (
                  <div style={{
                    padding: "20px", textAlign: "center",
                    border: "1px solid rgba(255,215,0,0.2)", borderRadius: 8,
                    background: "rgba(255,215,0,0.04)",
                  }}>
                    <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 10 }}>
                      {[0,1,2].map(i => (
                        <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "#ffd700", animation: `pulse 1s ${i*0.2}s infinite` }} />
                      ))}
                    </div>
                    <div style={{ fontSize: 11, letterSpacing: 3, color: "rgba(255,215,0,0.6)" }}>JUDGE ANALIZUJE DEBATĘ...</div>
                  </div>
                )}

                {verdict && !verdict.error && (() => {
                  const winner = verdict.winner;
                  const loser = winner === "AXIOM" ? "PRAGMA" : "AXIOM";
                  const winColor = SPEAKER[winner]?.color || "#ffd700";
                  const marginLabel = { dominating: "MIAŻDŻĄCA PRZEWAGA", clear: "WYRAŹNA PRZEWAGA", narrow: "NIEZNACZNA PRZEWAGA" }[verdict.margin] || verdict.margin;

                  const ScoreBar = ({ label, val, color }) => (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                        <span style={{ fontSize: 10, letterSpacing: 2, color: "rgba(255,255,255,0.4)" }}>{label}</span>
                        <span style={{ fontSize: 11, fontWeight: "bold", color: "rgba(255,255,255,0.7)" }}>{val}/10</span>
                      </div>
                      <div style={{ height: 3, background: "rgba(255,255,255,0.07)", borderRadius: 2 }}>
                        <div style={{ height: "100%", borderRadius: 2, background: `linear-gradient(90deg, ${color}, ${color}88)`, width: `${val * 10}%`, transition: "width 1s ease" }} />
                      </div>
                    </div>
                  );

                  return (
                    <div style={{ border: `1px solid ${winColor}55`, borderRadius: 8, overflow: "hidden", boxShadow: `0 0 30px ${winColor}15` }}>
                      <div style={{ padding: "20px 24px", background: `linear-gradient(135deg, ${winColor}18, rgba(0,0,0,0))`, borderBottom: `1px solid ${winColor}33`, textAlign: "center" }}>
                        <div style={{ fontSize: 10, letterSpacing: 4, color: "rgba(255,255,255,0.3)", marginBottom: 6 }}>WERDYKT · {marginLabel}</div>
                        <div style={{ fontSize: 28, fontWeight: "bold", letterSpacing: 4, color: winColor, textShadow: `0 0 20px ${winColor}`, marginBottom: 4 }}>{winner}</div>
                        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", letterSpacing: 1 }}>{SPEAKER[winner]?.role}</div>
                        <div style={{ marginTop: 14, fontSize: 13, color: "rgba(255,255,255,0.7)", lineHeight: 1.65, fontFamily: "Georgia, serif", maxWidth: 480, margin: "14px auto 0" }}>
                          {verdict.uzasadnienie}
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
                        {[winner, loser].map((name, idx) => {
                          const sc = verdict[name.toLowerCase()];
                          const col = SPEAKER[name]?.color;
                          return (
                            <div key={name} style={{ padding: "20px", borderRight: idx === 0 ? "1px solid rgba(255,255,255,0.06)" : "none", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                              <div style={{ fontSize: 11, letterSpacing: 3, color: col, fontWeight: "bold", marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <span>{name}</span>
                                <span style={{ fontSize: 18, color: col, textShadow: `0 0 10px ${col}` }}>{sc?.suma}/40</span>
                              </div>
                              <ScoreBar label="ARGUMENTY" val={sc?.argumenty} color={col} />
                              <ScoreBar label="ODPIERANIE" val={sc?.odpieranie} color={col} />
                              <ScoreBar label="SPÓJNOŚĆ" val={sc?.spojnosc} color={col} />
                              <ScoreBar label="PERSWAZJA" val={sc?.perswazja} color={col} />
                              <div style={{ marginTop: 12, fontSize: 11, lineHeight: 1.5 }}>
                                <div style={{ color: "#4caf50", marginBottom: 4 }}>↑ {sc?.mocne}</div>
                                <div style={{ color: "#ff6b6b" }}>↓ {sc?.slabe}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div style={{ padding: "16px 20px", background: "rgba(255,215,0,0.04)", borderTop: "1px solid rgba(255,215,0,0.1)" }}>
                        <div style={{ fontSize: 9, letterSpacing: 3, color: "rgba(255,215,0,0.5)", marginBottom: 6 }}>ARGUMENT DEBATY</div>
                        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.65)", fontFamily: "Georgia, serif", lineHeight: 1.6 }}>"{verdict.mvp_argument}"</div>
                      </div>
                    </div>
                  );
                })()}

                {verdict?.error && (
                  <div style={{ padding: 16, color: "#ff6b6b", fontSize: 12 }}>⚠ {verdict.error}</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
