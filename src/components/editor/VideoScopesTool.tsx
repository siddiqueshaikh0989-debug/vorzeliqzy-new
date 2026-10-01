import { useState, useEffect, useRef } from "react";
import { useEditor } from "./EditorContext";
import { BarChart3, Activity, Eye, RotateCcw } from "lucide-react";

type ScopeTab = "histogram" | "waveform" | "vectorscope" | "rgb-parade";

function generateHistogramData(): number[] {
  const data: number[] = [];
  for (let i = 0; i < 256; i++) {
    const base = Math.sin((i / 256) * Math.PI) * 0.6;
    const noise = (Math.random() - 0.5) * 0.3;
    data.push(Math.max(0, Math.min(1, base + noise)));
  }
  return data;
}

function generateWaveformData(): number[] {
  const data: number[] = [];
  for (let i = 0; i < 256; i++) {
    const wave = Math.sin((i / 256) * Math.PI * 4) * 0.4;
    const detail = Math.sin((i / 256) * Math.PI * 12) * 0.15;
    const noise = (Math.random() - 0.5) * 0.1;
    data.push(Math.max(0, Math.min(1, 0.5 + wave + detail + noise)));
  }
  return data;
}

function generateVectorscopeData(): { x: number; y: number; hue: number }[] {
  const points: { x: number; y: number; hue: number }[] = [];
  for (let i = 0; i < 200; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 0.8;
    points.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      hue: (angle / (Math.PI * 2)) * 360,
    });
  }
  return points;
}

function generateRGBData(): { r: number[]; g: number[]; b: number[] } {
  const r: number[] = [];
  const g: number[] = [];
  const b: number[] = [];
  for (let i = 0; i < 256; i++) {
    r.push(Math.max(0, Math.min(1, Math.sin((i / 256) * Math.PI * 1.2) * 0.5 + 0.2 + (Math.random() - 0.5) * 0.1)));
    g.push(Math.max(0, Math.min(1, Math.sin((i / 256) * Math.PI * 0.9) * 0.5 + 0.25 + (Math.random() - 0.5) * 0.1)));
    b.push(Math.max(0, Math.min(1, Math.sin((i / 256) * Math.PI * 1.1) * 0.5 + 0.3 + (Math.random() - 0.5) * 0.1)));
  }
  return { r, g, b };
}

const HistogramCanvas = ({ data }: { data: number[] }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    /* eslint-disable @typescript-eslint/no-unnecessary-condition */
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    // Grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 5; i++) {
      const y = (h / 5) * i;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    // Bars
    const barW = w / data.length;
    for (let i = 0; i < data.length; i++) {
      const barH = (data[i] ?? 0) * h * 0.9;
      const x = i * barW;
      const y = h - barH;
      const grad = ctx.createLinearGradient(x, y, x, h);
      grad.addColorStop(0, "rgba(255,184,0,0.9)");
      grad.addColorStop(0.5, "rgba(255,140,0,0.7)");
      grad.addColorStop(1, "rgba(255,80,0,0.4)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, barW + 0.5, barH);
    }
  }, [data]);
  return <canvas ref={canvasRef} width={512} height={128} className="w-full h-full" />;
};

const WaveformCanvas = ({ data }: { data: number[] }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    /* eslint-disable @typescript-eslint/no-unnecessary-condition */
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    // Center line
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    // IRE lines
    for (let i = 1; i < 4; i++) {
      const y = (h / 4) * i;
      ctx.strokeStyle = "rgba(255,255,255,0.03)";
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    // Waveform
    ctx.beginPath();
    ctx.strokeStyle = "rgba(255,184,0,0.8)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < data.length; i++) {
      const x = (i / data.length) * w;
      const y = (1 - (data[i] ?? 0)) * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Fill below
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(255,184,0,0.15)");
    grad.addColorStop(1, "rgba(255,184,0,0)");
    ctx.fillStyle = grad;
    ctx.fill();
  }, [data]);
  return <canvas ref={canvasRef} width={512} height={128} className="w-full h-full" />;
};

const VectorscopeCanvas = ({ points }: { points: { x: number; y: number; hue: number }[] }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    // Grid circles
    [0.25, 0.5, 0.75, 1.0].forEach((r) => {
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * Math.min(w, h) * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    });
    // Color targets
    const labels = ["R", "M", "B", "C", "G", "Y"];
    const angles = labels.map((_, i) => (i * 60 - 90) * (Math.PI / 180));
    angles.forEach((a, i) => {
      const r = Math.min(w, h) * 0.43;
      const lx = cx + Math.cos(a) * r;
      const ly = cy + Math.sin(a) * r;
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.font = "9px sans-serif";
      ctx.fillText(labels[i] ?? "", lx - 3, ly + 3);
    });
    // Points
    points.forEach((p) => {
      const px = cx + p.x * Math.min(w, h) * 0.45;
      const py = cy + p.y * Math.min(w, h) * 0.45;
      ctx.fillStyle = `hsla(${p.hue}, 70%, 60%, 0.5)`;
      ctx.fillRect(px - 1, py - 1, 2, 2);
    });
  }, [points]);
  return <canvas ref={canvasRef} width={200} height={200} className="w-full" style={{ aspectRatio: "1" }} />;
};

