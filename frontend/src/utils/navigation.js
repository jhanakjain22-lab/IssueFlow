import {
  Bell,
  CircleDot,
  FolderKanban,
  LayoutDashboard,
  Settings,
} from 'lucide-react'

export const navItems = [
  {
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
    description: 'Overview of your workspace activity.',
  },
  {
    label: 'Projects',
    path: '/projects',
    icon: FolderKanban,
    description: 'Create, organize, and manage your team projects.',
  },
  {
    label: 'My Issues',
    path: '/issues',
    icon: CircleDot,
    description: 'View and track issues assigned to you across projects.',
  },
  {
    label: 'Notifications',
    path: '/notifications',
    icon: Bell,
    description: 'Notification updates will be shown here.',
  },
  {
    label: 'Settings',
    path: '/settings',
    icon: Settings,
    description: 'Workspace and account settings will be configured here.',
  },
]
