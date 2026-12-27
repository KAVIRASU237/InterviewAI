import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

interface BuiltByProps {
  className?: string;
}

/**
 * Small attribution footer used across auth pages, the dashboard shell,
 * and the docs site.
 */
export function BuiltBy({ className }: BuiltByProps) {
  return (
    <p
      className={cn(
        "text-center text-xs text-muted-foreground",
        className,
      )}
    >
      Built by{" "}
      <span className="font-medium text-foreground">{BRAND.owner}</span>
    </p>
  );
}