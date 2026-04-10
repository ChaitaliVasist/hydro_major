import { useState, useEffect, useRef, useCallback } from "react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, RadialBarChart, RadialBar, PolarGrid
} from "recharts";

// ─── SENSOR RANGES ────────────────────────────────────────────────────────────
const SENSOR_RANGES = {
  ph:          { min: 5.5,  max: 6.8,  unit: "",      label: "pH" },
  ec:          { min: 1.2,  max: 2.4,  unit: "mS/cm", label: "EC" },
  waterTemp:   { min: 18,   max: 26,   unit: "°C",    label: "Water Temp" },
  airTemp:     { min: 22,   max: 30,   unit: "°C",    label: "Air Temp" },
  humidity:    { min: 55,   max: 80,   unit: "%",     label: "Humidity" },
  doLevel:     { min: 6.0,  max: 9.0,  unit: "mg/L",  label: "DO Level" },
  lightLevel:  { min: 400,  max: 800,  unit: "µmol",  label: "Light PPFD" },
  nutrientN:   { min: 150,  max: 250,  unit: "ppm",   label: "Nitrogen (N)" },
  nutrientP:   { min: 30,   max: 60,   unit: "ppm",   label: "Phosphorus (P)" },
  nutrientK:   { min: 150,  max: 250,  unit: "ppm",   label: "Potassium (K)" },
};

const PLANTS = ["Chili", "Basil", "Cherry Tomato"];

// ─── SEED DATA GENERATOR ─────────────────────────────────────────────────────
function generateSensorReading(plant, prevReading = null) {
  const base = {
    Chili:         { ph: 6.0, ec: 2.0, waterTemp: 23, airTemp: 27, humidity: 68, doLevel: 7.5, lightLevel: 620, nutrientN: 200, nutrientP: 45, nutrientK: 200 },
    Basil:         { ph: 6.2, ec: 1.6, waterTemp: 22, airTemp: 25, humidity: 72, doLevel: 7.8, lightLevel: 550, nutrientN: 180, nutrientP: 40, nutrientK: 180 },
    "Cherry Tomato": { ph: 5.9, ec: 2.2, waterTemp: 24, airTemp: 28, humidity: 65, doLevel: 7.2, lightLevel: 680, nutrientN: 220, nutrientP: 50, nutrientK: 220 },
  };
  const b = base[plant];
  const jitter = (v, range) => +(v + (Math.random() - 0.5) * range).toFixed(2);
  const prev = prevReading || b;
  // Drift slowly from previous
  return {
    ph:          jitter(prev.ph,         0.3),
    ec:          jitter(prev.ec,         0.15),
    waterTemp:   jitter(prev.waterTemp,  0.8),
    airTemp:     jitter(prev.airTemp,    1.0),
    humidity:    jitter(prev.humidity,   3),
    doLevel:     jitter(prev.doLevel,    0.4),
    lightLevel:  jitter(prev.lightLevel, 30),
    nutrientN:   jitter(prev.nutrientN,  8),
    nutrientP:   jitter(prev.nutrientP,  3),
    nutrientK:   jitter(prev.nutrientK,  8),
    timestamp:   new Date().toISOString(),
  };
}

