import type { ComponentProps } from "react";

export function Center({ className = "", children, ...props }: ComponentProps<"div">) {
  return (
    <div className={`flex h-full items-center justify-center ${className}`} {...props}>
      {children}
    </div>
  );
}