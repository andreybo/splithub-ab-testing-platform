import React, { ButtonHTMLAttributes } from 'react';
import Loading from './Loading';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'warning' | 'ghost' | 'link';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  className?: string;
}

/**
 * Button component with multiple variants and sizes
 */
const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  iconPosition = 'left',
  fullWidth = false,
  className = '',
  disabled,
  ...rest
}) => {
  // Variant classes
  const variantClasses = {
    primary: 'bg-primary-500 hover:bg-primary-600 text-white shadow-sm',
    secondary: 'bg-secondary-500 hover:bg-secondary-600 text-white shadow-sm',
    danger: 'bg-danger-500 hover:bg-danger-600 text-white shadow-sm',
    warning: 'bg-warning-500 hover:bg-warning-600 text-white shadow-sm',
    ghost: 'bg-transparent hover:bg-gray-100 text-gray-700',
    link: 'bg-transparent text-primary-500 hover:text-primary-700 shadow-none p-0 underline'
  };
  
  // Size classes
  const sizeClasses = {
    xs: 'text-xs px-2 py-1 rounded',
    sm: 'text-sm px-3 py-1.5 rounded',
    md: 'text-base px-4 py-2 rounded-md',
    lg: 'text-lg px-6 py-3 rounded-md'
  };
  
  // Full width class
  const widthClass = fullWidth ? 'w-full' : '';
  
  // Disabled class
  const disabledClass = disabled || isLoading ? 'opacity-50 cursor-not-allowed' : '';
  
  // Icon size based on button size
  const iconSize = {
    xs: 'w-3 h-3',
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };
  
  // Icon margin based on position
  const iconMargin = {
    left: icon ? 'mr-2' : '',
    right: icon ? 'ml-2' : ''
  };
  
  return (
    <button
      className={`
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${widthClass}
        ${disabledClass}
        transition-colors duration-200
        focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500
        flex items-center justify-center
        ${className}
      `}
      disabled={disabled || isLoading}
      {...rest}
    >
      {isLoading ? (
        <Loading 
          size="sm" 
          color={variant === 'ghost' || variant === 'link' ? 'primary' : 'white'} 
        />
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <span className={`${iconSize[size]} ${iconMargin[iconPosition]} flex-shrink-0`}>
              {icon}
            </span>
          )}
          <span>{children}</span>
          {icon && iconPosition === 'right' && (
            <span className={`${iconSize[size]} ${iconMargin[iconPosition]} flex-shrink-0`}>
              {icon}
            </span>
          )}
        </>
      )}
    </button>
  );
};

export default Button;