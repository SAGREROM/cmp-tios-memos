export default function Toast({ toasts }) {
  if (toasts.length === 0) return null
  return (
    <div className="fixed bottom-4 right-4 z-[120] flex flex-col gap-2">
      {toasts.map(t => (
        <div key={t.id} className="bg-slate-900 text-white px-6 py-3 rounded-xl shadow-2xl text-sm font-bold animate-in">
          {t.msg}
        </div>
      ))}
    </div>
  )
}
