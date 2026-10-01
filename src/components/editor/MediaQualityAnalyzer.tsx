import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Activity, CheckCircle, AlertTriangle, XCircle, Info, RefreshCcw } from "lucide-react";

interface MediaItem {
  name: string;
  type: string;
  resolution: string;
  fps: number;
  codec: string;
  bitrate: string;
  duration: string;
  audioCodec: string;
  audioSampleRate: string;
  audioChannels: string;
  issues: { severity: "pass" | "warning" | "error"; msg: string }[];
}

const SAMPLE_MEDIA: MediaItem[] = [
  {
    name: "market_01.mp4", type: "Video", resolution: "1920×1080", fps: 30, codec: "H.264 (AVC)",
    bitrate: "12.4 Mbps", duration: "00:08", audioCodec: "AAC", audioSampleRate: "48kHz", audioChannels: "Stereo",
    issues: [{ severity: "pass", msg: "Full HD, standard codec" }],
  },
  {
    name: "market_02.mp4", type: "Video", resolution: "3840×2160", fps: 60, codec: "H.265 (HEVC)",
    bitrate: "28.7 Mbps", duration: "00:05", audioCodec: "AAC", audioSampleRate: "48kHz", audioChannels: "Stereo",
    issues: [{ severity: "pass", msg: "4K HDR-capable" }, { severity: "warning", msg: "High bitrate may slow preview" }],
  },
  {
    name: "stall_04.mov", type: "Video", resolution: "1280×720", fps: 24, codec: "ProRes",
    bitrate: "45 Mbps", duration: "00:06", audioCodec: "PCM", audioSampleRate: "48kHz", audioChannels: "Mono",
    issues: [{ severity: "warning", msg: "720p — lower than export target" }, { severity: "warning", msg: "Mono audio — limited spatial" }],
  },
  {
    name: "narration.wav", type: "Audio", resolution: "—", fps: 0, codec: "PCM (16-bit)", bitrate: "1.4 Mbps",
    duration: "02:34", audioCodec: "PCM", audioSampleRate: "44.1kHz", audioChannels: "Mono",
    issues: [{ severity: "warning", msg: "44.1kHz — project uses 48kHz" }, { severity: "pass", msg: "Lossless quality" }],
  },
  {
    name: "bg_music.mp3", type: "Audio", resolution: "—", fps: 0, codec: "MP3 (320kbps)", bitrate: "320 kbps",
    duration: "03:12", audioCodec: "MP3", audioSampleRate: "44.1kHz", audioChannels: "Stereo",
    issues: [{ severity: "warning", msg: "Lossy codec — consider WAV/AAC" }, { severity: "warning", msg: "44.1kHz sample rate" }],
  },
];

