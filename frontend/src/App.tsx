import { useEffect, useState } from 'react'

export function App() {
  const [today, setToday] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/meta')
      .then((response) => response.json())
      .then((meta: { today: string }) => setToday(meta.today))
  }, [])

  return (
    <main className="p-10">
      <h1 className="text-[28px] font-semibold">Accountable</h1>
      <p className="font-serif text-xl">{today ? `Today is ${today}` : 'Loading'}</p>
    </main>
  )
}
