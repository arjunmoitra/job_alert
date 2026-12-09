import "server-only";
import { get, put } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";
import type { State } from "./types";

const KEY = "state.json";
const LOCAL = path.join(process.cwd(), ".data", KEY);

const empty = (): State => ({ version: 1, jobs: {}, runs: {} });

/** On Vercel the store is a private Blob; locally (no Blob credentials) it's a JSON file in .data/. */
function useBlob() {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

export async function loadState(): Promise<State> {
  if (!useBlob()) {
    try {
      return JSON.parse(await fs.readFile(LOCAL, "utf8")) as State;
    } catch {
      return empty();
    }
  }
  const res = await get(KEY, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return empty();
  return JSON.parse(await new Response(res.stream).text()) as State;
}

export async function saveState(state: State): Promise<void> {
  const body = JSON.stringify(state);
  if (!useBlob()) {
    await fs.mkdir(path.dirname(LOCAL), { recursive: true });
    await fs.writeFile(LOCAL, body);
    return;
  }
  await put(KEY, body, {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/** Read-modify-write against the freshest copy, so a status click never undoes a run (or vice versa). */
export async function updateState(mutate: (s: State) => void): Promise<State> {
  const state = await loadState();
  mutate(state);
  await saveState(state);
  return state;
}
