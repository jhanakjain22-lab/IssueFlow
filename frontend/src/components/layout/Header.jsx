import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useNotificationCenter } from '../../context/NotificationContext'
import GlobalSearchModal from '../search/GlobalSearchModal'

function getInitials(name, email) {
  const source = (name || email || 'U').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return source.slice(0, 2).toUpperCase()
}

export default function Header({ title, breadcrumbs = [], onOpenSidebar }) {
  const { user, logout } = useAuth()
  const { unreadCount, unreadCountError } = useNotificationCenter()
  const navigate = useNavigate()
  const [searchOpen, setSearchOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const profileRef = useRef(null)
  const displayName = user?.name?.trim() || user?.email?.split('@')[0] || 'User'

  useEffect(() => {
    function onKeyDown(event) {
      const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
      if (!isShortcut) return
      event.preventDefault()
      setSearchOpen(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!profileOpen) return undefined
    function onPointerDown(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false)
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') setProfileOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [profileOpen])

  const notificationLabel =
    unreadCount > 0
      ? `Notifications, ${unreadCount} unread`
      : unreadCountError
        ? 'Notifications, unread count unavailable'
        : 'Notifications'

  function handleLogout() {
    setProfileOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <div className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex" aria-label="Breadcrumb">
            <Link to="/" className="transition hover:text-slate-800">Home</Link>
            {breadcrumbs.map((crumb, index) => (
              <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                <span className="text-slate-300" aria-hidden="true">/</span>
                {index === breadcrumbs.length - 1 ? (
                  <span className="truncate font-medium text-slate-700" aria-current="page">
                    {crumb.label}
                  </span>
                ) : (
                  <Link to={crumb.to} className="truncate transition hover:text-slate-800">
                    {crumb.label}
                  </Link>
                )}
              </span>
            ))}
          </div>
          <div className="flex items-baseline gap-3">
            <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              {title}
            </h1>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-500 shadow-sm transition hover:border-slate-300 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:w-52 md:justify-start md:px-3"
          aria-label="Search projects and issues"
          title="Search projects and issues (Ctrl/Cmd+K)"
        >
          <Search size={16} aria-hidden="true" />
          <span className="hidden md:inline">Search anything...</span>
          <kbd className="ml-auto hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-400 md:inline">
            ⌘K
          </kbd>
        </button>

        <Link
          to="/notifications"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={notificationLabel}
          title={notificationLabel}
        >
          <Bell size={19} aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex min-w-[1.05rem] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold leading-[1.05rem] text-white ring-2 ring-white" aria-hidden="true">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className="flex items-center gap-2 rounded-lg p-1 pr-1.5 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-label="Open account menu"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
              {user?.avatarUrl && failedAvatarUrl !== user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setFailedAvatarUrl(user.avatarUrl)}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(user?.name, user?.email)
              )}
            </span>
            <ChevronDown size={14} className="hidden text-slate-400 sm:block" aria-hidden="true" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-11 z-30 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/5" role="menu">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="truncate text-sm font-semibold text-slate-900">{displayName}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <div className="p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setProfileOpen(false); navigate('/settings') }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Settings size={16} className="text-slate-400" aria-hidden="true" />
                  Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 transition hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  <LogOut size={16} aria-hidden="true" />
                  Log out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {searchOpen && <GlobalSearchModal onClose={() => setSearchOpen(false)} />}
    </header>
  )
}
