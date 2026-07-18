import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <div className="lp-card p-6">
      <p className="lp-eyebrow mb-1">Sign in</p>
      <h1 className="lp-display text-[26px] mb-5">Welcome back</h1>
      <AuthForm mode="login" />
      <p className="mt-4 text-[13px]" style={{ color: "var(--ink-3)" }}>
        New here? <Link href="/signup" className="underline">Create an account</Link>
        {" · "}Demo: <span className="lp-mono">demo@ledgerpilot.sg / demo1234</span>
      </p>
    </div>
  );
}
