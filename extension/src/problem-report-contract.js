'use strict';

// Shared by the editor and report service. Public reports carry structured
// technical context only. Free-form descriptions and local diagnostics are rejected.
const REPORT_SCHEMA_VERSION = 2;
const MAX_REPORT_BYTES = 8192;
const OPERATIONS = Object.freeze([
  'run-native', 'run-browser', 'publish', 'sync', 'commit', 'branch-create', 'merge',
  'project-create', 'project-clone', 'project-open', 'project-lock', 'sign-in', 'manual'
]);
const STAGES = Object.freeze([
  'unknown', 'checking', 'preparing', 'native-compile', 'web-compile',
  'startup', 'frame-update', 'frame-draw', 'ui-callback', 'shutdown',
  'building', 'uploading', 'deploying', 'verifying', 'opening', 'sign-in',
  'project-read', 'git', 'merging', 'manual'
]);
const REPORT_CODES = Object.freeze({
  ZERO_BUILDER_UPDATE_REQUIRED: 'The project browser tools differ from the installed Zero tools.',
  ZERO_BUILDER_UNAVAILABLE: 'The project browser tools are unavailable.',
  ZERO_BUILDER_OPERATION_FAILED: 'The browser builder could not complete the operation.',
  ZERO_MERGE_HISTORY_UNREADABLE: 'Git could not read history required for a merge.',
  ZERO_NATIVE_PROCESS_FAILED: 'The native app task ended with an error before Zero could identify the cause.',
  ZERO_PROJECT_LOCK_RECOVERY_REQUIRED: 'Zero found a project operation lock that needed recovery.',
  ZERO_CONNECTION_LOCK_REPAIR_REQUIRED: 'The Zero GitHub connection lock required repair.',
  ZERO_INTERNAL_TYPE_ERROR: 'An unexpected type error occurred in Zero.',
  ZERO_INTERNAL_REFERENCE_ERROR: 'An unexpected reference error occurred in Zero.',
  ZERO_INTERNAL_RANGE_ERROR: 'An unexpected range error occurred in Zero.',
  ZERO_OPERATION_FAILED: 'An unexpected Zero operation failed.',
  WEB_PUBLISH_DEPLOYMENT_FAILED: 'GitHub Pages deployment failed.',
  WEB_PUBLISH_VERIFICATION_FAILED: 'The published app could not be verified.',
  WEB_PUBLISH_OPEN_FAILED: 'The published app could not be opened.',
  STARTUP_FAILED: 'The app failed during startup.',
  ASSET_MISSING: 'The app could not load an asset.',
  FRAME_EXCEPTION: 'The app failed during a game frame.',
  UI_CALLBACK_FAILED: 'An app UI callback failed.',
  PROMISE_REJECTED: 'An app browser operation failed.',
  SHUTDOWN_FAILED: 'The app failed during shutdown.',
  MANUAL_REPORT: 'The user reported a problem.'
});
const LOCK_REPORT_CONTEXTS = Object.freeze({
  ZERO_PROJECT_LOCK_RECOVERY_REQUIRED: Object.freeze({operation:'project-lock', stage:'git'}),
  ZERO_CONNECTION_LOCK_REPAIR_REQUIRED: Object.freeze({operation:'sign-in', stage:'sign-in'})
});
// Expected tooling guidance and broad failures originating in student code
// remain available through manual reports without automatically opening issues.
const MANUAL_ONLY_CODES = new Set([
  'ZERO_BUILDER_UPDATE_REQUIRED', 'ZERO_BUILDER_OPERATION_FAILED', 'STARTUP_FAILED', 'ASSET_MISSING',
  'FRAME_EXCEPTION', 'UI_CALLBACK_FAILED', 'PROMISE_REJECTED', 'SHUTDOWN_FAILED',
  'ZERO_MERGE_HISTORY_UNREADABLE', 'ZERO_NATIVE_PROCESS_FAILED', 'MANUAL_REPORT'
]);
// Keep only the allowlisted code alongside sanitized errors. The original
// error and its message are neither retained nor passed to the reporter.
const sanitizedGitProblems = new WeakMap();

function classify(error) {
  if (!error || typeof error !== 'object' || error.name === 'AbortError' || error.name === 'CancellationError') return;
  const code = error.code;
  const networkCodes = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'ENETUNREACH'];
  if (Object.hasOwn(LOCK_REPORT_CONTEXTS, code) || MANUAL_ONLY_CODES.has(code) || ['ABORT_ERR', 'ERR_NETWORK', ...networkCodes].includes(code) ||
      networkCodes.includes(error.cause?.code)) return;
  if (typeof code === 'string' && Object.hasOwn(REPORT_CODES, code) &&
      !MANUAL_ONLY_CODES.has(code) && code !== 'ZERO_OPERATION_FAILED') return code;
  // Classify native extension host errors without inspecting their messages.
  if (error instanceof TypeError) return 'ZERO_INTERNAL_TYPE_ERROR';
  if (error instanceof ReferenceError) return 'ZERO_INTERNAL_REFERENCE_ERROR';
  if (error instanceof RangeError) return 'ZERO_INTERNAL_RANGE_ERROR';
}

