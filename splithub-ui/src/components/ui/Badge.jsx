import PropTypes from "prop-types"; // Import PropTypes for prop validation

const Badge = ({ children, type }) => {
  const getBadgeClasses = () => {
    switch (type) {
      case "warning":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300";
      case "success":
        return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300";
      case "error":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300";
      case "indigo":
        return "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300";
      case "purple":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300";
      case "pink":
        return "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300";
      default:
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300";
    }
  };

  return (
    <span
      className={`text-sm font-medium px-2.5 py-0.5 rounded w-fit ${getBadgeClasses()}`}
    >
      {children}
    </span>
  );
};

// Add propTypes validation for children prop
Badge.propTypes = {
  children: PropTypes.node.isRequired, // Require children prop to be a React node
  type: PropTypes.oneOf([
    "default",
    "warning",
    "success",
    "error",
    "info",
    "indigo",
    "purple",
    "pink",
  ]).isRequired,
};

export default Badge;
