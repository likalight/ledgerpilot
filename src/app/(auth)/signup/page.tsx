import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export default function SignupPage() {
  return (
    <div className="lp-card p-6">
      <p className="lp-eyebrow mb-1">Create account</p>
      <h1 className="lp-display text-[26px] mb-5">Hire your finance back office</h1>
      <AuthForm mode="signup" />
      <p className="mt-4 text-[13px]" style={{ color: "var(--ink-3)" }}>
        Already registered? <Link href="/login" className="underline">Sign in</Link>
      </p>
    </div>
  );
}
