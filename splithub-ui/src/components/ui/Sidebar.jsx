// components/ui/Sidebar.js
import React from 'react';

const Sidebar = ({ menuItems, customItems, activeTab }) => {
  return (
    <div className="w-full flex flex-col bg-white">
      <ul className="flex flex-col gap-2">
        {menuItems.map((item) => (
          <li
            key={item.key}
            onClick={item.onClick}
            className={`cursor-pointer py-2 pr-2 rounded-lg flex items-center hover:bg-gradient-to-r from-white to-blue-100 gap-2`}
          >
            <div className={`w-8 h-8 rounded-[6px] border-[1px] flex justify-center items-center ${activeTab === item.key ? 'border-blue-500 bg-gradient-to-t from-blue-500 to-blue-700 text-white' : 'border-gray-200 bg-gradient-to-t from-gray-100 to-gray-50 text-blue-500'}`}>
              <span className="text-[16px] material-symbols-outlined">{item.icon}</span>
            </div>
            <a className={`text-sm ${activeTab === item.key ? 'text-blue-500' : 'text-gray-800'}`}>{item.label}</a>
          </li>
        ))}
      </ul>
      {customItems && (
        <div className="p-4 border-t border-gray-700">
          {customItems.map((item, index) => (
            <div key={index} className="mb-2">
              {item}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Sidebar;
