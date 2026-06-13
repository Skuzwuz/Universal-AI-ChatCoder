import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { Folder, FileText, RefreshCw, Paperclip, X } from 'lucide-react'
import type { FileNode } from '../types'

function FileTree({
  nodes,
  depth = 0,
}: {
  nodes: FileNode[]
  depth?: number
}) {
  const { attachedFiles, attachFile, detachFile } = useStore()
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const toggle = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      next.has(path) ? next.delete(path) : next.add(path)
      return next
    })
  }

  return (
    <div>
      {nodes.map((node) => {
        const isAttached = attachedFiles.some((f) => f.path === node.path)
        const isOpen = expanded.has(node.path)

        return (
          <div key={node.path}>
            <div
              className="flex items-center gap-1.5 group cursor-pointer px-2 py-1 hover:bg-bg-hover rounded transition-colors"
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              onClick={() => node.type === 'directory' ? toggle(node.path) : null}
            >
              {node.type === 'directory' ? (
                <Folder size={13} className="text-yellow-600 flex-shrink-0" />
              ) : (
                <FileText size={13} className="text-muted flex-shrink-0" />
              )}
              <span className={`text-xs flex-1 truncate ${node.type === 'directory' ? 'text-gray-300' : 'text-gray-400'}`}>
                {node.name}
              </span>
              {node.type === 'file' && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    isAttached ? detachFile(node.path) : attachFile(node.path)
                  }}
                  className={`opacity-0 group-hover:opacity-100 p-0.5 rounded transition-all ${
                    isAttached ? 'text-accent opacity-100' : 'text-muted hover:text-accent'
                  }`}
                  title={isAttached ? 'Detach file' : 'Attach to next message'}
                >
                  {isAttached ? <X size={11} /> : <Paperclip size={11} />}
                </button>
              )}
            </div>
            {node.type === 'directory' && isOpen && node.children && (
              <FileTree nodes={node.children} depth={depth + 1} />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function FilePanel() {
  const { fileTree, settings, loadFileTree } = useStore()
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    handleRefresh()
  }, [])

  const handleRefresh = async () => {
    setLoading(true)
    await loadFileTree()
    setLoading(false)
  }

  return (
    <div className="w-56 flex-shrink-0 border-l border-border bg-bg-surface flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <span className="text-xs font-medium text-muted uppercase tracking-wider">Workspace</span>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="p-1 text-muted hover:text-gray-300 transition-colors disabled:opacity-50"
          title="Refresh"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {settings?.workspaceRoot ? (
        <div className="flex-1 overflow-y-auto scrollbar-thin py-1">
          {fileTree.length > 0 ? (
            <FileTree nodes={fileTree} />
          ) : (
            <div className="px-3 py-4 text-xs text-muted text-center">
              {loading ? 'Loading…' : 'No files found'}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center px-3">
          <p className="text-xs text-muted text-center">
            Set a workspace root in Settings to browse files
          </p>
        </div>
      )}

      {settings?.workspaceRoot && (
        <div className="px-3 py-2 border-t border-border">
          <p className="text-xs text-muted truncate" title={settings.workspaceRoot}>
            {settings.workspaceRoot}
          </p>
        </div>
      )}
    </div>
  )
}
