import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { NotificationProvider } from '../../context/NotificationContext'
import { navItems } from '../../utils/navigation'
import Header from './Header'
import Sidebar from './Sidebar'

const SIDEBAR_COLLAPSED_KEY = 'issueflow.sidebar.collapsed'

function getTitle(pathname) {
  if (pathname.startsWith('/projects/') && pathname.endsWith('/board')) {
    return 'Board'
  }
  if (pathname.match(/^\/projects\/[^/]+\/issues\/[^/]+/)) {
    return 'Issue details'
  }
  if (pathname.startsWith('/projects/') && pathname.endsWith('/issues')) {
    return 'Issues'
  }
  if (pathname.match(/^\/projects\/[^/]+$/)) {
    return 'Project details'
  }

  const match = navItems.find((item) =>
    item.path === '/' ? pathname === '/' : pathname.startsWith(item.path),
  )
  return match?.label ?? 'Workspace'
}

function getBreadcrumbs(pathname) {
  const crumbs = []
  const top = navItems.find((item) =>
    item.path === '/' ? pathname === '/' : pathname.startsWith(item.path),
  )
  if (top) crumbs.push({ label: top.label, to: top.path })

  if (pathname.startsWith('/projects/') && pathname !== '/projects') {
    crumbs.push({ label: 'Projects', to: '/projects' })
    const parts = pathname.split('/').filter(Boolean) // [projects, id, board|issues, issueId]
    if (parts[2] === 'board') crumbs.push({ label: 'Board', to: pathname })
    else if (parts[2] === 'issues' && parts[3]) {
      crumbs.push({ label: 'Issues', to: `/projects/${parts[1]}/issues` })
      crumbs.push({ label: 'Issue details', to: pathname })
    } else if (parts[2] === 'issues') {
      crumbs.push({ label: 'Issues', to: pathname })
    } else {
      crumbs.push({ label: 'Project details', to: pathname })
    }
  }

  // de-duplicate adjacent
  return crumbs.filter((c, i) => i === 0 || c.label !== crumbs[i - 1].label)
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
    } catch {
      return false
    }
  })
  const location = useLocation()
  const title = getTitle(location.pathname)
  const breadcrumbs = useMemo(() => getBreadcrumbs(location.pathname), [location.pathname])

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0')
    } catch {
      // ignore
    }
  }, [collapsed])

  // Close mobile nav on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <NotificationProvider>
      <div className="min-h-screen bg-[#f6f8fb] text-slate-900">
        <Sidebar
          mobileOpen={mobileOpen}
          collapsed={collapsed}
          onClose={() => setMobileOpen(false)}
          onToggleCollapse={() => setCollapsed((v) => !v)}
        />
        <div className={`transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
          <Header
            title={title}
            breadcrumbs={breadcrumbs}
            onOpenSidebar={() => setMobileOpen(true)}
          />
          <main className="px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </NotificationProvider>
  )
}
