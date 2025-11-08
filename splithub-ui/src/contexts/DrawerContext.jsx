import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import Drawer from "react-modern-drawer";
import "react-modern-drawer/dist/index.css";

const DrawerContext = createContext();

export const useDrawer = () => useContext(DrawerContext);

export const DrawerProvider = ({ children }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [drawerConfig, setDrawerConfig] = useState({
        title: '',
        children: null,
        footer: null,
        header: null,
        size: '30%', // Adjust based on your needs
        enableOverlay: true,
        direction: 'right',
    });

    // Function to update drawer size based on window width
    const updateDrawerSize = useCallback(() => {
        const screenWidth = window.innerWidth;
        if (screenWidth < 480) {
            setDrawerConfig(prevConfig => ({ ...prevConfig, size: '90%' }));
        } else if (screenWidth < 768) {
            setDrawerConfig(prevConfig => ({ ...prevConfig, size: '50%' }));
        } else {
            setDrawerConfig(prevConfig => ({ ...prevConfig, size: '30%' }));
        }
    }, []);

    useEffect(() => {
        window.addEventListener('resize', updateDrawerSize);
        updateDrawerSize(); // Update on mount
        return () => window.removeEventListener('resize', updateDrawerSize);
    }, [updateDrawerSize]);

    const openDrawer = useCallback((config) => {
        setDrawerConfig({ ...drawerConfig, ...config });
        setIsOpen(true);
    }, [drawerConfig]);

    const closeDrawer = useCallback(() => {
        setIsOpen(false);
    }, []);

    return (
        <DrawerContext.Provider value={{ openDrawer, closeDrawer }}>
            {children}
            <Drawer
                open={isOpen}
                onClose={closeDrawer}
                direction={drawerConfig.direction}
                size={drawerConfig.size}
                enableOverlay={drawerConfig.enableOverlay}
                lockBackgroundScroll={true}
                className="flex flex-col" // Ensure flex layout for the drawer content
            >
                <div className="flex-grow overflow-auto p-4">
                    {drawerConfig.header || (
                        <div className="py-4 border-b dark:border-gray-600 mb-4">
                            <h5 className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                                {drawerConfig.title}
                            </h5>
                        </div>
                    )}
                    {drawerConfig.children}
                </div>
                {drawerConfig.footer && (
                    <div className="p-4 border-t dark:border-gray-600">
                        {drawerConfig.footer}
                    </div>
                )}
            </Drawer>
        </DrawerContext.Provider>
    );
};
