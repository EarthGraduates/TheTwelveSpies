import { join } from "node:path";

export const ROOT = join(import.meta.dir, "../../..");
export const DATA_DIR = join(ROOT, "data");
export const DB_PATH = join(DATA_DIR, "council.sqlite");
export const WEB_DIST = join(ROOT, "apps/web/dist");
