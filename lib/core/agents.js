/**
 * Per-agent installation with two owners.
 *
 * Something registered on `agent.ctx` lives until that agent is disposed, but
 * a plugin reload does not dispose agents. Each installation is therefore one
 * `agent.ctx.effect()` whose disposer this module also keeps, so whichever
 * ends first — the agent or this plugin — removes it, and a reload never
 * leaves a stale registration behind.
 *
 * @module dsh-context-panel/core/agents
 */

/**
 * Run `install(agent)` for every live agent and every agent created later.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string} label - effect label.
 * @param {(agent: any) => (void | (() => void))} install - per-agent setup returning its cleanup.
 */
export function perAgent(ctx, label, install) {
  const installed = new Map()

  const add = agent => {
    if (agent === undefined || agent === null || installed.has(agent)) return
    const agentCtx = agent.ctx
    if (agentCtx === undefined || typeof agentCtx.effect !== 'function') return
    let release
    try {
      release = agentCtx.effect(() => {
        const cleanup = install(agent)
        return () => {
          installed.delete(agent)
          if (typeof cleanup === 'function') cleanup()
        }
      }, label)
    } catch (error) {
      ctx.logger.warn(`${label}: could not install for ${String(agent.id)}: ${error?.message ?? error}`)
      return
    }
    installed.set(agent, () => {
      installed.delete(agent)
      try { release() } catch (error) { ctx.logger.warn(`${label}: cleanup failed: ${error?.message ?? error}`) }
    })
  }

  const remove = agent => installed.get(agent)?.()

  ctx.on('agent/created', payload => { add(payload?.agent) })
  ctx.on('agent/disposed', payload => { remove(payload?.agent) })
  const agents = ctx.get('agents')
  if (agents !== undefined && typeof agents.list === 'function') {
    for (const agent of agents.list()) add(agent)
  }
  const dispose = () => {
    for (const release of [...installed.values()]) release()
    installed.clear()
  }
  ctx.effect(() => dispose, `${label}: release all`)
}

/** Find a live agent by session id. */
export function liveAgent(ctx, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return undefined
  const agents = ctx.get('agents')
  if (agents === undefined || typeof agents.list !== 'function') return undefined
  return agents.list().find(agent => agent.id === sessionId)
}

/** Whether an agent belongs to a subagent session. */
function isSubagent(agent) {
  const header = agent?.session?.header
  return header?.origin === 'subagent' || Number(header?.delegationDepth ?? 0) > 0
}

/**
 * Resolve a session id to its agent, opening the session when needed.
 * @returns the agent, or undefined.
 */
export async function resolveAgent(ctx, sessionId) {
  // Route bodies are untrusted: only a session id may reach the controller's resume.
  if (typeof sessionId !== 'string' || sessionId === '') return undefined
  const live = liveAgent(ctx, sessionId)
  if (live !== undefined) return live
  const controller = ctx.get('sessionController')
  if (controller === undefined || typeof controller.resolveAgent !== 'function') return undefined
  try {
    return (await controller.resolveAgent(sessionId))?.agent
  } catch {
    return undefined
  }
}

/** Pick an agent for a profile-level view: the given session, else any live top-level session. */
export async function viewingAgent(ctx, sessionId) {
  const agent = await resolveAgent(ctx, sessionId)
  if (agent !== undefined) return agent
  const agents = ctx.get('agents')?.list?.() ?? []
  return agents.find(agent => !isSubagent(agent)) ?? agents[0]
}

/** The non-local execution host a Session selected, if any. */
function selectedHost(service, agent) {
  if (agent?.session === undefined || typeof service?.host !== 'function') return undefined
  try { return service.host(agent.session) } catch { return undefined }
}

/** Validate the local working directory; falls back to the recorded cwd. */
async function localCwdOf(service, agent, signal) {
  if (typeof service?.ensure === 'function') {
    try { return await service.ensure(agent, signal) } catch { /* fall back */ }
  }
  return agent?.session?.header?.cwd
}

/**
 * Whether the model may only use the selected host, so host-installed skills
 * come from that host and the local machine's are out of the catalog.
 * DSH 0.3.0-rc.3+ and 0.4 expose this as `execHostPolicy.canSwitchHosts(session)`;
 * without that service no host is treated as the only machine.
 */
function hostIsOnlyMachine(ctx, session) {
  const policy = ctx.get?.('execHostPolicy')
  if (typeof policy?.canSwitchHosts !== 'function') return false
  try { return policy.canSwitchHosts(session) === false } catch { return false }
}

/**
 * Skill lookup options for an agent: the directory and execution host its
 * tool calls target, plus `hostIsOnlyMachine` when that host is the only
 * machine.
 * @returns {{ cwd: string | undefined, host?: string, hostIsOnlyMachine?: true }}
 */
export async function skillLookupOf(ctx, agent, signal) {
  const service = ctx.get?.('workingDirectory')
  const host = selectedHost(service, agent)
  if (host !== undefined) {
    return {
      cwd: host.cwd,
      host: host.id,
      ...(hostIsOnlyMachine(ctx, agent.session) ? { hostIsOnlyMachine: true } : {}),
    }
  }
  return { cwd: await localCwdOf(service, agent, signal) }
}
