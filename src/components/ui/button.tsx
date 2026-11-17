import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium ring-offset-background select-none transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] active:duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-300",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_hsl(var(--primary)/0.25),inset_0_1px_0_rgb(255_255_255/0.18)] hover:-translate-y-px hover:bg-primary/95 hover:shadow-[var(--shadow-primary)]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:-translate-y-px hover:bg-destructive/90 hover:shadow-[0_6px_20px_hsl(var(--destructive)/0.3)]",
        outline:
          "border border-input bg-background/70 backdrop-blur-sm shadow-[var(--shadow-xs)] hover:border-primary/40 hover:bg-primary/[0.05] hover:text-foreground hover:shadow-[var(--shadow-sm)]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:-translate-y-px hover:bg-secondary/90 hover:shadow-[var(--shadow-md)]",
        ghost: "hover:bg-primary/[0.07] hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
        gradient:
          "btn-shimmer overflow-hidden text-primary-foreground bg-primary shadow-[var(--shadow-primary)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)]",
        glass:
          "glass text-foreground hover:bg-background/80 hover:shadow-[var(--shadow-md)]",
      },
      size: {
        default: "h-10 px-4 py-2",
        // 40 px on phones (docs/sizing.md), 36 px from sm up.
        sm: "h-10 rounded-lg px-3 desk:h-9",
        lg: "h-11 rounded-xl px-8 text-[0.95rem]",
        xl: "h-14 rounded-2xl px-10 text-base",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
