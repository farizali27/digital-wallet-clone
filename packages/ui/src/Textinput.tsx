"use client";

import { useId } from "react";
import type { ComponentProps } from "react";

type TextInputProps = Omit<ComponentProps<"input">, "onChange"> & {
  label: string;
  onChange?: (value: string) => void;
};

export function TextInput({
  label,
  onChange,
  id,
  className = "",
  ...props
}: TextInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="pt-2">
      <label
        htmlFor={inputId}
        className="mb-2 block text-sm font-medium text-gray-900"
      >
        {label}
      </label>
      <input
        type="text"
        id={inputId}
        onChange={(e) => onChange?.(e.target.value)}
        className={`block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-sm text-gray-900 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${className}`}
        {...props}
      />
    </div>
  );
}