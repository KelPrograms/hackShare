'use client'
import type { Role } from '@/shared/api/profiles'

type Props = {
  roles: Role[]
  value: number
  onChange: (roleId: number) => void
  label: string
  testId?: string
}

/** A <select> over roles (Frontend, Backend, …). Values are role ids. */
export function RoleSelect({ roles, value, onChange, label, testId }: Props) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      data-testid={testId}
      className="input"
    >
      {roles.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  )
}
