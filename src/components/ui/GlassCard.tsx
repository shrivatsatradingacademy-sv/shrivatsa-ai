import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  intensity?: 'low' | 'medium' | 'high';
}

export const GlassCard: React.FC<GlassCardProps> = ({ 
  className, 
  children, 
  hover = true,
  intensity = 'medium',
  ...props 
}) => {
  const intensityMap = {
    low: 'bg-white/[0.02] backdrop-blur-md',
    medium: 'bg-white/[0.04] backdrop-blur-xl',
    high: 'bg-white/[0.08] backdrop-blur-2xl',
  };

  return (
    <div 
      className={cn(
        intensityMap[intensity],
        "border border-slate-800/40 rounded-[32px] p-6 transition-all duration-300",
        hover && "hover:bg-white/[0.06] hover:scale-[1.01] hover:border-slate-700/50 hover:shadow-2xl hover:shadow-blue-500/5",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
