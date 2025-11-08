import React from "react";

const Card = ({
  title,
  children,
  description,
  isFullHeight,
  cardClass,
  ...divProps
}) => {
  return (
      <div {...divProps} className={`flex flex-col border-gray-200 border bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow duration-300 dark:bg-gray-800 dark:border-gray-700 p-6${isFullHeight ? " h-full" : ""} ${cardClass && cardClass}`}>
        {title && (
          <div className="flex md:justify-between md:items-center pb-3 flex-col md:flex-row gap-4">
            <div className="flex flex-col gap-0">
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white">{title}</h3>
              {description && <p className="text-sm text-gray-500">{description}</p>}
            </div>
          </div>
        )}
        <div className="flex-grow">{children}</div>
      </div>
  );
};

export default Card;
