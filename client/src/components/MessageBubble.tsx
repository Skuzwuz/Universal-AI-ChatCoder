import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Copy, Check, ChevronDown, ChevronUp } from 'lucide-react'
import type { Message } from '../types'

interface Props {
  message: Message
  streaming?: boolean
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1 text-xs text-muted hover:text-gray-300 transition-colors"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function ThinkingBlock({ content }: { content: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="thinking-block mb-3">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 w-full px-3 py-2 text-xs text-muted hover:text-gray-400 transition-colors"
      >
        {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        <span>Reasoning</span>
      </button>
      {open && (
        <div className="px-3 pb-2 text-xs text-muted font-mono whitespace-pre-wrap border-t border-border mt-0 pt-2">
          {content}
        </div>
      )}
    </div>
  )
}

function parseThinking(content: string): { thinking: string | null; main: string } {
  const match = content.match(/^<thinking>([\s\S]*?)<\/thinking>\s*/i)
  if (match) {
    return { thinking: match[1], main: content.slice(match[0].length) }
  }
  return { thinking: null, main: content }
}

export default function MessageBubble({ message, streaming }: Props) {
  const isUser = message.role === 'user'
  const { thinking, main } = parseThinking(message.content)

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4 animate-fade-in`}>
      <div className={`max-w-[85%] ${isUser ? 'order-2' : 'order-1'}`}>
        {/* Role label */}
        <div className={`text-xs text-muted mb-1 ${isUser ? 'text-right' : 'text-left'}`}>
          {isUser ? 'You' : message.model ?? 'Assistant'}
          {message.tokens_output != null && (
            <span className="ml-2 opacity-60">
              {message.tokens_input ?? '?'} → {message.tokens_output} tokens
            </span>
          )}
        </div>

        {isUser ? (
          <div className="bg-accent/20 border border-accent/30 rounded-md px-4 py-3 text-sm text-gray-100 whitespace-pre-wrap">
            {message.content}
          </div>
        ) : (
          <div className="text-sm">
            {thinking && <ThinkingBlock content={thinking} />}
            <div className="prose prose-invert prose-sm max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={{
                  code({ node, className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '')
                    const isBlock = !!(node?.position?.start.line !== node?.position?.end.line) || !!match
                    const codeText = String(children).replace(/\n$/, '')

                    if (!isBlock) {
                      return (
                        <code className="bg-bg-elevated px-1 py-0.5 rounded text-xs font-mono text-gray-200" {...props}>
                          {children}
                        </code>
                      )
                    }

                    return (
                      <div className="my-3 rounded-md overflow-hidden border border-border">
                        <div className="flex items-center justify-between px-3 py-1.5 bg-bg-elevated border-b border-border">
                          <span className="text-xs text-muted font-mono">{match?.[1] ?? 'code'}</span>
                          <CopyButton text={codeText} />
                        </div>
                        <div className="overflow-x-auto">
                          <pre className="p-4 text-xs leading-relaxed">
                            <code className={className} {...props}>
                              {children}
                            </code>
                          </pre>
                        </div>
                      </div>
                    )
                  },
                  table({ children }) {
                    return (
                      <div className="overflow-x-auto my-3">
                        <table className="border-collapse w-full text-xs">{children}</table>
                      </div>
                    )
                  },
                  th({ children }) {
                    return (
                      <th className="border border-border bg-bg-elevated px-3 py-2 text-left font-medium text-gray-200">
                        {children}
                      </th>
                    )
                  },
                  td({ children }) {
                    return (
                      <td className="border border-border px-3 py-2 text-gray-300">{children}</td>
                    )
                  },
                }}
              >
                {main}
              </ReactMarkdown>
              {streaming && (
                <span className="inline-block w-1.5 h-4 bg-accent ml-0.5 animate-pulse align-middle" />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
