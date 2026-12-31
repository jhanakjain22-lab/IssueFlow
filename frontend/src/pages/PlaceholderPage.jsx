import { Construction, SlidersHorizontal } from 'lucide-react'
import Card from '../components/common/Card'

export default function PlaceholderPage({ title, description }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Workspace</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">
          {description || 'This area is ready for the next implementation stage.'}
        </p>
      </div>

      <Card className="p-8">
        <div className="flex max-w-2xl flex-col items-start gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-100">
            <Construction size={22} aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-slate-900">Coming soon</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              This section is planned for a future update. Core project, issue, board, comment, and notification workflows are fully available from the sidebar.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              <SlidersHorizontal size={14} aria-hidden="true" />
              No backend changes or placeholder data were added for this page.
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
