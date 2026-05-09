import React from 'react';
import { TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', className = '' }) => {
  const sizes = {
    sm: 'w-7 h-7',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-20 h-20'
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-7 h-7',
    xl: 'w-12 h-12'
  };

  return (
    <motion.div 
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={`relative flex items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/20 ${sizes[size]} ${className}`}
    >
      <div className="absolute inset-0 bg-white/10 rounded-xl" />
      <TrendingUp className={`${iconSizes[size]} text-white relative z-10`} />
      
      {/* Decorative pulse ring */}
      <div className="absolute -inset-1 bg-blue-500/20 rounded-2xl blur-sm animate-pulse -z-10" />
    </motion.div>
  );
};
