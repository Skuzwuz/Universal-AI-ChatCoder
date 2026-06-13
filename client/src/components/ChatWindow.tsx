import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import MessageBubble from './MessageBubble'
import InputBar from './InputBar'
import SystemPromptPanel from './SystemPromptPanel'
import { Bot } from 'lucide-react'
import type { Message } from '../types'

export default function ChatWindow() {
  const {
    activeConversation,
    streamingContent,
    isStreaming,
    sidebarOpen,
    setSidebarOpen,
  } = useStore()

  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConversation?.messages.length, streamingContent])

  const streamingMessage: Message | null = isStreaming || streamingContent
    ? {
        id: 'streaming',
        conversation_id: activeConversation?.id ?? '',
        role: 'assistant',
        content: streamingContent,
        provider: null,
        model: activeConversation?.model ?? null,
        tokens_input: null,
        tokens_output: null,
        created_at: Date.now(),
      }
    : null

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-bg">
      {/* System prompt panel */}
      <SystemPromptPanel />

      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-4">
        {!activeConversation ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="mb-8 text-xs text-muted hover:text-gray-300 border border-border rounded px-3 py-1.5 transition-colors"
              >
                Show sidebar
              </button>
            )}
            <div className="w-12 h-12 rounded-full bg-bg-elevated border border-border flex items-center justify-center mb-4">
              <Bot size={24} className="text-muted" />
            </div>
            <p className="text-gray-400 text-sm mb-1">Select a conversation or start a new chat</p>
            <p className="text-muted text-xs">Configure your provider and API keys in Settings</p>
          </div>
        ) : (
          <>
            {activeConversation.messages.length === 0 && !isStreaming && (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <div className="w-10 h-10 rounded-full bg-bg-elevated border border-border flex items-center justify-center mb-3">
                  <Bot size={20} className="text-muted" />
                </div>
                <p className="text-gray-400 text-sm">Send a message to begin</p>
              </div>
            )}
            {activeConversation.messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {streamingMessage && (
              <MessageBubble message={streamingMessage} streaming={isStreaming} />
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <InputBar />
    </div>
  )
}
