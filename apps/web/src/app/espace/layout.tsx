import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";
import { FeedbackLink } from "@/components/feedback-link";

export default function SpaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-5 pt-2 print:hidden">
        <Link href="/espace" className="min-h-11 content-center font-semibold text-brand">
          Mon espace
        </Link>
        <Suspense fallback={null}>
          <Bell adminLink />
        </Suspense>
      </div>
      {children}
      <FeedbackLink />
    </>
  );
}
