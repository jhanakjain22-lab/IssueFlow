export const FIELD_BASE =
  'w-full rounded-lg border bg-white text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-[3px] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500'

export function fieldClasses(error, extra = '') {
  return `${FIELD_BASE} px-3.5 py-2.5 ${
    error
      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
      : 'border-slate-300 hover:border-slate-400 focus:border-blue-500 focus:ring-blue-100'
  } ${extra}`
}
