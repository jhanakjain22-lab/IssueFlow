import { useId } from 'react'
import { fieldClasses } from './fieldStyles'

export default function TextInput({
  label,
  id,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  required = true,
  inputRef,
}) {
  const reactId = useId()
  const inputId = id || `input-${reactId}`

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={inputId}
        ref={inputRef}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={fieldClasses(error)}
      />
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
