import React from 'react';
import { cn } from '@/lib/utils';

// Porte CRM: framer-motion não é dependência do apps/web; as animações
// decorativas abaixo usam CSS (animate-fade-in/animate-scale-in do CRM e
// transições inline), mantendo os mesmos componentes/props do original.
// Nenhuma regra de cálculo vive neste arquivo.

// Animation variants for different components (mantidos como referência)
export const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 }
};

export const slideInFromRight = {
  initial: { opacity: 0, x: 50 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -50 }
};

export const scaleIn = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 }
};

export const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1
    }
  }
};

export const staggerItem = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 }
};

// Smooth tab transition component
interface TabTransitionProps {
  children: React.ReactNode;
  tabId: string;
  className?: string;
}

export function TabTransition({ children, tabId, className }: TabTransitionProps) {
  return (
    <div key={tabId} className={cn("w-full animate-fade-in", className)}>
      {children}
    </div>
  );
}

// Smooth form field animations
interface FormFieldAnimationProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export function FormFieldAnimation({ children, delay = 0, className }: FormFieldAnimationProps) {
  return (
    <div className={cn("animate-fade-in", className)} style={{ animationDelay: `${delay}s` }}>
      {children}
    </div>
  );
}

// Progress indicator animation
interface ProgressAnimationProps {
  progress: number;
  className?: string;
}

export function ProgressAnimation({ progress, className }: ProgressAnimationProps) {
  return (
    <div
      className={cn("h-2 bg-primary rounded-full transition-all duration-500 ease-out", className)}
      style={{ width: `${progress}%` }}
    />
  );
}

// Card hover animations
interface AnimatedCardProps {
  children: React.ReactNode;
  className?: string;
  hoverScale?: number;
}

export function AnimatedCard({ children, className, hoverScale = 1.02 }: AnimatedCardProps) {
  return (
    <div
      className={cn("transition-transform duration-200", className)}
      style={{ ['--hover-scale' as string]: hoverScale }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = `scale(${hoverScale})`; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = ''; }}
    >
      {children}
    </div>
  );
}

// Button press animation
interface AnimatedButtonProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}

export function AnimatedButton({ children, className, onClick, disabled }: AnimatedButtonProps) {
  return (
    <button
      className={cn("transition-transform duration-100 hover:scale-105 active:scale-95 disabled:hover:scale-100", className)}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

// Loading spinner with smooth animation
export function LoadingSpinner({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <div
      className={cn("border-2 border-gray-300 border-t-primary rounded-full animate-spin", className)}
      style={{ width: size, height: size }}
    />
  );
}

// Success checkmark animation
export function SuccessCheckmark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={cn("text-green-500 animate-scale-in", className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

// Error X animation
export function ErrorX({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={cn("text-red-500 animate-scale-in", className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  );
}

// Notification slide in animation
interface NotificationAnimationProps {
  children: React.ReactNode;
  isVisible: boolean;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
}

export function NotificationAnimation({
  children,
  isVisible,
  position = 'top-right'
}: NotificationAnimationProps) {
  if (!isVisible) return null;
  return <div className="animate-fade-in" data-position={position}>{children}</div>;
}

// Smooth height animation for collapsible content
interface CollapsibleAnimationProps {
  children: React.ReactNode;
  isOpen: boolean;
  className?: string;
}

export function CollapsibleAnimation({ children, isOpen, className }: CollapsibleAnimationProps) {
  return (
    <div
      className={cn("transition-all duration-300 ease-in-out", className)}
      style={{ height: isOpen ? 'auto' : 0, opacity: isOpen ? 1 : 0, overflow: 'hidden' }}
    >
      {children}
    </div>
  );
}
