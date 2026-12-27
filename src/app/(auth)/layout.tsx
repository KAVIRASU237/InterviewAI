import { BuiltBy } from "@/components/layout/built-by";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="aurora-bg relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">{children}</div>
      <BuiltBy className="mt-8" />
    </div>
  );
}
