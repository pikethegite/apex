import { useMemo } from "react";
import { decode, navigate, useHash } from "../router";
const router = { push: (h: string) => navigate(h), replace: (h: string) => navigate(h, true), back: () => history.back(), refresh: () => {}, prefetch: () => {} };
export const useRouter = () => router;
export const usePathname = () => decode(useHash()).path;
export const useSearchParams = () => { const h = useHash(); return useMemo(() => decode(h).query, [h]); };
