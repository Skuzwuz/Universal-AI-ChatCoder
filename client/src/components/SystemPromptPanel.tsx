import { useState } from 'react'
import { useStore } from '../store'
import { ChevronDown, ChevronUp, BookOpen } from 'lucide-react'

export default function SystemPromptPanel() {
  const { systemPrompt, setSystemPrompt, presets, loadPresets, applyPreset } = useStore()
  const [open, setOpen] = useState(false)
  const [showPresets, setShowPresets] = useState(false)

  const handleToggle = async () => {
    if (!open && presets.length === 0) await loadPresets()
    setOpen(!open)
  }

  return (
    <div className="border-b border-border bg-bg-surface flex-shrink-0">
      <button
        onClick={handleToggle}
        className="flex items-center gap-2 w-full px-4 py-2 text-xs text-muted hover:text-gray-300 transition-colors"
      >
        {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        <span>System prompt</span>
        {systemPrompt && (
          <span className="ml-auto text-accent text-xs">active</span>
        )}
      </button>

      {open && (
        <div className="px-4 pb-3">
          <textarea
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            placeholder="Enter a system prompt to guide the AI's behaviour…"
            rows={4}
            className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-gray-300 placeholder-muted resize-y outline-none focus:border-accent/60 transition-colors font-mono scrollbar-thin"
          />

          <div className="flex items-center justify-between mt-2">
            <button
              onClick={() => setShowPresets(!showPresets)}
              className="flex items-center gap-1.5 text-xs text-muted hover:text-gray-300 transition-colors"
            >
              <BookOpen size={11} />
              Presets
            </button>
            {systemPrompt && (
              <button
                onClick={() => setSystemPrompt('')}
                className="text-xs text-muted hover:text-red-400 transition-colors"
              >
                Clear
              </button>
            )}
          </div>

          {showPresets && presets.length > 0 && (
            <div className="mt-2 space-y-1 max-h-40 overflow-y-auto scrollbar-thin">
              {presets.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { applyPreset(p); setShowPresets(false) }}
                  className="w-full text-left text-xs px-2 py-1.5 rounded hover:bg-bg-hover text-gray-400 hover:text-gray-200 transition-colors truncate"
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          {showPresets && presets.length === 0 && (
            <p className="mt-2 text-xs text-muted">No presets saved. Create them in Settings.</p>
          )}
        </div>
      )}
    </div>
  )
}
