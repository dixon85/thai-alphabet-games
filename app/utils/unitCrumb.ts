import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { unitById } from '#content/curriculum'

/** Breadcrumb label for the unit in the route ("Set 1", "Concept 2", "Keyboard basics"). */
export function unitCrumb(route: RouteLocationNormalizedLoaded, t: (key: string, params?: Record<string, unknown>) => string): string {
  const unit = unitById.get(String(route.params.set))
  if (!unit) return ''
  const n = unit.id.split('-')[1] ?? ''
  return t(`lessons.unit.${unit.kind}`, { n: unit.kind === 'vowelSet' ? n.toUpperCase() : n })
}
