// components/ui/card/Card.tsx
import { ReactNode, HTMLAttributes } from 'react';

type CardProps = {
  children: ReactNode;
  className?: string;
} & HTMLAttributes<HTMLDivElement>;

export function Card({ children, className = '', ...props }: CardProps) {
  return (
    <div
      className={`bg-white rounded-2xl shadow-sm border p-4 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}