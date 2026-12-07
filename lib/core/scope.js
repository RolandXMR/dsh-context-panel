/**
 * Access to the agent's parent scope (its agent preset's layer).
 *
 * The mask provider sits in the agent's own layer and must read the catalog
 * *without* itself; the registry view one level up — the preset — is exactly
 * that. `scopeParentOf` lives in `@deepseek-ai/dsh-scope`, whose module state
 * is shared only when the bundle resolves the installation's copy, so the
 * import is checked at runtime and the mask fails open when it is missing.
 *
 * @module dsh-context-panel/core/scope
 */

let scopeParentOf

/** Load `@deepseek-ai/dsh-scope` once; returns whether it is available. */
export async function loadScope(logger) {
  if (scopeParentOf !== undefined) return scopeParentOf !== null
  try {
    const module = await import('@deepseek-ai/dsh-scope')
    scopeParentOf = typeof module.scopeParentOf === 'function' ? module.scopeParentOf : null
  } catch (error) {
    scopeParentOf = null
    logger?.warn?.(`context-panel: @deepseek-ai/dsh-scope is unavailable (${error?.message ?? error}); skills are not masked`)
  }
  return scopeParentOf !== null
}

/** The registry scope one level above an agent, or undefined. */
export function parentScopeOf(agent) {
  // Test hook: smoke tests stand in for the preset scope.
  if (globalThis.__contextPanelTestScope !== undefined) return globalThis.__contextPanelTestScope
  if (typeof scopeParentOf !== 'function' || agent === undefined) return undefined
  try { return scopeParentOf(agent) } catch { return undefined }
}
