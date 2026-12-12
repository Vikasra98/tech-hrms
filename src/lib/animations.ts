import { useEffect, useRef } from "react";
import gsap from "gsap";
import type { Variants } from "framer-motion";

/**
 * Standard Framer Motion Stagger Container Variant
 */
export const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

/**
 * Card / Item Pop-Up Variant
 */
export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 350,
      damping: 25,
    },
  },
};

/**
 * Smooth Fade In Variant
 */
export const fadeInVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: [0.25, 0.1, 0.25, 1],
    },
  },
};

/**
 * Hook to animate numbers smoothly using GSAP
 * Supports plain numbers and formatted currency strings like "₹14,80,000" or "48"
 */
export function useGsapCountUp(targetValue: string | number, duration = 1.2) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current) return;

    // Check if targetValue is numeric or currency
    const rawStr = String(targetValue);
    const hasRupee = rawStr.includes("₹");
    const numOnly = parseFloat(rawStr.replace(/[^0-9.-]+/g, ""));

    if (isNaN(numOnly)) {
      // Non-numeric, just set text directly
      ref.current.textContent = rawStr;
      return;
    }

    const obj = { val: 0 };
    const tween = gsap.to(obj, {
      val: numOnly,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        if (!ref.current) return;
        const currentVal = Math.round(obj.val);
        if (hasRupee) {
          ref.current.textContent = `₹${currentVal.toLocaleString("en-IN")}`;
        } else {
          ref.current.textContent = currentVal.toLocaleString("en-IN");
        }
      },
    });

    return () => {
      tween.kill();
    };
  }, [targetValue, duration]);

  return ref;
}
