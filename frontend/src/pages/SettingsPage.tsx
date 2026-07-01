import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Upload, Save } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../api/client";

const CARD_BG = "#2b2d31";
const BORDER = "#3f4147";
const ACCENT = "#5865f2";
const TEXT_MUTED = "#949ba4";
const INPUT_BG = "#1e1f22";

export default function SettingsPage() {
  const navigate = useNavigate();
  const [apiKey, setApiKey] = useState("");

  const { data: prefs } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data } = await apiClient.get<Record<string, string>>("/settings");
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      apiClient.put(`/settings/${key}`, { key, value }),
    onSuccess: () => toast.success("Saved"),
    onError: () => toast.error("Save failed"),
  });

  const handleExport = async () => {
    try {
      const { data } = await apiClient.post("/sync/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `studying-app-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded");
    } catch {
      toast.error("Export failed");
    }
  };

  const handleImport = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        await apiClient.post("/sync/import", data);
        toast.success("Import complete. Restart the app for full effect.");
      } catch {
        toast.error("Import failed. Check the file format.");
      }
    };
    input.click();
  };

  const handleRunLint = () => navigate("/lint");

  return (
    <div className="mx-auto max-w-2xl px-6 py-8 h-full overflow-y-auto">
      <button
        onClick={() => navigate("/")}
        className="mb-4 flex items-center gap-1 text-xs transition-colors"
        style={{ color: TEXT_MUTED }}
        onMouseEnter={(e) => { e.currentTarget.style.color = "#dbdee1"; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = TEXT_MUTED; }}
      >
        <ArrowLeft size={12} /> Home
      </button>

      <h2 className="text-xl font-bold" style={{ color: "#dbdee1" }}>Settings</h2>

      {/* API Key */}
      <div className="mt-6 space-y-6">
        <Section title="Deepseek API Key">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={prefs?.deepseek_api_key ? "•••••••• (saved)" : "sk-..."}
            className="w-full rounded-lg border px-3 py-2 text-sm font-mono outline-none"
            style={{ background: INPUT_BG, borderColor: BORDER, color: "#dbdee1" }}
          />
          <button
            onClick={() => {
              if (apiKey.trim()) saveMutation.mutate({ key: "deepseek_api_key", value: apiKey.trim() });
            }}
            className="mt-2 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition-colors"
            style={{ background: ACCENT }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "#4752c4"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = ACCENT; }}
          >
            <Save size={12} /> Save Key
          </button>
        </Section>

        <Section title="Review Preferences">
          <LabeledInput
            label="Merge window (minutes)"
            defaultValue={prefs?.review_window_minutes || "120"}
            onSave={(v) => saveMutation.mutate({ key: "review_window_minutes", value: v })}
          />
          <LabeledInput
            label="Default questions per test"
            defaultValue={prefs?.default_question_count || "10"}
            onSave={(v) => saveMutation.mutate({ key: "default_question_count", value: v })}
          />
        </Section>

        <Section title="Wiki Maintenance">
          <button
            onClick={handleRunLint}
            className="rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
            style={{ borderColor: BORDER, color: "#dbdee1" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "#35373c"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          >
            Run Wiki Lint
          </button>
        </Section>

        <Section title="Data">
          <div className="flex gap-3">
            <button
              onClick={handleExport}
              className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
              style={{ borderColor: BORDER, color: "#dbdee1" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#35373c"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              <Download size={14} /> Export
            </button>
            <button
              onClick={handleImport}
              className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
              style={{ borderColor: BORDER, color: "#dbdee1" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#35373c"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              <Upload size={14} /> Import
            </button>
          </div>
        </Section>
      </div>
    </div>
  );
}

/* ── Helpers ────────────────────────────────────────────────── */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-4" style={{ background: CARD_BG, borderColor: BORDER }}>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: TEXT_MUTED }}>
        {title}
      </h3>
      {children}
    </div>
  );
}

function LabeledInput({
  label, defaultValue, onSave,
}: {
  label: string; defaultValue: string; onSave: (v: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="mb-2 flex items-center gap-3">
      <label className="w-48 text-sm" style={{ color: TEXT_MUTED }}>{label}</label>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="flex-1 rounded-lg border px-2 py-1 text-sm outline-none"
        style={{ background: INPUT_BG, borderColor: BORDER, color: "#dbdee1" }}
      />
      <button
        onClick={() => onSave(value)}
        className="rounded-lg px-2 py-1 text-xs font-medium text-white"
        style={{ background: ACCENT }}
      >
        Save
      </button>
    </div>
  );
}
