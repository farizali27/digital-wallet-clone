import type { ComponentProps, ReactNode } from "react";

type CardProps = Omit<ComponentProps<"div">, "title"> & {
  title: string;
  children?: ReactNode;
};

export function Card({ title, children, className = "", ...props }: CardProps) {
  return (
    <div
      className={`rounded-xl border bg-[#ededed] p-6 ${className}`}
      {...props}
    >
      <h2 className="border-b pb-2 text-xl">{title}</h2>
      <div className="pt-2">{children}</div>
    </div>
  );
}