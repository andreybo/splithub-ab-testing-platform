import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from "react-router-dom";

const MenuItem = ({ buttonLabel, buttonIcon, isOpen, parentLink, submenuItems, isDropdown }) => {
  const [isVisible, setIsVisible] = useState(() => {
    const saved = localStorage.getItem(buttonLabel);
    return saved !== null ? JSON.parse(saved) : isOpen ? true : false;
  });

  const [isActive, setIsActive] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
  
    const isParentLinkActive = path === parentLink;
  
    const isSubmenuItemActive = submenuItems?.some(item => item.link === path);
  
    const isCampaignDialogsActive = (path.startsWith('/campaign_dialogs/') || path.startsWith('/dialog_details/')) && parentLink === '/';
  
    setIsActive(isParentLinkActive || isSubmenuItemActive || isCampaignDialogsActive);
  }, [location, parentLink, submenuItems]);

  const checkSubmenu = (link) => {
    return link === window.location.pathname;
  }

  const [isHover, setIsHover] = useState(false);

  useEffect(() => {
    localStorage.setItem(buttonLabel, JSON.stringify(isVisible));
  }, [isVisible, buttonLabel]);

  const toggleVisibility = () => {
    setIsVisible(!isVisible);
  };

  const handleMouseEnter = () => {
    if (isDropdown) {
      setIsHover(true);
    }
  };

  const handleMouseLeave = () => {
    if (isDropdown) {
      setIsHover(false);
    }
  };

  return (
    <div
      className='relative'
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Link
        to={parentLink}
        onClick={(e) => {
          if (isDropdown) {
            e.preventDefault();
            toggleVisibility();
          }
        }}
        className={`mobile:pr-8 relative flex flex-row w-full gap-2 items-center py-3 px-[15px] mobile:flex-row text-sm mobile:text-[10px] font-medium mobile:p-0 ${isActive ? "bg-blue-500 hover:bg-blue-700 dark:hover:bg-blue-800  dark:bg-blue-700 text-white" : "dark:text-white hover:bg-gray-300 dark:hover:bg-gray-700 group"}`}
      >
        <div className="w-[30px] h-[30px] flex justify-center items-center">
          <span className={`material-symbols-outlined text-center text-[18px] ${isActive ? "text-white dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
            {buttonIcon}
          </span>
        </div>
        <span className={`${isOpen? "block":"hidden"} ${isActive ? "text-white dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
          {buttonLabel}
        </span>
        {isDropdown && (
        <span className={`material-symbols-outlined text-[16px] absolute right-1 top-[50%] translate-y-[-50%] ${isOpen ? "" : "rotate-[-90deg]"} ${isActive ? "text-white dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
          {isVisible ? 'expand_less' : 'expand_more'}
        </span>
        )}
      </Link>
            {submenuItems && (
              isOpen ? (
                isVisible && (
                <ul className={`flex w-full flex-col bg-gray-200 dark:bg-gray-900 mobile:absolute top-[35px]`}>
                  {submenuItems.map((item, index) => (
                    <li key={index} className='w-full'>
                      <Link
                        to={item.link}
                        onClick={() => {
                          if (!isOpen) {
                            toggleVisibility();
                          }
                          else if(isOpen && isDropdown){
                            
                          }
                        }}
                        className={`flex flex-row gap-2 items-center py-3 px-[15px] dark:text-white hover:bg-gray-300 dark:hover:bg-gray-700 group mobile:flex-row text-sm mobile:text-[10px] font-medium mobile:p-0 w-full ${isActive ? "active-menu" : ""}`}
                      >
                        <div className={`w-[30px] h-[30px] flex justify-center items-center ${checkSubmenu(item.link) ? "text-blue-500" : "text-gray-500 dark:text-gray-400"}`}>
                          •
                        </div>
                        <span className={`${checkSubmenu(item.link) ? "text-gray-950 dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )) : (
                isHover && (
                <ul className={`flex flex-col bg-gray-200 dark:bg-gray-950 absolute top-0 right-[-170px] z-[55] w-[170px]`}>
                  {submenuItems.map((item, index) => (
                    <li key={index} className='w-full'>
                      <Link
                        to={item.link}
                        onClick={() => {
                          if (!isOpen) {
                            toggleVisibility();
                          }
                        }}
                        className={`flex flex-row gap-2 items-center py-3 px-[15px] dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 group mobile:flex-row text-sm mobile:text-[10px] font-medium mobile:p-0 w-full ${isActive ? "active-menu" : ""}`}
                      >
                         <div className={`w-[30px] h-[30px] flex justify-center items-center ${checkSubmenu(item.link) ? "text-blue-500" : "text-gray-500 dark:text-gray-400"}`}>
                          •
                        </div>
                        <span className={`${checkSubmenu(item.link) ? "text-gray-950 dark:text-white" : "text-gray-500 dark:text-gray-400"}`}>
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ))
            )}
          </div>
        );
      };

export default MenuItem;
