import React, { useState, useEffect } from 'react';

const NotificationBar = () => {
  const [isVisible, setIsVisible] = useState(false);

  // Configuration - this could be moved to a config file or context
  const NOTIFICATION_CONFIG = {
    enabled: false, // Set to false to completely hide the notification
    message: "⚠️ We are currently updating our system. During the update, you may experience brief service interruptions. We're working to minimize any inconvenience. Thank you for your patience!",
    title: "System Update:",
    type: "warning", // warning, info, success, error
    persistent: false, // If true, notification won't be dismissible
    autoHide: false, // If true with autoHideDelay, will auto-hide
    autoHideDelay: 5000, // milliseconds
  };

  useEffect(() => {
    if (NOTIFICATION_CONFIG.enabled) {
      // Check if user has previously dismissed this notification
      const dismissedKey = 'splithub-notification-dismissed';
      const isDismissed = localStorage.getItem(dismissedKey);

      if (!isDismissed) {
        setIsVisible(true);

        // Auto-hide if configured
        if (NOTIFICATION_CONFIG.autoHide && NOTIFICATION_CONFIG.autoHideDelay) {
          const timer = setTimeout(() => {
            setIsVisible(false);
          }, NOTIFICATION_CONFIG.autoHideDelay);

          return () => clearTimeout(timer);
        }
      }
    }
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    // Remember that user dismissed this notification
    localStorage.setItem('splithub-notification-dismissed', 'true');
  };

  if (!NOTIFICATION_CONFIG.enabled || !isVisible) return null;

  // Theme configurations based on type
  const themes = {
    warning: {
      bg: "bg-gradient-to-r from-yellow-50 to-orange-50",
      border: "border-yellow-200",
      text: "text-yellow-800",
      titleText: "text-yellow-900",
      messageText: "text-yellow-700",
      iconColor: "text-yellow-600",
      buttonColor: "text-yellow-600 hover:text-yellow-800 hover:bg-yellow-100",
      icon: "system_update"
    },
    info: {
      bg: "bg-gradient-to-r from-blue-50 to-indigo-50",
      border: "border-blue-200",
      text: "text-blue-800",
      titleText: "text-blue-900",
      messageText: "text-blue-700",
      iconColor: "text-blue-600",
      buttonColor: "text-blue-600 hover:text-blue-800 hover:bg-blue-100",
      icon: "info"
    },
    success: {
      bg: "bg-gradient-to-r from-green-50 to-emerald-50",
      border: "border-green-200",
      text: "text-green-800",
      titleText: "text-green-900",
      messageText: "text-green-700",
      iconColor: "text-green-600",
      buttonColor: "text-green-600 hover:text-green-800 hover:bg-green-100",
      icon: "check_circle"
    },
    error: {
      bg: "bg-gradient-to-r from-red-50 to-rose-50",
      border: "border-red-200",
      text: "text-red-800",
      titleText: "text-red-900",
      messageText: "text-red-700",
      iconColor: "text-red-600",
      buttonColor: "text-red-600 hover:text-red-800 hover:bg-red-100",
      icon: "error"
    }
  };

  const theme = themes[NOTIFICATION_CONFIG.type] || themes.warning;

  return (
    <div className={`${theme.bg} border-b ${theme.border} ${theme.text} p-3 relative z-[103] shadow-sm`}>
      <div className="w-[94rem] max-w-full mx-auto flex items-center justify-between">
        <div className="flex items-center">
          <span className={`material-symbols-outlined ${theme.iconColor} mr-3 text-[20px] ${NOTIFICATION_CONFIG.type === 'warning' ? 'animate-pulse' : ''}`}>
            {theme.icon}
          </span>
          <div className="text-sm font-medium">
            {NOTIFICATION_CONFIG.title && (
              <span className={`font-semibold ${theme.titleText}`}>
                {NOTIFICATION_CONFIG.title}
              </span>
            )}{' '}
            <span className={theme.messageText}>
              {NOTIFICATION_CONFIG.message}
            </span>
          </div>
        </div>
        {!NOTIFICATION_CONFIG.persistent && (
          <button
            onClick={handleDismiss}
            className={`${theme.buttonColor} rounded-full p-1 ml-4 flex-shrink-0 transition-colors duration-200`}
            aria-label="Close notification"
            title="Dismiss notification"
          >
            <span className="material-symbols-outlined text-[18px]">
              close
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

export default NotificationBar;
