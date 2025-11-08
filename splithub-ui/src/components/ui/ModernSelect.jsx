import React from 'react';

const ModernSelect = ({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  disabled = false,
  className = '',
  error,
  help,
  multiple = false
}) => {
  return (
    <div className="space-y-1">
      {label && (
        <label className="block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <select
        value={value}
        onChange={(e) => {
          if (multiple) {
            const values = Array.from(e.target.selectedOptions, option => option.value);
            onChange(values);
          } else {
            onChange(e.target.value);
          }
        }}
        disabled={disabled}
        multiple={multiple}
        className={`
          block w-full rounded-lg border-gray-300 shadow-sm 
          focus:border-blue-500 focus:ring-blue-500 
          disabled:bg-gray-50 disabled:text-gray-500
          px-3 py-2
          ${error ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}
          ${className}
        `}
      >
        {!multiple && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option
            key={typeof option === 'string' ? option : option.value}
            value={typeof option === 'string' ? option : option.value}
          >
            {typeof option === 'string' ? option : option.label}
          </option>
        ))}
      </select>
      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}
      {help && !error && (
        <p className="text-sm text-gray-500">{help}</p>
      )}
    </div>
  );
};

export default ModernSelect;
