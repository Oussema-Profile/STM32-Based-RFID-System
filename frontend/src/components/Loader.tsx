export function Loader({ label = 'Loading...' }: { label?: string }) {
  return <div className="loading-screen"><span className="spinner" /><p>{label}</p></div>
}
