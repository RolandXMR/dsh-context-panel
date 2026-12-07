/**
 * Token estimates for catalog entries. The catalog line format and the
 * 500-character description cut mirror `@deepseek-ai/dsh-tool-skill`, so the
 * estimate tracks what the model actually receives.
 *
 * The estimate is deliberately simple: CJK characters count as one token each,
 * other text as one token per four characters. It is meant for comparing
 * skillsets, not for billing.
 *
 * @module dsh-context-panel/core/tokens
 */

const CATALOG_DESCRIPTION_MAX = 500
const CJK = /[\u3000-\u303f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/gu

/** Normalize and cut a description exactly as the session catalog does. */
export function catalogDescription(value) {
  const normalized = String(value ?? '').replaceAll(/\s+/gu, ' ').trim()
  return normalized.length <= CATALOG_DESCRIPTION_MAX ? normalized : `${normalized.slice(0, CATALOG_DESCRIPTION_MAX - 3)}...`
}

/** Number of CJK characters in a text: the dense part of every estimate here. */
export function cjkCount(text) {
  return String(text ?? '').match(CJK)?.length ?? 0
}

/** Estimated tokens of a text. */
export function estimateTokens(text) {
  const value = String(text ?? '')
  if (value.length === 0) return 0
  const cjk = cjkCount(value)
  return Math.ceil(cjk + (value.length - cjk) / 4)
}

/** Estimated tokens of one skill's line in the session catalog. */
export function catalogEntryTokens(skill) {
  return estimateTokens(`- \`${skill.name}\`: ${catalogDescription(skill.description)}`)
}
