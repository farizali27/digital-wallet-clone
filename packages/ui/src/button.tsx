import type { ComponentProps } from "react";

export function Button({
  type = "button",
  className = "",
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={`rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-gray-300 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-gray-900 ${className}`}
      {...props}
    />
  );
}