import { useState } from "react";
import {
  Globe, ChevronDown, ChevronRight, Check, ArrowRight, Loader2,
  Languages, Download, Copy, Sparkles, X,
} from "lucide-react";

const LANGUAGES = [
  { code: "en", label: "English" }, { code: "es", label: "Spanish" }, { code: "fr", label: "French" },
  { code: "de", label: "German" }, { code: "pt", label: "Portuguese" }, { code: "it", label: "Italian" },
  { code: "ja", label: "Japanese" }, { code: "ko", label: "Korean" }, { code: "zh", label: "Chinese" },
  { code: "ar", label: "Arabic" }, { code: "hi", label: "Hindi" }, { code: "ru", label: "Russian" },
  { code: "tr", label: "Turkish" }, { code: "nl", label: "Dutch" }, { code: "sv", label: "Swedish" },
];

export function SubtitleTranslator({ onClose }: { onClose: () => void }) {
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("es");
  const [translating, setTranslating] = useState(false);
  const [done, setDone] = useState(false);

  const sampleTranslation = [
    { orig: "Welcome to our market vlog!", trans: "¡Bienvenidos a nuestro vlog del mercado!" },
    { orig: "Today we're exploring the food stalls", trans: "Hoy exploramos los puestos de comida" },
    { orig: "Look at these amazing colors", trans: "Miren estos colores increíbles" },
  ];

  return (
    <div className="pb-6">
      {/* Language Selection */}
      <div className="px-4 my-3 flex items-center gap-2">
        <div className="flex-1">
          <label className="text-[8px] text-muted-foreground/40 block mb-1">From</label>
          <select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)}
            className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-2 text-[10px] text-foreground/70">
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
        <ArrowRight className="size-4 text-gold/50 mt-4" />
        <div className="flex-1">
          <label className="text-[8px] text-muted-foreground/40 block mb-1">To</label>
          <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)}
            className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-2 text-[10px] text-foreground/70">
            {LANGUAGES.filter((l) => l.code !== sourceLang).map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
      </div>

      {/* Preview */}
      <div className="px-4 mb-3">
        <p className="text-[9px] font-bold text-foreground/60 mb-2">Preview</p>
        <div className="space-y-2">
          {sampleTranslation.map((pair, i) => (
            <div key={i} className="rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-2.5 space-y-1">
              <p className="text-[9px] text-foreground/50">{pair.orig}</p>
              <ArrowRight className="size-2.5 text-gold/30" />
              <p className="text-[9px] text-gold/70 font-medium">{pair.trans}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Action */}
      <div className="px-4 pt-2">
        {done ? (
          <div className="rounded-xl border border-lime/20 bg-lime/5 p-3 flex items-center gap-2">
            <Check className="size-4 text-lime" />
            <div className="flex-1">
              <p className="text-[10px] font-bold text-lime/80">Translation complete</p>
              <p className="text-[8px] text-muted-foreground/40">3 captions translated to {LANGUAGES.find((l) => l.code === targetLang)?.label}</p>
            </div>
            <button type="button" className="rounded-lg bg-lime/10 px-2.5 py-1.5 text-[8px] font-bold text-lime border border-lime/20 active:scale-95 transition-all">Apply</button>
          </div>
        ) : (
          <button type="button" onClick={() => { setTranslating(true); setTimeout(() => { setTranslating(false); setDone(true); }, 2000); }}
            disabled={translating}
            className="w-full rounded-xl bg-gold py-2.5 text-[11px] font-bold text-black shadow-forge active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-40">
            {translating ? <><Loader2 className="size-3.5 animate-spin" /> Translating...</> : <><Globe className="size-3.5" /> Translate Captions</>}
          </button>
        )}
      </div>
    </div>
  );
}
