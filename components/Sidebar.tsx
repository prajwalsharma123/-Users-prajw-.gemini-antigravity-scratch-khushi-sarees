'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard, ShoppingCart, Package, Users, Truck,
  Receipt, BarChart3, Settings,
  LogOut, Menu, X, UserCog, BookOpen, Wallet, QrCode, Landmark, Plus
} from 'lucide-react'
import { useState } from 'react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/sales', label: 'Sales & Billing', icon: ShoppingCart },
  { href: '/purchases', label: 'Purchases', icon: Package },
  { href: '/inventory', label: 'Inventory', icon: Package },
  { href: '/barcodes', label: 'Barcodes & QR', icon: QrCode },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/suppliers', label: 'Suppliers', icon: Truck },
  { href: '/expenses', label: 'Expenses', icon: Receipt },
  { href: '/employees', label: 'Employees', icon: UserCog },
  { href: '/payments', label: 'Payments', icon: Wallet },
  { href: '/cash-bank', label: 'Cash & Bank Tally', icon: Landmark },
  { href: '/accounting', label: 'Accounting', icon: BookOpen },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b flex items-center justify-between" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="KHUSHI SAREES" className="w-12 h-9 rounded-lg object-contain bg-[#FAF5EB] p-0.5 flex-shrink-0" />
          <div>
            <div className="text-white font-bold tracking-wide text-sm">KHUSHI SAREES</div>
            <div className="text-xs" style={{ color: '#D4AF37' }}>Business ERP</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-white/80 hover:text-white"
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 overflow-y-auto">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={`sidebar-link flex items-center gap-3 px-5 py-2.5 text-sm ${active ? 'active' : ''}`}
            >
              <Icon size={16} />
              {label}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="p-4 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
        <button onClick={handleLogout} className="sidebar-link flex items-center gap-3 px-2 py-2 text-sm w-full rounded">
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile Sticky Top Header */}
      <header
        className="sticky top-0 z-30 md:hidden flex items-center justify-between px-3 py-2.5 text-white shadow-sm"
        style={{ background: '#3D0E0E' }}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="p-2 rounded-lg text-white hover:bg-white/10"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2">
            <img src="/logo.png" alt="KHUSHI SAREES" className="w-9 h-7 rounded bg-[#FAF5EB] p-0.5 object-contain" />
            <span className="font-bold text-sm tracking-wide">KHUSHI SAREES</span>
          </Link>
        </div>
        <Link
          href="/sales/new"
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#3D0E0E]"
          style={{ background: '#D4AF37' }}
        >
          <Plus size={14} /> New Bill
        </Link>
      </header>

      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.5)' }} />
        </div>
      )}

      {/* Mobile drawer */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 sidebar md:hidden transition-transform duration-200 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <SidebarContent />
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-56 sidebar fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Bottom Quick Navigation Bar */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white border-t border-[#E6DCD2] grid grid-cols-5 text-[11px] font-medium shadow-lg"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {[
          { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
          { href: '/sales/new', label: 'POS Bill', icon: ShoppingCart },
          { href: '/inventory', label: 'Stock', icon: Package },
          { href: '/accounting', label: 'Accounts', icon: BookOpen },
        ].map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center py-2 gap-0.5 ${
                active ? 'text-[#6B1A1A] font-bold' : 'text-stone-500'
              }`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex flex-col items-center justify-center py-2 gap-0.5 text-stone-500"
        >
          <Menu size={18} />
          <span>More</span>
        </button>
      </nav>
    </>
  )
}
