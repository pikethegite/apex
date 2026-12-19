import React from "react";
import { encode, navigate } from "../router";
type P = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean };
export default function Link({ href, onClick, prefetch: _p, ...rest }: P) {
  return <a {...rest} href={"#" + encode(href)} onClick={(e) => { onClick?.(e); if (e.defaultPrevented) return; e.preventDefault(); navigate(href); }} />;
}
