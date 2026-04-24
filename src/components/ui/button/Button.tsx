// components/ui/button/Button.tsx
type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost';
};

export const Button = ({ variant = 'primary', className, ...props }: Props) => {
  const base = 'px-4 py-2 rounded-xl text-sm font-medium transition';

  const styles = {
    primary: 'bg-green-600 hover:bg-green-700 text-white',
    secondary: 'bg-green-100 text-green-700 hover:bg-green-200',
    ghost: 'hover:bg-gray-100 text-gray-600',
  };

  return (
    <button className={`${base} ${styles[variant]} ${className}`} {...props} />
  );
};