"use client";

import { Button } from "@/components/ui/button";
import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error:", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20">
      <h2 className="text-lg font-semibold">
        {"Something went wrong"}
      </h2>
      <p className="text-sm text-muted-foreground">
        {"An unexpected error occurred while loading this page."}
      </p>
      <Button onClick={reset} variant="outline">
        {"Try again"}
      </Button>
    </div>
  );
}
