import { cloudStorage } from "./persist";
// Must run before lib/store is imported (ES imports are hoisted), so it lives in its own module.
(globalThis as { __apexStorage?: unknown }).__apexStorage = cloudStorage;