const RGBParadeCanvas = ({ data }: { data: { r: number[]; g: number[]; b: number[] } }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const channels: { data: number[]; color: string }[] = [
      { data: data.r, color: "rgba(255,60,60,0.7)" },
      { data: data.g, color: "rgba(60,220,60,0.7)" },
      { data: data.b, color: "rgba(60,120,255,0.7)" },
    ];
    const channelW = w / 3;
    channels.forEach((ch, ci) => {
      const offsetX = ci * channelW;
      ch.data.forEach((v: number, i: number) => {
        const barH = v * (h * 0.8);
        const x = offsetX + (i / ch.data.length) * channelW;
        ctx.fillStyle = ch.color;
        ctx.fillRect(x, h - barH, channelW / ch.data.length + 0.5, barH);
      });
    });
    // Divider lines
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 0.5;
    [channelW, channelW * 2].forEach((x) => {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    });
  }, [data]);
  return <canvas ref={canvasRef} width={512} height={128} className="w-full h-full" />;
};

export default function VideoScopesTool() {
  const { setActivePanel } = useEditor();
  const [tab, setTab] = useState<ScopeTab>("histogram");
  const [histData, setHistData] = useState(() => generateHistogramData());
  const [waveData, setWaveData] = useState(() => generateWaveformData());
  const [vecPoints, setVecPoints] = useState(() => generateVectorscopeData());
  const [rgbData, setRgbData] = useState(() => generateRGBData());
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => {
    setHistData(generateHistogramData());
    setWaveData(generateWaveformData());
    setVecPoints(generateVectorscopeData());
    setRgbData(generateRGBData());
    setRefreshKey((k) => k + 1);
  };

  const tabs: { key: ScopeTab; label: string; icon: typeof BarChart3 }[] = [
    { key: "histogram", label: "Histogram", icon: BarChart3 },
    { key: "waveform", label: "Waveform", icon: Activity },
    { key: "vectorscope", label: "Vectorscope", icon: Eye },
    { key: "rgb-parade", label: "RGB Parade", icon: BarChart3 },
  ];

  const scopeInfo: Record<ScopeTab, { title: string; desc: string }> = {
    histogram: { title: "Histogram", desc: "Distribution of luminance values from shadows (left) to highlights (right)" },
    waveform: { title: "Waveform", desc: "Luminance levels across the frame from top (100 IRE) to bottom (0 IRE)" },
    vectorscope: { title: "Vectorscope", desc: "Color hue and saturation — center is neutral, edges are saturated" },
    "rgb-parade": { title: "RGB Parade", desc: "Individual Red, Green, Blue channel distributions side by side" },
  };

  const info = scopeInfo[tab]!;

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 to-blue-600/20 flex items-center justify-center">
            <BarChart3 size={16} className="text-cyan-400" />
          </div>
          <span className="text-white font-semibold text-sm">Video Scopes</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refresh} className="p-1.5 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-all" title="Refresh">
            <RotateCcw size={14} />
          </button>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">FREE</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1 border-b border-[#1a1a1a]">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              tab === t.key
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5"
            }`}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Scope Display */}
      <div className="flex-1 p-3 space-y-3">
        <div className="bg-[#111] rounded-xl border border-[#222] p-3">
          <p className="text-xs text-white font-medium mb-1">{info.title}</p>
          <p className="text-[10px] text-gray-500 mb-3">{info.desc}</p>
          <div className="bg-black rounded-lg border border-[#1a1a1a] p-2" style={{ height: tab === "vectorscope" ? 200 : 140 }}>
            {tab === "histogram" && <HistogramCanvas data={histData} key={`h-${refreshKey}`} />}
            {tab === "waveform" && <WaveformCanvas data={waveData} key={`w-${refreshKey}`} />}
            {tab === "vectorscope" && <VectorscopeCanvas points={vecPoints} key={`v-${refreshKey}`} />}
            {tab === "rgb-parade" && <RGBParadeCanvas data={rgbData} key={`r-${refreshKey}`} />}
          </div>
        </div>

        {/* Scope Controls */}
        <div className="bg-[#111] rounded-xl border border-[#222] p-3 space-y-2">
          <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium">Display</p>
          <div className="flex flex-wrap gap-2">
            {["Luminance", "Chroma", "Both"].map((mode) => (
              <button
                key={mode}
                className="px-3 py-1 rounded-lg text-[10px] font-medium border border-[#222] text-gray-400 hover:text-white hover:border-[#333] transition-all"
              >
                {mode}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-gray-400">Opacity:</label>
            <input type="range" min={10} max={100} defaultValue={80} className="flex-1 h-1 accent-cyan-500" />
          </div>
        </div>

        {/* Info */}
        <div className="bg-[#111] rounded-xl border border-[#222] p-3">
          <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Quick Guide</p>
          <div className="space-y-1.5 text-[10px] text-gray-400">
            <p>• <span className="text-gray-300">Histogram</span> — Check exposure balance. Peak on left = underexposed, right = overexposed.</p>
            <p>• <span className="text-gray-300">Waveform</span> — Verify brightness across the frame horizontally.</p>
            <p>• <span className="text-gray-300">Vectorscope</span> — Check color saturation and skin tone direction (between R and Y).</p>
            <p>• <span className="text-gray-300">RGB Parade</span> — Compare individual channel balance for color grading.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
