import { useStore } from '../store'

export default function ProviderSelector() {
  const { currentProvider, providers, setProvider } = useStore()

  return (
    <select
      value={currentProvider}
      onChange={(e) => setProvider(e.target.value)}
      className="bg-bg border border-border text-sm text-gray-300 rounded px-2 py-1.5 outline-none focus:border-accent/60 cursor-pointer transition-colors hover:border-gray-500"
    >
      {providers.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  )
}
