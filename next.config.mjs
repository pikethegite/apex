import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.dirname(fileURLToPath(import.meta.url));
// Static export so the app can be hosted for free (e.g. GitHub Pages). BASE_PATH is set by the deploy workflow.
const basePath = process.env.BASE_PATH || "";
/** @type {import("next").NextConfig} */
export default {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  webpack: (config) => { config.resolve.alias["@"] = root; return config; },
};
