/**
 * Connector account state and account controls for the Context Panel.
 *
 * Connector plugins publish credential-free, localized account views through
 * DSH's shared `connectorAccounts` registry. A new registry subscription starts
 * a harmless account check, so the panel waits for the first settled snapshot
 * instead of freezing the initial `checking` frame. On/off delegates to the
 * account's own connect/sign-out operation and preserves the connector's localized
 * confirmation copy; operation names and authorization URLs stay on the Host.
 *
 * @module dsh-context-panel/connectors
 */

const PHASES = new Set(['checking', 'connecting', 'connected', 'disconnected', 'unavailable'])
const SETTLE_MS = 8_000

/** Keep only the string translations the account registry intentionally publishes. */
function textOf(value) {
  if (typeof value === 'string') return value
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const entries = Object.entries(value).filter(([, text]) => typeof text === 'string')
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

/** The operation id of a start command, or undefined for any other command. */
function startOperation(command) {
  return command?.kind === 'start' && typeof command.operation === 'string' ? command.operation : undefined
}

/**
 * The connected account's own disconnect action. An MCP connector lists
 * reauthorize (also a start command) before sign-out, so the first start
 * button is not necessarily the one that turns the account off.
 */
function disconnectButton(display) {
  if (display?.phase !== 'connected') return undefined
  const buttons = (Array.isArray(display.buttons) ? display.buttons : []).filter(button => startOperation(button?.command) !== undefined)
  return buttons.find(button => button.command.operation === 'sign-out' || button.command.operation === 'disconnect')
    ?? buttons.find(button => button.confirm !== undefined)
}

function confirmationOf(button) {
  const confirm = button?.confirm
  if (confirm === undefined) return undefined
  const title = textOf(confirm.title)
  const body = textOf(confirm.body)
  const label = textOf(confirm.label)
  if (title === undefined && body === undefined && label === undefined) return undefined
  return {
    ...(title === undefined ? {} : { title }),
    ...(body === undefined ? {} : { body }),
    ...(label === undefined ? {} : { label }),
  }
}

/** Browser-safe read-only subset; account actions and authorization URLs stay on the Host. */
function accountControl(account) {
  const display = account?.display ?? {}
  const enabled = display.phase === 'connected'
  const disconnect = disconnectButton(display)
  const confirmation = confirmationOf(disconnect)
  return {
    enabled,
    toggle: enabled ? disconnect !== undefined : startOperation(display.connect) !== undefined,
    ...(confirmation === undefined ? {} : { confirmation }),
  }
}

function operationFor(account, enabled) {
  const display = account?.display ?? {}
  if (enabled) return display.phase === 'connected' ? undefined : startOperation(display.connect)
  return startOperation(disconnectButton(display)?.command)
}

function plainAccount(account) {
  const display = account?.display ?? {}
  const copy = account?.copy ?? {}
  const notes = Array.isArray(display.notes)
    ? display.notes.map(note => textOf(note?.text)).filter(text => text !== undefined).map(text => ({ text }))
    : []
  return {
    key: String(account?.key ?? ''),
    ...(typeof account?.packageName === 'string' ? { packageName: account.packageName } : {}),
    copy: {
      ...(textOf(copy.title) === undefined ? {} : { title: textOf(copy.title) }),
      ...(textOf(copy.hint) === undefined ? {} : { hint: textOf(copy.hint) }),
    },
    display: {
      phase: PHASES.has(display.phase) ? display.phase : 'unavailable',
      ...(textOf(display.status) === undefined ? {} : { status: textOf(display.status) }),
      ...(textOf(display.badge) === undefined ? {} : { badge: textOf(display.badge) }),
      ...(textOf(display.detail) === undefined ? {} : { detail: textOf(display.detail) }),
      notes,
      ...(textOf(display.failure?.text) === undefined ? {} : { failure: { text: textOf(display.failure.text) } }),
    },
    control: accountControl(account),
  }
}

async function registrySnapshot(accounts) {
  const lifetime = new AbortController()
  const timer = setTimeout(() => lifetime.abort(), SETTLE_MS)
  const stream = accounts.watch(lifetime.signal)[Symbol.asyncIterator]()
  let latest = { accounts: [] }
  try {
    while (true) {
      let next
      try { next = await stream.next() } catch (error) {
        if (lifetime.signal.aborted) break
        throw error
      }
      if (next.done) break
      if (Array.isArray(next.value?.accounts)) latest = next.value
      if (latest.accounts.every(account => account?.display?.phase !== 'checking')) break
    }
    return latest
  } finally {
    clearTimeout(timer)
    lifetime.abort()
    await stream.return?.()
  }
}

/**
 * @param {any} ctx - plugin context with an optional `connectorAccounts` service.
 * @returns {{ routes: Record<string, Function> }}
 */
export function installConnectors(ctx) {
  return {
    routes: {
      'connectors/state': async () => {
        const accounts = ctx.get?.('connectorAccounts')
        if (accounts === undefined || typeof accounts.watch !== 'function') {
          return { available: false, accounts: [] }
        }
        const snapshot = await registrySnapshot(accounts)
        return { available: true, accounts: snapshot.accounts.map(plainAccount) }
      },
      'connectors/set': async body => {
        const accounts = ctx.get?.('connectorAccounts')
        if (accounts === undefined || typeof accounts.watch !== 'function' || typeof accounts.start !== 'function') {
          throw new Error('Connector account controls are not available in this profile.')
        }
        const key = String(body?.key ?? '')
        if (key === '') throw new Error('Connector key is required.')
        const snapshot = await registrySnapshot(accounts)
        const account = snapshot.accounts.find(item => item?.key === key)
        if (account === undefined) throw new Error('Connector account was not found; recheck and try again.')
        const enabled = body?.enabled === true
        const confirmation = accountControl(account).confirmation
        if (!enabled && confirmation !== undefined && body?.confirmed !== true) {
          throw new Error('Disconnecting this connector requires confirmation.')
        }
        const operation = operationFor(account, enabled)
        if (typeof operation !== 'string') {
          throw new Error(enabled ? 'This connector cannot be connected from here.' : 'This connector cannot be disconnected from here.')
        }
        await accounts.start(key, operation)
        return { ok: true, pending: true }
      },
    },
  }
}