function initHistory(plant, points = 24) {
  const history = [];
  let reading = null;
  const now = Date.now();
  for (let i = points - 1; i >= 0; i--) {
    reading = generateSensorReading(plant, reading);
    const t = new Date(now - i * 6 * 60 * 60 * 1000);
    history.push({ ...reading, timestamp: t.toISOString(), label: t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
  }
  return history;
}

function isOutOfRange(key, value) {
  const r = SENSOR_RANGES[key];
  if (!r) return false;
  return value < r.min || value > r.max;
}

// ─── KNOW MORE DATA ───────────────────────────────────────────────────────────
const KNOW_MORE = [
  { title: "NFT (Nutrient Film Technique) Explained", type: "video", url: "https://youtu.be/Yh6aISs5sIo?si=EFL2jmAzRj2ycSNY", thumb: "🎬", desc: "A thin film of nutrient solution flows over plant roots in sloped channels. Ideal for leafy greens and herbs like Basil." },
  { title: "Deep Water Culture (DWC) Guide", type: "video", url: "https://youtu.be/KOZa_8SBLHw?si=M0JnsSVnKZscB1iT", thumb: "🎬", desc: "Plant roots are suspended in oxygenated nutrient solution. Great for Chili and Cherry Tomatoes due to robust root systems." },
  { title: "Hydroponics pH & EC Management", type: "article", url: "https://www.researchgate.net/publication/391020503_Optimizing_Hydroponic_Crop_Production_A_Multifaceted_Approach_to_EC_pH_and_Nutrient_Management", thumb: "📄", desc: "Learn to manage pH (5.5–6.8) and electrical conductivity for optimal nutrient uptake in your hydroponic system." },
  { title: "Kratky Method for Beginners", type: "video", url: "https://youtu.be/dcYZ4fP_3Wk?si=2ZxiwjDgt4hNV_cB", thumb: "🎬", desc: "A passive, no-pump hydroponic technique perfect for small-scale herb growing like Basil." },
  { title: "Growing Chili Hydroponically", type: "article", url: "https://ezgardentips.com/how-to-use-hydroponics-to-grow-chillies.html", thumb: "📄", desc: "Detailed guide on nutrient requirements, EC levels, and light schedules for hydroponic chili production." },
  { title: "Cherry Tomatoes in Hydroponics", type: "video", url: "https://youtu.be/H70uEFIHyoY?si=YoavX_6bw2baUUnB", thumb: "🎬", desc: "Complete grow guide covering training, pruning, and nutrient management for hydroponic cherry tomatoes." },
  { title: "Dissolved Oxygen in Hydroponics", type: "article", url: "https://www.sciencedirect.com/science/article/pii/S1474667015310727", thumb: "📄", desc: "Why dissolved oxygen (DO > 6 mg/L) is critical for root health and how to maintain it." },
  { title: "LED Lighting for Indoor Plants", type: "video", url: "https://youtu.be/kw5qC0J0_Lc?si=hZR-7Y_LkKJq3v5C", thumb: "🎬", desc: "Understanding PPFD (400–800 µmol) and photoperiod requirements for chili, basil, and tomatoes." },
];

// ─── HYDRO KNOWLEDGE BASE (for CAGbot) ───────────────────────────────────────
const HYDRO_KNOWLEDGE = `
You are HydroBot, an expert AI assistant for hydroponic farming. You have deep knowledge about:

PLANTS IN THIS SYSTEM:
- Chili: pH 5.8-6.3, EC 2.0-3.5, water temp 20-25°C, needs high PPFD 600-800µmol, 16hr photoperiod
- Basil: pH 5.5-6.5, EC 0.7-1.4, water temp 18-22°C, moderate light 400-600µmol, sensitive to cold
- Cherry Tomato: pH 5.8-6.3, EC 2.0-5.0, water temp 18-22°C, high PPFD 600-800µmol, fruiting needs high K

HYDROPONIC TECHNIQUES:
- NFT (Nutrient Film Technique): Thin film flows over roots in channels. Low water usage, good oxygenation. Best for leafy plants and herbs.
- DWC (Deep Water Culture): Roots submerged in oxygenated solution. Fast growth, good for fruiting plants (tomato, chili).
- Kratky: Passive DWC, no pump. Simple, low maintenance. Ideal for basil.
- Ebb & Flow: Periodic flooding/draining of grow bed. Versatile, works well for all three plants.
- Aeroponics: Roots misted with nutrient solution. Fastest growth, highest oxygenation, complex setup.
- RDWC (Recirculating DWC): Multiple buckets connected. Suitable for chili and tomato at scale.

NUTRIENT MANAGEMENT:
- NPK ratios: Vegetative growth needs high N (150-250ppm); flowering/fruiting needs high P and K
- Calcium and Magnesium are critical micronutrients - deficiency causes blossom end rot in tomatoes
- EC (Electrical Conductivity) measures nutrient concentration: seedlings 0.8-1.2, vegetative 1.2-2.0, fruiting 2.0-3.5
- pH affects nutrient availability; iron becomes unavailable above pH 7.0; phosphorus locks out below 5.5

WATER QUALITY:
- Dissolved Oxygen (DO): Should be >6mg/L; roots suffocate below 4mg/L. Air stones and waterfalls help.
- Water temperature: Warm water (>26°C) holds less oxygen. Keep 18-22°C ideally.
- TDS (Total Dissolved Solids) correlates with EC. 1 EC ≈ 640-700 ppm TDS.

COMMON PROBLEMS:
- Root rot: Brown slimy roots, usually from low DO or high temp. Use beneficial bacteria (Hydroguard).
- Nutrient deficiency: Yellowing leaves (N), purple stems (P), leaf edges brown (K).
- Tip burn: Calcium deficiency or poor airflow; common in basil and lettuce.
- Algae growth: Green slime from light leaks. Keep reservoir dark.
- pH fluctuations: Normal daily swings ±0.3. Large swings indicate nutrient imbalance.

ENVIRONMENT:
- VPD (Vapour Pressure Deficit): Optimal 0.8-1.2 kPa for most plants. High VPD causes wilting, low causes disease.
- CO2 enrichment: 1000-1500 ppm boosts growth by 20-30%. 400ppm (ambient) is baseline.
- Air circulation: Prevents fungal disease, strengthens stems, improves CO2 distribution.

SENSOR DATA INTERPRETATION:
The dashboard tracks: pH, EC, water temperature, air temperature, humidity, dissolved oxygen, light (PPFD), and NPK nutrient levels.
Alert thresholds are built-in - out-of-range values trigger alerts for immediate attention.
`;

// ─── COMPONENTS ───────────────────────────────────────────────────────────────
const StatusBadge = ({ value, sensorKey }) => {
  const out = isOutOfRange(sensorKey, value);
  return (
    <span style={{
      display: "inline-block",
      width: 8, height: 8, borderRadius: "50%",
      background: out ? "#ef4444" : "#22c55e",
      marginRight: 6,
      boxShadow: out ? "0 0 6px #ef4444" : "0 0 6px #22c55e",
      animation: out ? "pulse 1.2s infinite" : "none",
    }} />
  );
};

const SensorCard = ({ sensorKey, value, prevValue }) => {
  const r = SENSOR_RANGES[sensorKey];
  const out = isOutOfRange(sensorKey, value);
  const trend = prevValue !== undefined ? (value > prevValue ? "↑" : value < prevValue ? "↓" : "→") : "→";
  const trendColor = trend === "↑" ? "#22c55e" : trend === "↓" ? "#ef4444" : "#94a3b8";
  const pct = Math.min(100, Math.max(0, ((value - r.min) / (r.max - r.min)) * 100));

  return (
    <div style={{
      background: out
        ? "linear-gradient(135deg, rgba(239,68,68,0.12) 0%, rgba(15,23,42,0.95) 100%)"
        : "linear-gradient(135deg, rgba(20,184,166,0.08) 0%, rgba(15,23,42,0.95) 100%)",
      border: `1px solid ${out ? "rgba(239,68,68,0.4)" : "rgba(20,184,166,0.2)"}`,
      borderRadius: 12,
      padding: "14px 16px",
      position: "relative",
      overflow: "hidden",
      transition: "all 0.3s ease",
    }}>
      {out && (
        <div style={{
          position: "absolute", top: 6, right: 8,
          background: "#ef4444", color: "#fff",
          fontSize: 9, fontWeight: 700, padding: "2px 6px",
          borderRadius: 4, letterSpacing: 1,
          animation: "pulse 1.5s infinite",
        }}>ALERT</div>
      )}
      <div style={{ fontSize: 11, color: "#64748b", marginBottom: 4, fontFamily: "monospace", letterSpacing: 1 }}>
        {r.label.toUpperCase()}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <span style={{ fontSize: 26, fontWeight: 700, color: out ? "#ef4444" : "#f0fdf4", fontFamily: "monospace" }}>
          {value}
        </span>
        <span style={{ fontSize: 13, color: "#64748b" }}>{r.unit}</span>
        <span style={{ fontSize: 16, color: trendColor, marginLeft: "auto" }}>{trend}</span>
      </div>
      <div style={{ marginTop: 8, height: 4, background: "rgba(255,255,255,0.08)", borderRadius: 4, overflow: "hidden" }}>
        <div style={{
          height: "100%", width: `${pct}%`,
          background: out ? "#ef4444" : "linear-gradient(90deg, #14b8a6, #22c55e)",
          borderRadius: 4, transition: "width 0.8s ease",
        }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3, fontSize: 10, color: "#475569" }}>
        <span>{r.min}{r.unit}</span>
        <span style={{ color: "#64748b" }}>optimal range</span>
        <span>{r.max}{r.unit}</span>
      </div>
    </div>
  );
};

// ─── CHATBOT ─────────────────────────────────────────────────────────────────
function ChatBot({ mode, currentData, plant }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: mode === "rag"
      ? `🌿 Hi! I'm HydroRAG — I retrieve answers from the hydroponics knowledge base. Ask me about NFT, DWC, pH management, nutrients, or plant care for ${plant}!`
      : `🤖 Hi! I'm HydroCAG — I analyze your live sensor data and provide context-aware guidance. Ask me anything about your current ${plant} readings!`
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
  if (!input.trim() || loading) return;

  const userMsg = input.trim();
  const msg = userMsg.toLowerCase();

  setInput("");
  setMessages(prev => [...prev, { role: "user", content: userMsg }]);
  setLoading(true);

  const generateResponse = () => {
    // =========================
    // 📚 RAG MODE (Knowledge)
    // =========================
    if (mode === "rag") {

      if (msg.includes("ph")) {
        return "pH is critical in hydroponics. The ideal range is 5.5–6.8. Below 5.5, nutrients like phosphorus become unavailable, while above 6.8, iron and calcium uptake drops. Regular monitoring and adjustment using pH Up/Down solutions is essential.";
      }

      if (msg.includes("ec") || msg.includes("nutrient strength")) {
        return "EC (Electrical Conductivity) measures nutrient concentration. Typical ranges: seedlings (0.8–1.2), vegetative (1.2–2.0), fruiting (2.0–3.5 mS/cm). High EC can cause nutrient burn, while low EC leads to deficiencies.";
      }

      if (msg.includes("nft")) {
        return "NFT (Nutrient Film Technique) uses a thin stream of nutrient solution flowing over roots. It provides excellent oxygenation and is ideal for leafy crops like basil and lettuce. However, pump failure can quickly damage plants.";
      }

      if (msg.includes("dwc")) {
        return "DWC (Deep Water Culture) suspends roots in oxygenated nutrient solution. It promotes rapid growth and is ideal for fruiting plants like chili and tomatoes. Maintaining dissolved oxygen above 6 mg/L is critical.";
      }

      if (msg.includes("kratky")) {
        return "The Kratky method is a passive hydroponic system that requires no pumps. Plants sit above a nutrient reservoir and roots grow downward. It’s simple and great for beginners, especially for basil.";
      }

      if (msg.includes("oxygen") || msg.includes("do")) {
        return "Dissolved oxygen should be above 6 mg/L. Low oxygen levels can suffocate roots and lead to root rot. Use air stones or waterfalls to increase oxygenation.";
      }

      if (msg.includes("light")) {
        return "Light intensity is measured as PPFD. Most hydroponic crops need 400–800 µmol/m²/s. Chili and tomatoes require higher light levels, while basil can tolerate moderate light.";
      }

      if (msg.includes("nutrient") || msg.includes("npk")) {
        return "Plants need Nitrogen (N) for leaf growth, Phosphorus (P) for roots and flowering, and Potassium (K) for fruiting. Adjust ratios depending on growth stage — more N in vegetative phase, more P and K in flowering.";
      }

      if (msg.includes("temperature")) {
        return "Water temperature should ideally be 18–22°C. Warmer water reduces oxygen levels and increases risk of root diseases. Air temperature should be 22–30°C depending on plant type.";
      }

      if (msg.includes("humidity")) {
        return "Humidity should be between 55–80%. High humidity increases disease risk, while low humidity causes excessive transpiration and plant stress.";
      }

      return "Hydroponics is a soil-less growing method where nutrients are delivered through water. You can ask about pH, EC, NFT, DWC, lighting, nutrients, or troubleshooting issues.";
    }

    // =========================
    // 🤖 CAG MODE (Data-aware)
    // =========================
    if (mode === "cag") {
      const d = currentData;

      let issues = [];

      if (d.ph < 5.5) {
        issues.push(`⚠️ pH (${d.ph}) is too low — risk of nutrient toxicity.`);
      } else if (d.ph > 6.8) {
        issues.push(`⚠️ pH (${d.ph}) is too high — nutrient lockout possible.`);
      }

      if (d.ec > 2.4) {
        issues.push(`⚠️ EC (${d.ec}) is high — risk of nutrient burn.`);
      } else if (d.ec < 1.2) {
        issues.push(`⚠️ EC (${d.ec}) is low — possible nutrient deficiency.`);
      }

      if (d.waterTemp > 26) {
        issues.push(`⚠️ Water temp (${d.waterTemp}°C) is high — oxygen drops.`);
      }

      if (d.doLevel < 6) {
        issues.push(`⚠️ Dissolved oxygen (${d.doLevel}) is low — root suffocation risk.`);
      }

      if (d.humidity > 80) {
        issues.push(`⚠️ Humidity (${d.humidity}%) is high — fungal disease risk.`);
      }

      if (d.lightLevel < 400) {
        issues.push(`⚠️ Light (${d.lightLevel}) is low — photosynthesis limited.`);
      }

      if (issues.length === 0) {
        return `✅ All sensor readings for ${plant} are within optimal ranges. Your hydroponic system is stable and plants should be growing efficiently. Keep monitoring regularly.`;
      }

      return `Here’s the current analysis for ${plant}:\n\n${issues.join("\n")}\n\n👉 Recommendation: Adjust parameters gradually and monitor changes over the next few hours.`;
    }

    return "I couldn't process that request.";
  };

  setTimeout(() => {
    const reply = generateResponse();
    setMessages(prev => [...prev, { role: "assistant", content: reply }]);
    setLoading(false);
  }, 800);
};

  return (
    <div style={{ display: "flex", flexDirection: "column", height: 420, background: "rgba(10,15,30,0.98)", borderRadius: 12, border: "1px solid rgba(20,184,166,0.2)", overflow: "hidden" }}>
      <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(20,184,166,0.15)", background: "rgba(20,184,166,0.06)", display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 18 }}>{mode === "rag" ? "📚" : "🤖"}</span>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#14b8a6" }}>{mode === "rag" ? "HydroRAG" : "HydroCAG"}</div>
          <div style={{ fontSize: 10, color: "#64748b" }}>{mode === "rag" ? "Knowledge Retrieval Bot" : "Context-Aware Analysis Bot"}</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: "#22c55e" }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", display: "inline-block", animation: "pulse 2s infinite" }} />
          LIVE
        </div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={{
              maxWidth: "82%", padding: "10px 14px", borderRadius: m.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
              background: m.role === "user" ? "rgba(20,184,166,0.2)" : "rgba(255,255,255,0.05)",
              border: `1px solid ${m.role === "user" ? "rgba(20,184,166,0.3)" : "rgba(255,255,255,0.08)"}`,
              fontSize: 13, color: "#e2e8f0", lineHeight: 1.5,
            }}>{m.content}</div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div style={{ padding: "10px 14px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "14px 14px 14px 4px", fontSize: 13, color: "#64748b" }}>
              <span style={{ animation: "pulse 1s infinite", display: "inline-block" }}>Thinking...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div style={{ padding: 12, borderTop: "1px solid rgba(20,184,166,0.15)", display: "flex", gap: 8 }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && send()}
          placeholder={mode === "rag" ? "Ask about hydroponics techniques..." : "Ask about your sensor readings..."}
          style={{
            flex: 1, padding: "8px 12px", background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(20,184,166,0.2)", borderRadius: 8,
            color: "#e2e8f0", fontSize: 13, outline: "none",
          }}
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          style={{
            padding: "8px 16px", background: input.trim() ? "rgba(20,184,166,0.8)" : "rgba(20,184,166,0.2)",
            border: "none", borderRadius: 8, color: "#fff", cursor: input.trim() ? "pointer" : "default",
            fontSize: 13, fontWeight: 600, transition: "all 0.2s",
          }}
        >Send</button>
      </div>
    </div>
  );
}