function preserveSanitizedGitProblem(error, sanitized) {
  const code = sanitizedGitProblems.get(error) ?? classify(error);
  if (code?.startsWith('ZERO_INTERNAL_')) sanitizedGitProblems.set(sanitized, code);
  return sanitized;
}

function sanitizedGitProblemCode(error) {
  return sanitizedGitProblems.get(error);
}
const ENVIRONMENT_KEYS = Object.freeze([
  'zeroVersion', 'editorVersion', 'os', 'osVersion', 'architecture',
  'distribution', 'javaVersion', 'frameworkVersion', 'browserBuilderVersion'
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const VERSION = /^(?:unknown|\d{1,5}(?:\.\d{1,5}){0,3}(?:-(?:dev|beta|preview)(?:\.\d{1,5})?)?)$/;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exactKeys = (value, required, optional = []) => object(value) &&
  required.every(key => Object.hasOwn(value, key)) &&
  Object.keys(value).every(key => required.includes(key) || optional.includes(key));

function validateEnvironment(value) {
  if (!exactKeys(value, ENVIRONMENT_KEYS)) return false;
  for (const key of ['zeroVersion', 'editorVersion', 'osVersion', 'javaVersion', 'frameworkVersion', 'browserBuilderVersion']) {
    if (typeof value[key] !== 'string' || !VERSION.test(value[key])) return false;
  }
  return ['macos', 'windows', 'linux', 'unknown'].includes(value.os) &&
    ['arm64', 'x64', 'ia32', 'unknown'].includes(value.architecture) &&
    ['macos-app', 'windows-store', 'windows-portable', 'macos-portable', 'development', 'unknown'].includes(value.distribution);
}

function validateProblemReport(value) {
  const required = ['schemaVersion', 'reportId', 'occurredAt', 'source', 'operation', 'stage', 'code', 'outcome', 'environment', 'breadcrumbs'];
  if (!exactKeys(value, required)) return null;
  if (value.schemaVersion !== REPORT_SCHEMA_VERSION || typeof value.reportId !== 'string' || !UUID.test(value.reportId)) return null;
  if (typeof value.occurredAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.occurredAt)) return null;
  if (!Number.isFinite(Date.parse(value.occurredAt)) || new Date(value.occurredAt).toISOString() !== value.occurredAt) return null;
  if (!['automatic', 'manual'].includes(value.source) || !OPERATIONS.includes(value.operation) || !STAGES.includes(value.stage)) return null;
  if (!Object.hasOwn(REPORT_CODES, value.code) || !['failed', 'recovered'].includes(value.outcome)) return null;
  if (value.source === 'automatic' && MANUAL_ONLY_CODES.has(value.code)) return null;
  if (!validateEnvironment(value.environment) || !Array.isArray(value.breadcrumbs) || value.breadcrumbs.length > 8) return null;
  if (value.operation === 'project-lock' && value.code !== 'ZERO_PROJECT_LOCK_RECOVERY_REQUIRED') return null;
  if (Object.hasOwn(LOCK_REPORT_CONTEXTS, value.code)) {
    const {operation, stage} = LOCK_REPORT_CONTEXTS[value.code];
    if (value.source !== 'automatic' || value.outcome !== 'failed' || value.operation !== operation || value.stage !== stage ||
        value.breadcrumbs.length !== 0 || ['javaVersion', 'frameworkVersion', 'browserBuilderVersion'].some(key => value.environment[key] !== 'unknown')) return null;
  }
  for (const item of value.breadcrumbs) {
    if (!exactKeys(item, ['operation', 'stage', 'outcome']) || !OPERATIONS.includes(item.operation) || !STAGES.includes(item.stage) ||
      !['started', 'succeeded', 'failed', 'cancelled'].includes(item.outcome)) return null;
  }
  try {
    const serialized = JSON.stringify(value);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_REPORT_BYTES) return null;
    return JSON.parse(serialized);
  } catch { return null; }
}

module.exports = {
  REPORT_SCHEMA_VERSION, MAX_REPORT_BYTES, OPERATIONS, STAGES, REPORT_CODES,
  MANUAL_ONLY_CODES, LOCK_REPORT_CONTEXTS, ENVIRONMENT_KEYS, validateProblemReport, classify,
  preserveSanitizedGitProblem, sanitizedGitProblemCode
};
