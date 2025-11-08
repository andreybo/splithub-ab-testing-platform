import React, { useState, useEffect, forwardRef } from 'react';

const Input = forwardRef(
  ({ type = 'text', name, label, errors, value, ...rest }, ref) => {
    const [getErrors, setErrors] = useState(undefined);
    const [isFocused, setIsFocused] = useState(false);
    const [hasValue, setHasValue] = useState(
      !!value || type === 'date' || type === 'datetime-local'
    );

    useEffect(() => {
      errors?.forEach((error) => {
        if (error.path === name) {
          setErrors(error.message);
        }
      });
    }, [errors, name]);

    useEffect(() => {
      setHasValue(!!value || type === 'date' || type === 'datetime-local');
    }, [value, type]);

    const handleFocus = () => {
      setIsFocused(true);
    };

    const handleBlur = (e) => {
      setIsFocused(false);
      setHasValue(e.target.value !== '');
    };

    return (
      <div className="relative w-full">
        {label && (
          <label
            htmlFor={name}
            className={`absolute pointer-events-none text-sm text-gray-500 dark:text-gray-400 duration-300 transform origin-[0] left-2.5 top-4 peer-focus:text-blue-600 peer-focus:dark:text-blue-500 peer-placeholder-shown:scale-100 peer-placeholder-shown:translate-y-0 peer-focus:scale-75 peer-focus:-translate-y-4 ${
              isFocused || hasValue ? 'scale-75 -translate-y-4' : ''
            }`}
          >
            {label}
          </label>
        )}

        <input
          ref={ref}
          onChange={(e) => {
            setErrors(undefined);
            setHasValue(e.target.value !== '');
          }}
          onFocus={handleFocus}
          onBlur={handleBlur}
          type={type}
          id={name}
          name={name}
          value={value}
          {...rest}
          className={`block rounded-t-lg px-2.5 pb-2.5 pt-5 w-full text-sm text-gray-900 bg-gray-50 dark:bg-gray-700 border-0 border-b-2 border-gray-300 appearance-none dark:text-white dark:border-gray-600 dark:focus:border-blue-500 focus:outline-none focus:ring-0 focus:border-blue-600 peer`}
          placeholder=" "
        />
        {getErrors && (
          <p className="mt-2 text-sm text-red-600 dark:text-red-500">
            {getErrors}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;
