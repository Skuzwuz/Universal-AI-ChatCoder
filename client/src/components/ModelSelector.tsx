import { useStore } from '../store'

export default function ModelSelector() {
  const { currentProvider, currentModel, providers, setModel } = useStore()

  const providerInfo = providers.find((p) => p.id === currentProvider)
  const models = providerInfo?.models ?? []

  return (
    <select
      value={currentModel}
      onChange={(e) => setModel(e.target.value)}
      className="bg-bg border border-border text-sm text-gray-300 rounded px-2 py-1.5 outline-none focus:border-accent/60 cursor-pointer transition-colors hover:border-gray-500"
    >
      {models.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  )
}
