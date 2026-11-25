'use client'
import { useMemo, useState } from 'react'
import type { Skill } from '@/shared/api/profiles'

type Props = {
  skills: Skill[] // the fixed list from listSkills(), ordered by role then name
  selectedIds: number[]
  onChange: (ids: number[]) => void
  max: number
}

/** Groups skills by role name, keeping the incoming order. */
function groupByRole(skills: Skill[]): [string, Skill[]][] {
  const groups = new Map<string, Skill[]>()
  for (const s of skills) groups.set(s.roleName, [...(groups.get(s.roleName) ?? []), s])
  return [...groups.entries()]
}

/** Search-as-you-type skill chooser: matches appear as you type; picked skills show as chips grouped by role. */
export function SkillPicker({ skills, selectedIds, onChange, max }: Props) {
  const [query, setQuery] = useState('')
  const selected = useMemo(() => skills.filter((s) => selectedIds.includes(s.id)), [skills, selectedIds])
  const full = selectedIds.length >= max

  const q = query.trim().toLowerCase()
  // A query matches a skill's name or its role ("backend" lists every Backend skill).
  const matches = q
    ? skills.filter(
        (s) => !selectedIds.includes(s.id) && (s.name.toLowerCase().includes(q) || s.roleName.toLowerCase().includes(q)),
      )
    : []

  function add(id: number) {
    if (full || selectedIds.includes(id)) return
    onChange([...selectedIds, id])
    setQuery('')
  }

  function remove(id: number) {
    onChange(selectedIds.filter((x) => x !== id))
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    // Enter picks the best match instead of submitting the whole form.
    if (e.key === 'Enter') {
      e.preventDefault()
      const exact = matches.find((s) => s.name.toLowerCase() === q)
      const pick = exact ?? matches[0]
      if (pick) add(pick.id)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={full ? `Maximum of ${max} skills reached` : 'Search skills (e.g. React, Postgres, Figma)'}
        disabled={full}
        aria-label="Search skills"
        data-testid="skill-search"
        className="input"
      />

      {q && (
        <div role="listbox" aria-label="Matching skills" className="flex flex-col gap-2">
          {matches.length === 0 && <p className="text-sm text-zinc-500">No skill matches “{query}”.</p>}
          {groupByRole(matches).map(([role, list]) => (
            <div key={role} className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-xs font-semibold uppercase text-zinc-500">{role}</span>
              {list.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => add(s.id)}
                  data-testid="skill-option"
                  className="chip hover:bg-zinc-200 dark:hover:bg-zinc-700"
                >
                  + {s.name}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2" aria-label="Your skills">
        {selected.length === 0 && <p className="text-sm text-zinc-500">No skills picked yet.</p>}
        {groupByRole(selected).map(([role, list]) => (
          <div key={role} className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs font-semibold uppercase text-zinc-500">{role}</span>
            {list.map((s) => (
              <span key={s.id} data-testid="skill-chip" className="chip chip-selected">
                {s.name}
                <button
                  type="button"
                  onClick={() => remove(s.id)}
                  aria-label={`Remove ${s.name}`}
                  className="ml-1 opacity-70 hover:opacity-100"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ))}
        <p className="text-xs text-zinc-500">
          {selectedIds.length}/{max} skills
        </p>
      </div>
    </div>
  )
}
