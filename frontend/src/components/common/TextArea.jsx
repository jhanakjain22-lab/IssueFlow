import { useId } from 'react'
import { fieldClasses } from './fieldStyles'

export default function TextArea({
  label,
  id,
  value,
  onChange,
  placeholder,
  rows = 4,
  error,
  required = false,
  inputRef,
}) {
  const reactId = useId()
  const inputId = id || `textarea-${reactId}`

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        id={inputId}
        ref={inputRef}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={fieldClasses(error, 'resize-y')}
      />
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
