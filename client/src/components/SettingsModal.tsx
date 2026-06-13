import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { X, Eye, EyeOff, CheckCircle, XCircle, Loader, Plus, Trash2 } from 'lucide-react'
import type { SystemPromptPreset } from '../types'

interface Props {
  onClose: () => void
}

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: 'Anthropic (Claude)',
  openai: 'OpenAI (GPT)',
  deepseek: 'DeepSeek',
  gemini: 'Google (Gemini)',
  grok: 'xAI (Grok)',
}

function ApiKeyRow({ provider }: { provider: string }) {
  const { settings, saveApiKey, testApiKey } = useStore()
  const [key, setKey] = useState('')
  const [show, setShow] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<boolean | null>(null)
  const [saved, setSaved] = useState(false)

  const hasKey = settings?.apiKeyStatus[provider] ?? false

  const handleSave = async () => {
    if (!key.trim()) return
    await saveApiKey(provider, key.trim())
    setKey('')
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    const ok = await testApiKey(provider)
    setTestResult(ok)
    setTesting(false)
  }

  return (
    <div className="py-3 border-b border-border last:border-0">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-gray-300">{PROVIDER_LABELS[provider] ?? provider}</span>
        <div className="flex items-center gap-2">
          {hasKey && (
            <span className="text-xs text-green-500 flex items-center gap-1">
              <CheckCircle size={11} /> Configured
            </span>
          )}
          {testResult === true && <span className="text-xs text-green-500">Valid</span>}
          {testResult === false && <span className="text-xs text-red-400">Invalid</span>}
        </div>
      </div>
      <div className="flex gap-2">
        <div className="flex-1 flex items-center bg-bg border border-border rounded overflow-hidden focus-within:border-accent/60 transition-colors">
          <input
            type={show ? 'text' : 'password'}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={hasKey ? 'Enter new key to replace…' : 'Enter API key…'}
            className="flex-1 bg-transparent px-3 py-2 text-sm text-gray-300 placeholder-muted outline-none font-mono"
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          />
          <button
            onClick={() => setShow(!show)}
            className="px-2 text-muted hover:text-gray-300 transition-colors"
          >
            {show ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        <button
          onClick={handleSave}
          disabled={!key.trim()}
          className="px-3 py-2 text-sm bg-accent hover:bg-accent-hover disabled:opacity-40 text-white rounded transition-colors"
        >
          {saved ? 'Saved' : 'Save'}
        </button>
        {hasKey && (
          <button
            onClick={handleTest}
            disabled={testing}
            className="px-3 py-2 text-sm border border-border text-muted hover:text-gray-200 hover:border-gray-500 rounded transition-colors"
          >
            {testing ? <Loader size={14} className="animate-spin" /> : 'Test'}
          </button>
        )}
      </div>
    </div>
  )
}

function PresetsTab() {
  const { presets, loadPresets, savePreset, deletePreset } = useStore()
  const [name, setName] = useState('')
  const [prompt, setPrompt] = useState('')

  useEffect(() => { loadPresets() }, [])

  const handleSave = async () => {
    if (!name.trim() || !prompt.trim()) return
    await savePreset(name.trim(), prompt.trim())
    setName('')
    setPrompt('')
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium text-gray-300 mb-3">Saved presets</h3>
        {presets.length === 0 ? (
          <p className="text-sm text-muted">No presets yet.</p>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto scrollbar-thin">
            {presets.map((p: SystemPromptPreset) => (
              <div key={p.id} className="flex items-start gap-3 bg-bg-elevated rounded p-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-200 mb-1">{p.name}</p>
                  <p className="text-xs text-muted line-clamp-2">{p.prompt}</p>
                </div>
                <button
                  onClick={() => deletePreset(p.id)}
                  className="text-muted hover:text-red-400 transition-colors flex-shrink-0 mt-0.5"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-medium text-gray-300 mb-3">New preset</h3>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Preset name (e.g. Python Dev)"
          className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-gray-300 placeholder-muted outline-none focus:border-accent/60 transition-colors mb-2"
        />
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="System prompt text…"
          rows={4}
          className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-gray-300 placeholder-muted resize-y outline-none focus:border-accent/60 transition-colors mb-2 font-mono scrollbar-thin"
        />
        <button
          onClick={handleSave}
          disabled={!name.trim() || !prompt.trim()}
          className="flex items-center gap-1.5 px-3 py-2 text-sm bg-accent hover:bg-accent-hover disabled:opacity-40 text-white rounded transition-colors"
        >
          <Plus size={14} /> Save preset
        </button>
      </div>
    </div>
  )
}

export default function SettingsModal({ onClose }: Props) {
  const { settings, saveSettings } = useStore()
  const [tab, setTab] = useState<'keys' | 'general' | 'presets'>('keys')
  const [workspaceRoot, setWorkspaceRoot] = useState(settings?.workspaceRoot ?? '')
  const [defaultPrompt, setDefaultPrompt] = useState(settings?.defaultSystemPrompt ?? '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (settings) {
      setWorkspaceRoot(settings.workspaceRoot)
      setDefaultPrompt(settings.defaultSystemPrompt)
    }
  }, [settings])

  const handleSaveGeneral = async () => {
    setSaving(true)
    await saveSettings({ workspaceRoot, defaultSystemPrompt: defaultPrompt } as any)
    setSaving(false)
  }

  const providers = Object.keys(PROVIDER_LABELS)

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-bg-elevated border border-border rounded-md w-full max-w-lg mx-4 shadow-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-gray-100 font-medium">Settings</h2>
          <button onClick={onClose} className="text-muted hover:text-gray-300 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border px-5">
          {(['keys', 'general', 'presets'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`py-2.5 px-3 text-sm transition-colors border-b-2 mr-1 -mb-px ${
                tab === t
                  ? 'border-accent text-accent'
                  : 'border-transparent text-muted hover:text-gray-300'
              }`}
            >
              {t === 'keys' ? 'API Keys' : t === 'general' ? 'General' : 'Prompt Presets'}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto scrollbar-thin px-5 py-4">
          {tab === 'keys' && (
            <div>
              <p className="text-xs text-muted mb-4">Keys are encrypted at rest and never exposed after entry.</p>
              {providers.map((p) => <ApiKeyRow key={p} provider={p} />)}
            </div>
          )}

          {tab === 'general' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-300 mb-1.5">Workspace root</label>
                <input
                  value={workspaceRoot}
                  onChange={(e) => setWorkspaceRoot(e.target.value)}
                  placeholder="/path/to/your/project"
                  className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-gray-300 placeholder-muted font-mono outline-none focus:border-accent/60 transition-colors"
                />
                <p className="text-xs text-muted mt-1">Directory exposed in the file panel</p>
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-1.5">Default system prompt</label>
                <textarea
                  value={defaultPrompt}
                  onChange={(e) => setDefaultPrompt(e.target.value)}
                  placeholder="Applied to every new conversation unless overridden…"
                  rows={5}
                  className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-gray-300 placeholder-muted font-mono resize-y outline-none focus:border-accent/60 transition-colors scrollbar-thin"
                />
              </div>
              <button
                onClick={handleSaveGeneral}
                disabled={saving}
                className="px-4 py-2 text-sm bg-accent hover:bg-accent-hover disabled:opacity-60 text-white rounded transition-colors"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}

          {tab === 'presets' && <PresetsTab />}
        </div>
      </div>
    </div>
  )
}
