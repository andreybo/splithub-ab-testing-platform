import React, { useEffect, useState } from "react";

const Search = ({ name, label, errors, width = "w-full", ...rest }) => {
  const [getErrors, setErrors] = useState(undefined);

  useEffect(() => {
    errors?.map((error) => {
      if (error.path === name) {
        setErrors(error.message);
      }
    });
  }, [errors]);

  return (
    <div className={`${width} border-r-[0px] border-gray-300 dark:border-gray-500`}>
      {label && (
        <label
          htmlFor={name}
          className="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
        >
          {label}
        </label>
      )}
      <input
        onChange={() => setErrors(undefined)}
        type="search"
        id={name}
        name={name}
        {...rest}
        className="text-gray-900 text-sm block w-full py-1.5 px-5 placeholder-gray-400 dark:placeholder-gray-400 dark:text-white bg-white dark:bg-gray-800 border-none"
      />
      {getErrors && (
        <p className="mt-2 text-sm text-red-600 dark:text-red-500">
          {getErrors}
        </p>
      )}
    </div>
  );
};

export default Search;
