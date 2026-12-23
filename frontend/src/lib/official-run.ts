import type { RunPayload } from "./types";
import raw from "./official-run.json";

// The official 2026 venue set with the default rules, solved in advance by
// backend/tests/build_official_run.py. Shown without calling the API.
export const officialRun = raw as unknown as RunPayload;