export default function MediaQualityAnalyzer() {
  const { setActivePanel } = useEditor();
  const [analyzed, setAnalyzed] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedMedia, setSelectedMedia] = useState<number | null>(null);

  const runAnalysis = () => {
    setAnalyzing(true);
    setProgress(0);
    setAnalyzed(false);
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          setAnalyzing(false);
          setAnalyzed(true);
          return 100;
        }
        return p + 8;
      });
    }, 100);
  };

  const totalIssues = SAMPLE_MEDIA.reduce((acc, m) => acc + m.issues.length, 0);
  const warnings = SAMPLE_MEDIA.reduce((acc, m) => acc + m.issues.filter((i) => i.severity === "warning").length, 0);
  const errors = SAMPLE_MEDIA.reduce((acc, m) => acc + m.issues.filter((i) => i.severity === "error").length, 0);

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500/20 to-cyan-600/20 flex items-center justify-center">
            <Activity size={16} className="text-blue-400" />
          </div>
          <span className="text-white font-semibold text-sm">Media Quality</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-medium">PREMIUM</span>
      </div>

      {/* Analyze button / progress */}
      <div className="px-3 py-3 border-b border-[#1a1a1a]">
        {!analyzed && !analyzing && (
          <button onClick={runAnalysis} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-600 text-white text-xs font-semibold hover:brightness-110 transition-all">
            Analyze All Media
          </button>
        )}
        {analyzing && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <RefreshCcw size={14} className="text-blue-400 animate-spin" />
              <span className="text-xs text-gray-300">Analyzing media... {Math.min(progress, 100)}%</span>
            </div>
            <div className="w-full h-1.5 bg-[#1a1a1a] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full transition-all" style={{ width: `${Math.min(progress, 100)}%` }} />
            </div>
          </div>
        )}
        {analyzed && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <CheckCircle size={14} className="text-green-400" />
              <span className="text-xs text-green-400">{totalIssues - warnings - errors} good</span>
            </div>
            {warnings > 0 && (
              <div className="flex items-center gap-1">
                <AlertTriangle size={14} className="text-yellow-400" />
                <span className="text-xs text-yellow-400">{warnings} warnings</span>
              </div>
            )}
            {errors > 0 && (
              <div className="flex items-center gap-1">
                <XCircle size={14} className="text-red-400" />
                <span className="text-xs text-red-400">{errors} errors</span>
              </div>
            )}
            <button onClick={runAnalysis} className="ml-auto text-[10px] text-gray-400 hover:text-white transition-all">
              Re-analyze
            </button>
          </div>
        )}
      </div>

      {/* Media list */}
      <div className="flex-1 overflow-y-auto">
        {analyzed ? (
          <div className="p-3 space-y-2">
            {SAMPLE_MEDIA.map((m, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedMedia(selectedMedia === idx ? null : idx)}
                className={`w-full text-left bg-[#111] rounded-xl border transition-all ${
                  selectedMedia === idx ? "border-blue-500/30" : "border-[#222] hover:border-[#333]"
                }`}
              >
                <div className="flex items-center gap-3 p-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-bold ${
                    m.type === "Video" ? "bg-blue-500/15 text-blue-400" : "bg-green-500/15 text-green-400"
                  }`}>
                    {m.type === "Video" ? "VID" : "AUD"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white font-medium truncate">{m.name}</p>
                    <div className="flex gap-2 text-[9px] text-gray-500">
                      {m.type === "Video" && <span>{m.resolution}</span>}
                      {m.fps > 0 && <span>{m.fps}fps</span>}
                      <span>{m.codec}</span>
                      <span>{m.duration}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {m.issues.some((i) => i.severity === "error") && <XCircle size={14} className="text-red-400" />}
                    {m.issues.some((i) => i.severity === "warning") && !m.issues.some((i) => i.severity === "error") && <AlertTriangle size={14} className="text-yellow-400" />}
                    {m.issues.every((i) => i.severity === "pass") && <CheckCircle size={14} className="text-green-400" />}
                  </div>
                </div>
                {selectedMedia === idx && (
                  <div className="border-t border-[#1a1a1a] p-3 space-y-2">
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      {m.type === "Video" && (
                        <>
                          <div><span className="text-gray-500">Resolution:</span> <span className="text-gray-300">{m.resolution}</span></div>
                          <div><span className="text-gray-500">FPS:</span> <span className="text-gray-300">{m.fps}</span></div>
                          <div><span className="text-gray-500">Codec:</span> <span className="text-gray-300">{m.codec}</span></div>
                          <div><span className="text-gray-500">Bitrate:</span> <span className="text-gray-300">{m.bitrate}</span></div>
                        </>
                      )}
                      <div><span className="text-gray-500">Audio:</span> <span className="text-gray-300">{m.audioCodec}</span></div>
                      <div><span className="text-gray-500">Sample Rate:</span> <span className="text-gray-300">{m.audioSampleRate}</span></div>
                      <div><span className="text-gray-500">Channels:</span> <span className="text-gray-300">{m.audioChannels}</span></div>
                      <div><span className="text-gray-500">Duration:</span> <span className="text-gray-300">{m.duration}</span></div>
                    </div>
                    <div className="space-y-1 pt-1 border-t border-[#1a1a1a]">
                      {m.issues.map((issue, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                          {issue.severity === "pass" && <CheckCircle size={10} className="text-green-400" />}
                          {issue.severity === "warning" && <AlertTriangle size={10} className="text-yellow-400" />}
                          {issue.severity === "error" && <XCircle size={10} className="text-red-400" />}
                          <span className="text-[10px] text-gray-400">{issue.msg}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-blue-500/10 flex items-center justify-center mb-3">
              <Activity size={28} className="text-blue-400" />
            </div>
            <p className="text-xs text-gray-300 font-medium mb-1">Media Quality Analyzer</p>
            <p className="text-[10px] text-gray-500 max-w-[240px]">Analyze your imported media for resolution, codec, compatibility, and quality issues.</p>
          </div>
        )}
      </div>
    </div>
  );
}
