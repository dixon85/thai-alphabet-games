import type { RouteLocationNormalizedLoaded } from 'vue-router'

export interface BreadcrumbItem {
  /** i18n key for the label. */
  labelKey?: string
  /** Label worked out from the route, for pages named by their data (a letter, a vowel, a unit). */
  label?: (route: RouteLocationNormalizedLoaded, t: (key: string, params?: Record<string, unknown>) => string) => string
  /** Route path; omit for the current page. */
  to?: string | ((route: RouteLocationNormalizedLoaded) => string)
}

declare module '#app' {
  interface PageMeta {
    /** Breadcrumb trail below Home. Omit on the home page. */
    breadcrumbs?: BreadcrumbItem[]
    /** Hide the visible trail below 1000px, where the page has its own back link (explorer detail pages). */
    breadcrumbsWideOnly?: boolean
  }
}

export {}
