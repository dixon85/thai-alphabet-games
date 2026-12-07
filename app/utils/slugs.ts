/** URL slugs for content ids: 'ko_kai' ↔ 'ko-kai'. */
export function slugOf(id: string): string {
  return id.replaceAll('_', '-')
}

export function idOfSlug(slug: string): string {
  return slug.replaceAll('-', '_')
}
