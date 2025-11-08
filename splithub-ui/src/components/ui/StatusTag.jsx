import React from 'react';

const StatusTag = ({ status }) => {
  let color;
  let colorText;
  let text;

  switch (status) {
    case 'active':
      color = 'bg-green-200';
      colorText = 'text-green-500';
      text = 'Active';
      break;
    case 'inactive':
      color = 'bg-gray-200';
      colorText = 'text-gray-500';
      text = 'Inactive';
      break;
    case 'paused':
      color = 'bg-red-200';
      colorText = 'text-red-500';
      text = 'Paused';
      break;
    case 'in progress':
      color = 'bg-blue-200';
      colorText = 'text-blue-500';
      text = 'In Progress';
      break;
    default:
      color = 'bg-gray-200';
      colorText = 'text-green-500';
      text = 'Unknown';
  }

  return (
    <span className={`px-2 py-1 rounded-full text-white ml-2 text-[12px] ${color}`}>
      <span className={`${colorText}`}>{text}</span>
    </span>
  );
};

export default StatusTag;
