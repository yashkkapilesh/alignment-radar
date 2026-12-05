// File helpers for the CLI: size-capped reads and the synonyms file.
import { readFileSync, statSync } from 'node:fs';

/** Refuse files larger than this (bytes). */
export const MAX_FILE_BYTES = 2 * 1024 * 1024;

/**
 * Read a UTF-8 text file with a size cap.
 * @param {string} path
 */
export function readText(path) {
  const st = statSync(path);
  if (!st.isFile()) throw new Error(`${path} is not a file`);
  if (st.size > MAX_FILE_BYTES) throw new Error(`${path} is ${st.size} bytes; the limit is ${MAX_FILE_BYTES}`);
  return readFileSync(path, 'utf8');
}

/**
 * Read stdin fully with a size cap.
 * @returns {Promise<string>}
 */
export async function readStdin() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > MAX_FILE_BYTES) throw new Error(`stdin exceeds ${MAX_FILE_BYTES} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Load a synonyms file: {"concept": ["phrase", ...]}. Non-string entries are dropped.
 * @param {string} path
 * @returns {Record<string, string[]>}
 */
export function loadSynonyms(path) {
  let raw;
  try {
    raw = JSON.parse(readText(path));
  } catch (e) {
    throw new Error(`Could not read synonyms ${path}: ${/** @type {Error} */ (e).message}`);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`Synonyms ${path} must be a JSON object of concept -> list of phrases`);
  /** @type {Record<string, string[]>} */
  const out = {};
  for (const [k, v] of Object.entries(raw).slice(0, 500)) if (Array.isArray(v)) out[k.slice(0, 40)] = v.filter((x) => typeof x === 'string').map((x) => x.slice(0, 80)).slice(0, 100);
  return out;
}
