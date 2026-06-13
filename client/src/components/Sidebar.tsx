import { useState, useMemo } from 'react'
import { useStore } from '../store'
import { Plus, Search, Trash2, Pin, PinOff, MessageSquare, ChevronLeft } from 'lucide-react'
import type { Conversation } from '../types'

function groupByDate(convs: Conversation[]) {
  const now = Date.now()
  const DAY = 86_400_000
  const groups: Record<string, Conversation[]> = {
    Pinned: [],
    Today: [],
    Yesterday: [],
    'This week': [],
    Older: [],
  }
  for (const c of convs) {
    if (c.pinned) { groups['Pinned'].push(c); continue }
    const age = now - c.updated_at
    if (age < DAY) groups['Today'].push(c)
    else if (age < 2 * DAY) groups['Yesterday'].push(c)
    else if (age < 7 * DAY) groups['This week'].push(c)
    else groups['Older'].push(c)
  }
  return groups
}

export default function Sidebar() {
  const {
    conversations,
    activeConversation,
    searchQuery,
    selectConversation,
    createConversation,
    deleteConversation,
    pinConversation,
    setSidebarOpen,
    setSearchQuery,
  } = useStore()

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return conversations
    const q = searchQuery.toLowerCase()
    return conversations.filter(
      (c) =>
        c.title?.toLowerCase().includes(q) ||
        c.provider.toLowerCase().includes(q) ||
        c.model.toLowerCase().includes(q)
    )
  }, [conversations, searchQuery])

  const groups = useMemo(() => groupByDate(filtered), [filtered])

  const handleNew = async () => {
    await createConversation()
  }

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirmDelete === id) {
      await deleteConversation(id)
      setConfirmDelete(null)
    } else {
      setConfirmDelete(id)
      setTimeout(() => setConfirmDelete(null), 3000)
    }
  }

  const handlePin = async (c: Conversation, e: React.MouseEvent) => {
    e.stopPropagation()
    await pinConversation(c.id, !c.pinned)
  }

  return (
    <div className="w-60 flex-shrink-0 border-r border-border bg-bg-surface flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border">
        <button
          onClick={handleNew}
          className="flex-1 flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover text-white text-sm rounded transition-colors font-medium"
        >
          <Plus size={14} />
          New chat
        </button>
        <button
          onClick={() => setSidebarOpen(false)}
          className="p-1.5 text-muted hover:text-gray-300 hover:bg-bg-hover rounded transition-colors"
          title="Collapse sidebar"
        >
          <ChevronLeft size={14} />
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-border">
        <div className="flex items-center gap-2 bg-bg rounded px-2 py-1.5">
          <Search size={13} className="text-muted flex-shrink-0" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations"
            className="bg-transparent text-sm text-gray-300 placeholder-muted w-full outline-none"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {Object.entries(groups).map(([label, items]) => {
          if (!items.length) return null
          return (
            <div key={label}>
              <div className="px-3 py-1.5 text-xs font-medium text-muted uppercase tracking-wider">
                {label}
              </div>
              {items.map((c) => (
                <div
                  key={c.id}
                  onClick={() => selectConversation(c.id)}
                  onMouseEnter={() => setHoveredId(c.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`group flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors ${
                    activeConversation?.id === c.id
                      ? 'bg-bg-hover text-gray-100'
                      : 'text-gray-400 hover:bg-bg-hover hover:text-gray-200'
                  }`}
                >
                  <MessageSquare size={13} className="flex-shrink-0 text-muted" />
                  <span className="flex-1 text-sm truncate">
                    {c.title ?? 'New conversation'}
                  </span>
                  {(hoveredId === c.id || activeConversation?.id === c.id) && (
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        onClick={(e) => handlePin(c, e)}
                        className="p-1 rounded hover:bg-bg text-muted hover:text-gray-300 transition-colors"
                        title={c.pinned ? 'Unpin' : 'Pin'}
                      >
                        {c.pinned ? <PinOff size={11} /> : <Pin size={11} />}
                      </button>
                      <button
                        onClick={(e) => handleDelete(c.id, e)}
                        className={`p-1 rounded transition-colors ${
                          confirmDelete === c.id
                            ? 'text-red-400 hover:text-red-300 bg-red-900/30'
                            : 'text-muted hover:text-red-400 hover:bg-red-900/20'
                        }`}
                        title={confirmDelete === c.id ? 'Click again to confirm' : 'Delete'}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        })}
        {filtered.length === 0 && (
          <div className="px-3 py-8 text-center text-muted text-sm">
            {searchQuery ? 'No results' : 'No conversations yet'}
          </div>
        )}
      </div>
    </div>
  )
}
