"use client";
import Link from "next/link";
import { NAV, PageTitle } from "@/components/Shell";
export default function More() {
  return <><PageTitle title="More" /><div className="grid grid-cols-2 gap-3">{NAV.map(({ href, label, icon: I }) => <Link key={href} href={href} className="card p-5 flex flex-col gap-2 items-start"><I className="text-lime" />{label}</Link>)}</div></>;
}
