import Sidebar from '@/components/Sidebar'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-hidden" style={{ background: '#FAF7F0' }}>
      <Sidebar />
      <main className="md:ml-56 min-h-screen pb-20 md:pb-6">
        <div className="p-3 sm:p-4 md:p-6 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  )
}
