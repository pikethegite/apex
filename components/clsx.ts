export const clsx = (...a: unknown[]) => a.filter((x) => typeof x === "string" && x).join(" ");
