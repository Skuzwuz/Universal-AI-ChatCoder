import { useEffect } from 'react'
import { useStore } from './store'
import Sidebar from './components/Sidebar'
import ChatWindow from './components/ChatWindow'
import FilePanel from './components/FilePanel'
import SettingsModal from './components/SettingsModal'
import { Settings, PanelRight } from 'lucide-react'

export default function App() {
  const {
    sidebarOpen,
    filePanelOpen,
    settingsOpen,
    pendingWrite,
    setSettingsOpen,
    setFilePanelOpen,
    loadConversations,
    loadSettings,
    confirmWrite,
    cancelWrite,
    error,
    clearError,
  } = useStore()

  useEffect(() => {
    loadConversations()
    loadSettings()
  }, [])

  return (
    <div className="flex flex-col h-screen bg-bg overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 h-11 border-b border-border bg-bg-surface flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-semibold text-gray-100 tracking-tight">
            Universal AI ChatCoder
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilePanelOpen(!filePanelOpen)}
            className={`p-1.5 rounded transition-colors ${filePanelOpen ? 'text-accent bg-accent/10' : 'text-muted hover:text-gray-300 hover:bg-bg-hover'}`}
            title="File workspace"
          >
            <PanelRight size={16} />
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded text-muted hover:text-gray-300 hover:bg-bg-hover transition-colors"
            title="Settings"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && <Sidebar />}
        <ChatWindow />
        {filePanelOpen && <FilePanel />}
      </div>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}

      {/* File write confirmation modal */}
      {pendingWrite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-bg-elevated border border-border rounded-md p-6 max-w-md w-full mx-4 shadow-2xl">
            <h3 className="text-gray-100 font-medium mb-2">Confirm file write</h3>
            <p className="text-muted text-sm mb-4">
              Write to <code className="text-gray-300 font-mono bg-bg px-1 py-0.5 rounded">{pendingWrite.path}</code>?
              <br />
              <span className="text-xs">{pendingWrite.size.toLocaleString()} bytes</span>
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={cancelWrite}
                className="px-4 py-2 text-sm rounded border border-border text-muted hover:text-gray-200 hover:border-gray-500 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmWrite}
                className="px-4 py-2 text-sm rounded bg-accent hover:bg-accent-hover text-white transition-colors"
              >
                Allow write
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error toast */}
      {error && (
        <div
          className="fixed bottom-4 right-4 z-50 bg-red-900/90 border border-red-700 text-red-100 text-sm px-4 py-3 rounded-md max-w-sm shadow-lg cursor-pointer"
          onClick={clearError}
        >
          {error}
          <span className="ml-2 text-red-300 text-xs">(click to dismiss)</span>
        </div>
      )}
    </div>
  )
}
