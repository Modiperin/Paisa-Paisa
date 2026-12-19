import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold",
  {
    variants: {
      variant: { default: "bg-emerald-700 text-white", outline: "border" },
    },
  },
);
export function Button({
  asChild,
  variant = "default",
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp {...props} className={styles({ variant })} />;
}