// ─── KNOW MORE PAGE ───────────────────────────────────────────────────────────
function KnowMorePage({ onBack }) {
  return (
    <div style={{ minHeight: "100vh", background: "#070d1a", color: "#e2e8f0", padding: "24px 32px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 32 }}>
          <button onClick={onBack} style={{ padding: "8px 16px", background: "rgba(20,184,166,0.15)", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 8, color: "#14b8a6", cursor: "pointer", fontSize: 13 }}>
            ← Back to Dashboard
          </button>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0, background: "linear-gradient(90deg, #14b8a6, #22c55e)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Hydroponics Learning Hub
            </h1>
            <p style={{ fontSize: 13, color: "#64748b", margin: "4px 0 0" }}>Curated resources for NFT, DWC, and advanced hydroponic techniques</p>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 20 }}>
          {KNOW_MORE.map((item, i) => (
            <div key={i} style={{
              background: "linear-gradient(135deg, rgba(20,184,166,0.06) 0%, rgba(15,23,42,0.98) 100%)",
              border: "1px solid rgba(20,184,166,0.2)", borderRadius: 14, overflow: "hidden",
              transition: "transform 0.2s, box-shadow 0.2s",
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = "0 12px 40px rgba(20,184,166,0.15)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "none"; e.currentTarget.style.boxShadow = "none"; }}
            >
              <div style={{ padding: "20px 20px 16px", display: "flex", gap: 14 }}>
                <div style={{ fontSize: 28, flexShrink: 0 }}>{item.thumb}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: item.type === "video" ? "#f97316" : "#3b82f6", fontWeight: 700, letterSpacing: 1, marginBottom: 6 }}>
                    {item.type.toUpperCase()}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#f0fdf4", marginBottom: 8, lineHeight: 1.4 }}>{item.title}</div>
                  <div style={{ fontSize: 12, color: "#64748b", lineHeight: 1.6 }}>{item.desc}</div>
                </div>
              </div>
              <div style={{ padding: "0 20px 16px" }}>
                <a href={item.url} target="_blank" rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 14px", background: "rgba(20,184,166,0.15)", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 7, color: "#14b8a6", fontSize: 12, fontWeight: 600, textDecoration: "none", transition: "background 0.2s" }}>
                  {item.type === "video" ? "▶ Watch Video" : "📖 Read Article"} ↗
                </a>
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 40, padding: 28, background: "rgba(20,184,166,0.05)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "#14b8a6", marginBottom: 16 }}>🌱 Plant-Specific Quick Reference</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
            {[
              { name: "🌶 Chili", system: "DWC / RDWC", ph: "5.8–6.3", ec: "2.0–3.5", temp: "22–28°C", light: "16h / 600–800µmol", tip: "Increase K during fruiting for better yield and capsaicin development" },
              { name: "🌿 Basil", system: "NFT / Kratky", ph: "5.5–6.5", ec: "0.7–1.4", temp: "18–24°C", light: "14h / 400–600µmol", tip: "Harvest frequently to prevent bolting; warm roots improve flavor compounds" },
              { name: "🍅 Cherry Tomato", system: "DWC / Ebb & Flow", ph: "5.8–6.3", ec: "2.0–5.0", temp: "20–26°C", light: "18h / 600–800µmol", tip: "Calcium & Magnesium supplementation critical; hand pollinate or use vibration" },
            ].map(p => (
              <div key={p.name} style={{ background: "rgba(10,15,30,0.8)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 10, padding: 16 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: "#f0fdf4", marginBottom: 12 }}>{p.name}</div>
                {[["System", p.system], ["pH", p.ph], ["EC", p.ec], ["Temp", p.temp], ["Light", p.light]].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                    <span style={{ color: "#64748b" }}>{k}</span>
                    <span style={{ color: "#14b8a6", fontFamily: "monospace" }}>{v}</span>
                  </div>
                ))}
                <div style={{ marginTop: 10, fontSize: 11, color: "#475569", fontStyle: "italic", lineHeight: 1.5, borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: 10 }}>
                  💡 {p.tip}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── DATASETS PAGE ────────────────────────────────────────────────────────────
function DatasetsPage({ onBack }) {
  return (
    <div style={{ minHeight: "100vh", background: "#070d1a", color: "#e2e8f0", padding: "24px 32px" }}>
      <div style={{ maxWidth: 800, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 32 }}>
          <button onClick={onBack} style={{ padding: "8px 16px", background: "rgba(20,184,166,0.15)", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 8, color: "#14b8a6", cursor: "pointer", fontSize: 13 }}>
            ← Back to Dashboard
          </button>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0, background: "linear-gradient(90deg, #14b8a6, #22c55e)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Datasets
          </h1>
        </div>
        <div style={{ background: "rgba(20,184,166,0.06)", border: "1px solid rgba(20,184,166,0.2)", borderRadius: 16, padding: 32, textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📊</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#14b8a6", marginBottom: 8 }}>Hydroponics Sensor Datasets</h2>
          <p style={{ color: "#64748b", fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
            Access the full historical sensor datasets including pH, EC, temperature, humidity, dissolved oxygen, light levels, and NPK nutrient readings for all plant varieties.
          </p>
          <a
            href="https://drive.google.com/drive/folders/1pwdgIBowa01P6EWrJx6QNYB6Y7BEEKEN"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex", alignItems: "center", gap: 10,
              padding: "14px 28px", background: "linear-gradient(135deg, #14b8a6, #22c55e)",
              border: "none", borderRadius: 10, color: "#fff",
              fontSize: 15, fontWeight: 700, textDecoration: "none",
              boxShadow: "0 8px 24px rgba(20,184,166,0.3)",
              transition: "transform 0.2s",
            }}
            onMouseEnter={e => e.currentTarget.style.transform = "translateY(-2px)"}
            onMouseLeave={e => e.currentTarget.style.transform = "none"}
          >
            <span style={{ fontSize: 20 }}>📁</span>
            Open Datasets on Google Drive
            <span>↗</span>
          </a>
          <p style={{ color: "#475569", fontSize: 11, marginTop: 16 }}>Opens in new tab · Google Drive</p>
          <div style={{ marginTop: 32, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, textAlign: "left" }}>
            {[
              { label: "Chili Dataset", rows: "1,440 rows", cols: "12 columns", updated: "Live — every 6h" },
              { label: "Basil Dataset", rows: "1,440 rows", cols: "12 columns", updated: "Live — every 6h" },
              { label: "Cherry Tomato Dataset", rows: "1,440 rows", cols: "12 columns", updated: "Live — every 6h" },
            ].map(d => (
              <div key={d.label} style={{ background: "rgba(10,15,30,0.8)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#f0fdf4", marginBottom: 10 }}>{d.label}</div>
                <div style={{ fontSize: 11, color: "#64748b" }}>Rows: <span style={{ color: "#14b8a6" }}>{d.rows}</span></div>
                <div style={{ fontSize: 11, color: "#64748b" }}>Columns: <span style={{ color: "#14b8a6" }}>{d.cols}</span></div>
                <div style={{ fontSize: 11, color: "#64748b" }}>Updated: <span style={{ color: "#22c55e" }}>{d.updated}</span></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ANALYSIS PAGE ────────────────────────────────────────────────────────────
function AnalysisPage({ history, plant }) {
  const latest = history[history.length - 1] || {};
  const trend24h = (key) => {
    if (history.length < 4) return 0;
    const recent = history.slice(-4).map(h => h[key]);
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    return (((latest[key] || 0) - avg) / avg * 100).toFixed(1);
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      {/* Trend Charts */}
      {[
        { keys: ["ph", "ec"], colors: ["#14b8a6", "#f97316"], title: "pH & EC Trends" },
        { keys: ["waterTemp", "airTemp"], colors: ["#3b82f6", "#ef4444"], title: "Temperature Trends" },
        { keys: ["doLevel", "humidity"], colors: ["#22c55e", "#a855f7"], title: "DO & Humidity" },
        { keys: ["nutrientN", "nutrientP", "nutrientK"], colors: ["#14b8a6", "#f97316", "#a855f7"], title: "NPK Nutrients (ppm)" },
      ].map(({ keys, colors, title }) => (
        <div key={title} style={{ background: "rgba(15,23,42,0.98)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>{title}</div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={history.slice(-12)} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 10 }} />
              <YAxis tick={{ fill: "#475569", fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {keys.map((k, i) => (
                <Area key={k} type="monotone" dataKey={k} stroke={colors[i]} fill={`${colors[i]}18`}
                  strokeWidth={2} dot={false} name={SENSOR_RANGES[k]?.label || k} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ))}

      {/* 24h Summary Stats */}
      <div style={{ gridColumn: "1 / -1", background: "rgba(15,23,42,0.98)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 12, padding: 20 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>24-Hour Analysis Summary — {plant}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12 }}>
          {Object.keys(SENSOR_RANGES).map(key => {
            const r = SENSOR_RANGES[key];
            const vals = history.map(h => h[key]).filter(Boolean);
            const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : "—";
            const mx = vals.length ? Math.max(...vals).toFixed(2) : "—";
            const mn = vals.length ? Math.min(...vals).toFixed(2) : "—";
            const outCount = vals.filter(v => isOutOfRange(key, v)).length;
            return (
              <div key={key} style={{ background: "rgba(10,15,30,0.8)", border: `1px solid ${outCount > 0 ? "rgba(239,68,68,0.3)" : "rgba(20,184,166,0.1)"}`, borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 10, color: "#64748b", marginBottom: 6, letterSpacing: 0.5 }}>{r.label.toUpperCase()}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#f0fdf4", marginBottom: 4 }}>Avg: {avg} <span style={{ fontSize: 10, color: "#64748b" }}>{r.unit}</span></div>
                <div style={{ fontSize: 11, color: "#475569" }}>↑ {mx}  ↓ {mn}</div>
                {outCount > 0 && <div style={{ fontSize: 10, color: "#ef4444", marginTop: 4 }}>⚠ {outCount} alerts</div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Correlation Insights */}
      <div style={{ gridColumn: "1 / -1", background: "rgba(15,23,42,0.98)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 12, padding: 20 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>🔬 Automated Insights</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {(() => {
            const insights = [];
            const l = latest;
            if (l.ph && l.ec) {
              if (l.ph < 5.5) insights.push({ type: "warn", text: `pH ${l.ph} is LOW — nutrient lockout risk. Iron, manganese, and zinc may become toxic. Adjust with pH Up solution.` });
              else if (l.ph > 6.8) insights.push({ type: "warn", text: `pH ${l.ph} is HIGH — phosphorus and calcium availability drops. Add pH Down solution gradually.` });
              else insights.push({ type: "ok", text: `pH ${l.ph} is optimal for ${plant}. Nutrient uptake is maximized.` });
            }
            if (l.waterTemp > 26) insights.push({ type: "warn", text: `Water temperature ${l.waterTemp}°C is HIGH — dissolved oxygen will drop. Risk of root rot. Add chiller or ice packs.` });
            else if (l.waterTemp < 18) insights.push({ type: "info", text: `Water temp ${l.waterTemp}°C is cool — slows nutrient uptake. Consider a water heater.` });
            if (l.doLevel < 6) insights.push({ type: "warn", text: `Dissolved oxygen ${l.doLevel} mg/L is LOW — root zone suffocation risk. Check air stones and pump function.` });
            if (l.humidity > 80) insights.push({ type: "warn", text: `Humidity ${l.humidity}% is HIGH — risk of fungal disease (mildew, botrytis). Increase airflow immediately.` });
            if (l.ec > SENSOR_RANGES.ec.max) insights.push({ type: "warn", text: `EC ${l.ec} mS/cm exceeds maximum — nutrient toxicity risk. Dilute with fresh water.` });
            if (l.lightLevel < 400) insights.push({ type: "info", text: `Light ${l.lightLevel} µmol is LOW for ${plant}. Photosynthesis is suboptimal. Check LED positioning.` });
            if (insights.length < 3) insights.push({ type: "ok", text: `All critical parameters for ${plant} are within operational bounds. System running nominally.` });
            return insights.slice(0, 6).map((ins, i) => (
              <div key={i} style={{
                padding: "12px 14px", borderRadius: 8, fontSize: 13, lineHeight: 1.5,
                background: ins.type === "warn" ? "rgba(239,68,68,0.08)" : ins.type === "info" ? "rgba(59,130,246,0.08)" : "rgba(34,197,94,0.08)",
                border: `1px solid ${ins.type === "warn" ? "rgba(239,68,68,0.2)" : ins.type === "info" ? "rgba(59,130,246,0.2)" : "rgba(34,197,94,0.2)"}`,
                color: ins.type === "warn" ? "#fca5a5" : ins.type === "info" ? "#93c5fd" : "#86efac",
              }}>
                {ins.type === "warn" ? "⚠️" : ins.type === "info" ? "ℹ️" : "✅"} {ins.text}
              </div>
            ));
          })()}
        </div>
      </div>
    </div>
  );
}

// ─── MAIN DASHBOARD ───────────────────────────────────────────────────────────
export default function HydroponicsDashboard() {
  const [page, setPage] = useState("dashboard"); // dashboard | knowmore | datasets
  const [activePlant, setActivePlant] = useState("Chili");
  const [activeTab, setActiveTab] = useState("overview"); // overview | analysis | ragbot | cagbot
  const [sensorData, setSensorData] = useState(() => {
    const data = {};
    PLANTS.forEach(p => { data[p] = initHistory(p, 24); });
    return data;
  });
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [alerts, setAlerts] = useState([]);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const currentHistory = sensorData[activePlant] || [];
  const latest = currentHistory[currentHistory.length - 1] || {};
  const prev = currentHistory[currentHistory.length - 2] || {};

  // Update sensors every 6 hours (simulated as 20s for demo feel + countdown)
  const [nextUpdateIn, setNextUpdateIn] = useState(6 * 60 * 60);

  useEffect(() => {
    const interval = setInterval(() => {
      setNextUpdateIn(prev => {
        if (prev <= 1) {
          // Trigger sensor update
          setSensorData(current => {
            const updated = { ...current };
            PLANTS.forEach(p => {
              const hist = [...current[p]];
              const newReading = generateSensorReading(p, hist[hist.length - 1]);
              const t = new Date();
              newReading.label = t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
              hist.push(newReading);
              if (hist.length > 48) hist.shift();
              updated[p] = hist;
            });
            return updated;
          });
          setLastUpdated(new Date());
          return 6 * 60 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Compute alerts
  useEffect(() => {
    const newAlerts = [];
    PLANTS.forEach(plant => {
      const hist = sensorData[plant];
      const l = hist[hist.length - 1];
      if (!l) return;
      Object.keys(SENSOR_RANGES).forEach(key => {
        if (isOutOfRange(key, l[key])) {
          const r = SENSOR_RANGES[key];
          newAlerts.push({
            plant,
            sensor: r.label,
            value: `${l[key]} ${r.unit}`,
            range: `${r.min}–${r.max} ${r.unit}`,
            time: new Date().toLocaleTimeString(),
          });
        }
      });
    });
    setAlerts(newAlerts);
  }, [sensorData]);

  const formatCountdown = (s) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h}h ${m.toString().padStart(2, "0")}m ${sec.toString().padStart(2, "0")}s`;
  };

  if (page === "knowmore") return <KnowMorePage onBack={() => setPage("dashboard")} />;
  if (page === "datasets") return <DatasetsPage onBack={() => setPage("dashboard")} />;

  const PLANT_EMOJI = { Chili: "🌶", Basil: "🌿", "Cherry Tomato": "🍅" };

  return (
    <div style={{ minHeight: "100vh", background: "#070d1a", color: "#e2e8f0", fontFamily: "'DM Mono', 'Courier New', monospace" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@400;600;700;800&display=swap');
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes slideIn { from{transform:translateY(-10px);opacity:0} to{transform:translateY(0);opacity:1} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(20,184,166,0.3); border-radius: 4px; }
        input:focus { border-color: rgba(20,184,166,0.5) !important; }
      `}</style>

      {/* HEADER */}
      <div style={{ padding: "14px 28px", borderBottom: "1px solid rgba(20,184,166,0.1)", background: "rgba(7,13,26,0.98)", position: "sticky", top: 0, zIndex: 100, backdropFilter: "blur(12px)", display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22 }}>🌱</span>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, fontFamily: "'Syne', sans-serif", background: "linear-gradient(90deg, #14b8a6, #22c55e)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: -0.5 }}>
              HydroSense
            </div>
            <div style={{ fontSize: 10, color: "#475569", letterSpacing: 1 }}>SMART HYDROPONICS DASHBOARD</div>
          </div>
        </div>

        {/* Plant Selector */}
        <div style={{ display: "flex", gap: 8, marginLeft: 24 }}>
          {PLANTS.map(p => (
            <button key={p} onClick={() => setActivePlant(p)} style={{
              padding: "6px 14px", borderRadius: 8,
              background: activePlant === p ? "rgba(20,184,166,0.2)" : "transparent",
              border: `1px solid ${activePlant === p ? "rgba(20,184,166,0.5)" : "rgba(255,255,255,0.08)"}`,
              color: activePlant === p ? "#14b8a6" : "#64748b",
              cursor: "pointer", fontSize: 12, fontWeight: activePlant === p ? 700 : 400,
              transition: "all 0.2s", display: "flex", alignItems: "center", gap: 5,
            }}>
              {PLANT_EMOJI[p]} {p}
            </button>
          ))}
        </div>

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 16 }}>
          {/* Next update countdown */}
          <div style={{ fontSize: 11, color: "#475569", textAlign: "right" }}>
            <div style={{ color: "#22c55e", marginBottom: 2 }}>● LIVE DATA</div>
            <div>Next update: <span style={{ color: "#14b8a6", fontFamily: "monospace" }}>{formatCountdown(nextUpdateIn)}</span></div>
          </div>

          {/* Alert Bell */}
          <button onClick={() => setAlertsOpen(!alertsOpen)} style={{
            position: "relative", padding: "8px 12px",
            background: alerts.length > 0 ? "rgba(239,68,68,0.15)" : "rgba(255,255,255,0.05)",
            border: `1px solid ${alerts.length > 0 ? "rgba(239,68,68,0.4)" : "rgba(255,255,255,0.1)"}`,
            borderRadius: 8, cursor: "pointer", color: alerts.length > 0 ? "#ef4444" : "#64748b", fontSize: 16,
          }}>
            🔔
            {alerts.length > 0 && (
              <span style={{ position: "absolute", top: -4, right: -4, background: "#ef4444", color: "#fff", width: 18, height: 18, borderRadius: "50%", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {alerts.length}
              </span>
            )}
          </button>

          {/* Know More */}
          <button onClick={() => setPage("knowmore")} style={{ padding: "7px 14px", background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", borderRadius: 8, color: "#60a5fa", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
            Know More ↗
          </button>

          {/* Datasets */}
          <button onClick={() => setPage("datasets")} style={{ padding: "7px 14px", background: "rgba(168,85,247,0.15)", border: "1px solid rgba(168,85,247,0.3)", borderRadius: 8, color: "#c084fc", cursor: "pointer", fontSize: 12, fontWeight: 600 }}>
            📊 Datasets
          </button>
        </div>
      </div>

      {/* ALERTS DROPDOWN */}
      {alertsOpen && (
        <div style={{ position: "fixed", top: 68, right: 24, width: 380, background: "#0a0f1e", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12, zIndex: 200, animation: "slideIn 0.2s ease", maxHeight: 400, overflowY: "auto" }}>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(239,68,68,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#ef4444" }}>⚠ Active Alerts ({alerts.length})</span>
            <button onClick={() => setAlertsOpen(false)} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 16 }}>×</button>
          </div>
          {alerts.length === 0 ? (
            <div style={{ padding: 20, textAlign: "center", color: "#22c55e", fontSize: 13 }}>✅ All sensors within range</div>
          ) : alerts.map((a, i) => (
            <div key={i} style={{ padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#fca5a5" }}>{PLANT_EMOJI[a.plant]} {a.plant} — {a.sensor}</span>
                <span style={{ fontSize: 10, color: "#475569" }}>{a.time}</span>
              </div>
              <div style={{ fontSize: 12, color: "#64748b" }}>
                Value: <span style={{ color: "#ef4444" }}>{a.value}</span> &nbsp;|&nbsp; Expected: <span style={{ color: "#14b8a6" }}>{a.range}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TABS */}
      <div style={{ padding: "0 28px", borderBottom: "1px solid rgba(20,184,166,0.08)", display: "flex", gap: 0 }}>
        {[["overview", "📡 Overview"], ["analysis", "📈 Analysis"], ["ragbot", "📚 RAGBot"], ["cagbot", "🤖 CAGBot"]].map(([tab, label]) => (
          <button key={tab} onClick={() => setActiveTab(tab)} style={{
            padding: "14px 20px",
            background: "none",
            border: "none",
            borderBottom: `2px solid ${activeTab === tab ? "#14b8a6" : "transparent"}`,
            color: activeTab === tab ? "#14b8a6" : "#475569",
            cursor: "pointer", fontSize: 13, fontWeight: activeTab === tab ? 700 : 400,
            transition: "all 0.2s",
          }}>
            {label}
          </button>
        ))}
      </div>

      {/* CONTENT */}
      <div style={{ padding: "24px 28px", maxWidth: 1440, margin: "0 auto" }}>

        {/* Plant header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <span style={{ fontSize: 28 }}>{PLANT_EMOJI[activePlant]}</span>
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 800, fontFamily: "'Syne', sans-serif", color: "#f0fdf4" }}>{activePlant}</h2>
            <div style={{ fontSize: 11, color: "#475569" }}>Last updated: {lastUpdated.toLocaleTimeString()}</div>
          </div>
          {alerts.filter(a => a.plant === activePlant).length > 0 && (
            <div style={{ marginLeft: 12, padding: "4px 12px", background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 6, fontSize: 11, color: "#ef4444", animation: "pulse 2s infinite" }}>
              ⚠ {alerts.filter(a => a.plant === activePlant).length} alert(s) for this plant
            </div>
          )}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div>
            {/* Sensor Cards Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 24 }}>
              {Object.keys(SENSOR_RANGES).map(key => (
                <SensorCard key={key} sensorKey={key} value={latest[key]} prevValue={prev[key]} />
              ))}
            </div>

            {/* Main Charts */}
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
              <div style={{ background: "rgba(15,23,42,0.98)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>pH & EC — Last 24 readings</div>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={currentHistory.slice(-24)} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 10 }} />
                    <YAxis yAxisId="left" tick={{ fill: "#475569", fontSize: 10 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: "#475569", fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 8, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line yAxisId="left" type="monotone" dataKey="ph" stroke="#14b8a6" strokeWidth={2} dot={false} name="pH" />
                    <Line yAxisId="right" type="monotone" dataKey="ec" stroke="#f97316" strokeWidth={2} dot={false} name="EC (mS/cm)" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div style={{ background: "rgba(15,23,42,0.98)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>Nutrient Snapshot (NPK)</div>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={[{ N: latest.nutrientN, P: latest.nutrientP, K: latest.nutrientK, name: activePlant }]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="name" tick={{ fill: "#475569", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#475569", fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 8, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="N" fill="#14b8a6" radius={[4, 4, 0, 0]} name="Nitrogen (ppm)" />
                    <Bar dataKey="P" fill="#f97316" radius={[4, 4, 0, 0]} name="Phosphorus (ppm)" />
                    <Bar dataKey="K" fill="#a855f7" radius={[4, 4, 0, 0]} name="Potassium (ppm)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div style={{ background: "rgba(15,23,42,0.98)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>Temperature & Humidity Trends</div>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={currentHistory.slice(-24)} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#475569", fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 8, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="airTemp" stroke="#ef4444" fill="rgba(239,68,68,0.08)" strokeWidth={2} dot={false} name="Air Temp (°C)" />
                    <Area type="monotone" dataKey="waterTemp" stroke="#3b82f6" fill="rgba(59,130,246,0.08)" strokeWidth={2} dot={false} name="Water Temp (°C)" />
                    <Area type="monotone" dataKey="humidity" stroke="#a855f7" fill="rgba(168,85,247,0.08)" strokeWidth={2} dot={false} name="Humidity (%)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div style={{ background: "rgba(15,23,42,0.98)", border: "1px solid rgba(20,184,166,0.15)", borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#94a3b8", marginBottom: 16 }}>Dissolved Oxygen & Light</div>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={currentHistory.slice(-24)} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 10 }} />
                    <YAxis yAxisId="left" tick={{ fill: "#475569", fontSize: 10 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: "#475569", fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(20,184,166,0.3)", borderRadius: 8, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line yAxisId="left" type="monotone" dataKey="doLevel" stroke="#22c55e" strokeWidth={2} dot={false} name="DO (mg/L)" />
                    <Line yAxisId="right" type="monotone" dataKey="lightLevel" stroke="#fbbf24" strokeWidth={2} dot={false} name="Light (µmol)" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* ANALYSIS TAB */}
        {activeTab === "analysis" && (
          <AnalysisPage history={currentHistory} plant={activePlant} />
        )}

        {/* RAGBOT */}
        {activeTab === "ragbot" && (
          <div style={{ maxWidth: 700, margin: "0 auto" }}>
            <div style={{ marginBottom: 16, padding: "12px 16px", background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 8, fontSize: 12, color: "#93c5fd" }}>
              📚 <strong>HydroRAG</strong> uses a comprehensive hydroponics knowledge base to answer your questions about techniques (NFT, DWC, Kratky, etc.), nutrient management, troubleshooting, and plant care.
            </div>
            <ChatBot mode="rag" currentData={latest} plant={activePlant} />
          </div>
        )}

        {/* CAGBOT */}
        {activeTab === "cagbot" && (
          <div style={{ maxWidth: 700, margin: "0 auto" }}>
            <div style={{ marginBottom: 16, padding: "12px 16px", background: "rgba(20,184,166,0.08)", border: "1px solid rgba(20,184,166,0.2)", borderRadius: 8, fontSize: 12, color: "#5eead4" }}>
              🤖 <strong>HydroCAG</strong> has full access to your live {activePlant} sensor data. It combines context-aware analysis with hydroponics expertise to give you actionable, data-driven advice.
            </div>
            <ChatBot mode="cag" currentData={latest} plant={activePlant} />
          </div>
        )}
      </div>

      {/* FOOTER */}
      <div style={{ padding: "16px 28px", borderTop: "1px solid rgba(20,184,166,0.08)", display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
        <div style={{ fontSize: 11, color: "#334155" }}>HydroSense Dashboard • Simulated live data • Updates every 6 hours</div>
        <div style={{ fontSize: 11, color: "#334155" }}>
          {alerts.length > 0
            ? <span style={{ color: "#ef4444" }}>⚠ {alerts.length} active alert(s) across all plants</span>
            : <span style={{ color: "#22c55e" }}>✓ All systems nominal</span>
          }
        </div>
      </div>
    </div>
  );
}
