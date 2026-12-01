"use client";

import type { ComponentProps } from "react";

type Option = {
  value: string;
  label: string;
};

type SelectProps = Omit<ComponentProps<"select">, "onChange" | "onSelect"> & {
  options: Option[];
  onSelect?: (value: string) => void;
  placeholder?: string;
};

export function Select({
  options,
  onSelect,
  placeholder,
  className = "",
  ...props
}: SelectProps) {
  return (
    <select
      onChange={(e) => onSelect?.(e.target.value)}
      className={`block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-sm text-gray-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${className}`}
      {...props}
    >
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}