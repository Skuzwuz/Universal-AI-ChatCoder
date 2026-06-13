import { useState, useRef, useCallback } from 'react'
import { useStore } from '../store'
import ProviderSelector from './ProviderSelector'
import ModelSelector from './ModelSelector'
import { Send, Paperclip, X } from 'lucide-react'

export default function InputBar() {
  const {
    activeConversation,
    isStreaming,
    attachedFiles,
    detachFile,
    sendMessage,
    createConversation,
  } = useStore()

  const [input, setInput] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleSubmit = useCallback(async () => {
    const content = input.trim()
    if (!content || isStreaming) return

    let convId = activeConversation?.id
    if (!convId) {
      convId = (await createConversation()) ?? undefined
      if (!convId) return
    }

    setInput('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
    await sendMessage(content)
  }, [input, isStreaming, activeConversation, createConversation, sendMessage])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    const ta = e.target
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'
  }

  return (
    <div className="border-t border-border bg-bg-surface px-4 py-3">
      {/* Attached files */}
      {attachedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {attachedFiles.map((f) => (
            <div
              key={f.path}
              className="flex items-center gap-1.5 bg-bg-elevated border border-border rounded px-2 py-1 text-xs text-gray-300"
            >
              <Paperclip size={10} className="text-muted" />
              <span className="font-mono">{f.name}</span>
              <button
                onClick={() => detachFile(f.path)}
                className="text-muted hover:text-red-400 transition-colors ml-0.5"
              >
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Provider + model row */}
      <div className="flex items-center gap-2 mb-2">
        <ProviderSelector />
        <ModelSelector />
      </div>

      {/* Text input */}
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder="Type a message… (Enter to send, Shift+Enter for newline)"
          rows={1}
          disabled={isStreaming}
          className="flex-1 bg-bg border border-border rounded px-3 py-2.5 text-sm text-gray-100 placeholder-muted resize-none outline-none focus:border-accent/60 transition-colors disabled:opacity-50 scrollbar-thin font-sans"
          style={{ minHeight: '42px', maxHeight: '200px' }}
        />
        <button
          onClick={handleSubmit}
          disabled={!input.trim() || isStreaming}
          className="flex-shrink-0 p-2.5 bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white rounded transition-colors"
          title="Send (Enter)"
        >
          {isStreaming ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Send size={16} />
          )}
        </button>
      </div>
    </div>
  )
}
