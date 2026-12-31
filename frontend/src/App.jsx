import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import ProtectedRoute from './components/layout/ProtectedRoute'
import PublicOnlyRoute from './components/layout/PublicOnlyRoute'
import DashboardPage from './pages/DashboardPage'
import GoogleCallbackPage from './pages/GoogleCallbackPage'
import LoginPage from './pages/LoginPage'
import MyIssuesPage from './pages/MyIssuesPage'
import NotificationsPage from './pages/NotificationsPage'
import PlaceholderPage from './pages/PlaceholderPage'
import IssueDetailsPage from './pages/IssueDetailsPage'
import ProjectBoardPage from './pages/ProjectBoardPage'
import ProjectDetailsPage from './pages/ProjectDetailsPage'
import ProjectIssuesPage from './pages/ProjectIssuesPage'
import ProjectsPage from './pages/ProjectsPage'
import RegisterPage from './pages/RegisterPage'
import { navItems } from './utils/navigation'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailsPage />} />
          <Route path="projects/:id/board" element={<ProjectBoardPage />} />
          <Route path="projects/:id/issues" element={<ProjectIssuesPage />} />
          <Route path="projects/:id/issues/:issueId" element={<IssueDetailsPage />} />
          <Route path="issues" element={<MyIssuesPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          {navItems
            .filter(
              (item) => !['/', '/projects', '/issues', '/notifications'].includes(item.path),
            )
            .map((item) => (
              <Route
                key={item.path}
                path={item.path.replace(/^\//, '')}
                element={
                  <PlaceholderPage
                    title={item.label}
                    description={item.description}
                  />
                }
              />
            ))}
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
