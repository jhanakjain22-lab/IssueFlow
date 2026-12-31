import { NavLink } from 'react-router-dom'
import { ArrowRight, Layers3, ShieldCheck, Sparkles, UsersRound } from 'lucide-react'

export default function AuthLayout({ children, title, subtitle, footer }) {
  return (
    <div className="flex min-h-screen bg-[#f6f8fb]">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden border-r border-slate-200 bg-white p-10 lg:flex xl:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-50" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-slate-100" aria-hidden="true" />

        <NavLink to="/" className="relative inline-flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20">
            <Layers3 size={20} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-900">IssueFlow</span>
        </NavLink>

        <div className="relative max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <Sparkles size={13} aria-hidden="true" /> Built for focused teams
          </span>
          <h1 className="mt-5 text-[2.4rem] font-semibold leading-[1.15] tracking-tight text-slate-900 xl:text-[2.75rem]">
            Keep every project moving, from idea to resolution.
          </h1>
          <p className="mt-5 text-base leading-7 text-slate-600">
            One clean workspace to plan projects, track issues, and stay in sync with
            your team — without the noise.
          </p>

          <ul className="mt-9 space-y-4">
            {[
              { icon: Layers3, text: 'Clear projects, issues, and status tracking' },
              { icon: UsersRound, text: 'Role-aware collaboration for every member' },
              { icon: ShieldCheck, text: 'JWT-secured access to your workspace' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-700">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Icon size={16} aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>

          <NavLink
            to="/register"
            className="mt-9 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-700"
          >
            Get started with your team <ArrowRight size={15} aria-hidden="true" />
          </NavLink>
        </div>

        <p className="relative text-xs text-slate-400">© {new Date().getFullYear()} IssueFlow. All rights reserved.</p>
      </div>

      <div className="flex w-full items-center justify-center px-4 py-10 sm:px-6 lg:w-1/2">
        <div className="w-full max-w-[26rem]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Layers3 size={19} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">IssueFlow</span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/[0.04] sm:p-8">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
            {subtitle && <p className="mt-1.5 text-sm leading-6 text-slate-500">{subtitle}</p>}
            <div className="mt-7">{children}</div>
          </div>

          {footer && <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
