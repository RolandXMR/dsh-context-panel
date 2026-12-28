/**
 * The per-agent skill mask.
 *
 * One provider named `context-panel` is registered into each agent's own
 * registry layer. The nearest layer wins a same-name skill outright, so for
 * every hidden skill the provider lists a copy with `modelInvocable: false`:
 * the session catalog and the `skill` tool skip it, while `/name` (user
 * invocation) still loads it through `get()`, which delegates to the preset
 * layer. Skills that are not hidden are not listed at all.
 *
 * Any failure lists nothing, which hides nothing (fail open).
 *
 * @module dsh-context-panel/skills/mask
 */

import { parentScopeOf } from '../core/scope.js'

const PROVIDER_NAME = 'context-panel'

/** Invocation flags of a masked copy: out of the model catalog, still runnable by the user. */
function maskedInvocation(skill) {
  return { modelInvocable: false, userInvocable: skill.invocation?.userInvocable !== false }
}

/** Copy a summary into a masked candidate owned by this provider. */
function maskedCandidate(skill) {
  return {
    name: skill.name,
    description: skill.description,
    ...(skill.whenToUse === undefined ? {} : { whenToUse: skill.whenToUse }),
    ...(skill.path === undefined ? {} : { path: skill.path }),
    ...(skill.resourceBase === undefined ? {} : { resourceBase: skill.resourceBase }),
    invocation: maskedInvocation(skill),
    source: skill.source,
    provider: PROVIDER_NAME,
    rank: 0,
    locator: skill.name,
  }
}

/** Carry the caller's lookup target (host included) into our unmasked read, at the preset layer. */
function readOptions(options, agent) {
  return { ...options, scope: parentScopeOf(agent) }
}

/**
 * Install the mask on one agent.
 * @param {any} ctx - plugin context (owns the registry reads).
 * @param {import('./runtime.js').SkillsRuntime} runtime
 * @param {any} agent
 * @returns {() => void} cleanup
 */
export function installMask(ctx, runtime, agent) {
  const skills = typeof agent.ctx.get === 'function' ? agent.ctx.get('skills') : agent.ctx.skills
  if (skills === undefined || typeof skills.registerProvider !== 'function') return undefined
  let control
  let dispose
  try {
    dispose = skills.registerProvider(given => {
      control = given
      return {
        name: PROVIDER_NAME,
        async list(options) {
          try {
            const hidden = runtime.hiddenFor(agent)
            if (hidden === null) return []
            const base = await ctx.skills.snapshot(readOptions(options, agent))
            const candidates = []
            for (const skill of base.skills) {
              if (skill.invocation?.modelInvocable === false) continue
              if (hidden(skill.name)) candidates.push(maskedCandidate(skill))
            }
            return base.complete ? candidates : { candidates, complete: false }
          } catch (error) {
            if (options?.signal?.aborted === true) throw error
            ctx.logger.warn(`context-panel: mask for ${String(agent.id)} skipped: ${error?.message ?? error}`)
            return []
          }
        },
        async get(candidate, options) {
          const definition = await ctx.skills.get(String(candidate.locator), readOptions(options, agent))
          if (definition === undefined) return undefined
          return { ...definition, invocation: maskedInvocation(definition) }
        },
      }
    })
  } catch (error) {
    // A provider left by an earlier load of this plugin (it should have been
    // released) blocks a second registration in the same layer; skip rather
    // than fail the plugin load.
    ctx.logger.warn(`context-panel: mask not installed for ${String(agent.id)}: ${error?.message ?? error}`)
    return undefined
  }
  const mask = { invalidate: () => control?.invalidate() }
  runtime.masks.set(agent, mask)
  return () => {
    if (runtime.masks.get(agent) === mask) runtime.masks.delete(agent)
    try { dispose?.() } catch { /* already gone with the agent */ }
  }
}
