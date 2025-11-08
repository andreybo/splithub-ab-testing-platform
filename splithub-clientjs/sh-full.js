(function () {
  function getOverlayBackgroundColor() {
    if (document.body) {
      try {
        var styles = window.getComputedStyle(document.body);
        var color = styles.getPropertyValue("background-color");
        if (color && color !== "rgba(0, 0, 0, 0)" && color !== "transparent") {
          return color;
        }
      } catch (e) {
        // Handle any errors getting computed style
      }
    }
    return "#fff";
  }

  var overlay = document.createElement('div');
  overlay.style.position = 'fixed';
  overlay.style.top = '0';
  overlay.style.left = '0';
  overlay.style.width = '100%';
  overlay.style.height = '100%';
  overlay.style.zIndex = '9999';
  overlay.style.backgroundColor = getOverlayBackgroundColor();
  overlay.style.transition = 'opacity 0.5s ease';
  overlay.style.pointerEvents = 'none';

  // Ensure document.body exists before appending
  var appendOverlay = function () {
    if (document.body) {
      document.body.appendChild(overlay);
    } else {
      document.addEventListener('DOMContentLoaded', function () {
        if (document.body && !overlay.parentNode) {
          document.body.appendChild(overlay);
        }
      });
    }
  };

  appendOverlay();

  function removeOverlay() {
    overlay.style.opacity = '0';
    setTimeout(function () {
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
    }, 500);
  }

  var overlayTimeout = setTimeout(removeOverlay, 2000);

  function normalizePath(path) {
    return path || "/";
  }

  function handleError(error) {
    sh_logger.error("Unhandled exception", error);
    // Don't rethrow errors to prevent crashes
    // Only log them for debugging
  }

  function sh_getUTMParameters() {
    var params = new URLSearchParams(window.location.search);
    var utm = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(function (p) {
      if (params.has(p)) {
        utm[p] = params.get(p);
      }
    });
    return utm;
  }

  // UUID v4 generator helper
  function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  async function sh_sendImpressionData(payload) {
    var url = "https://go.splithub.io/impression";
    try {
      sh_logger.info(`Sending impression data to server`);
      var response = await fetch(url, {
        method: "POST",
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'omit',
        mode: 'cors',
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        try {
          var data = await response.json();
          // Save server timestamp to localStorage
          if (data && data.timestamp) {
            localStorage.setItem("splithub_impression_time", data.timestamp.toString());
            sh_logger.info(`Saved impression timestamp to localStorage: ${data.timestamp}`);
          }
          // Save full response to localStorage for debugging
          localStorage.setItem("splithub_full_response", JSON.stringify(data || {}));
          sh_logger.info(`Full response saved to localStorage`);
        } catch (jsonParseError) {
          sh_logger.warn(`Non-JSON response from impression API`);
          // Use client-side timestamp as fallback
          const fallbackTimestamp = Date.now();
          localStorage.setItem("splithub_impression_time", fallbackTimestamp.toString());
        }
      } else {
        try {
          var errData = await response.json();
          sh_logger.error(`Impression API error: ${response.status}`, errData);
          // Log error but don't throw
        } catch (jsonError) {
          sh_logger.error(`Impression API error: Non-JSON response ${response.status}`);
          // Log error but don't throw
        }
      }
    } catch (error) {
      sh_logger.error("Failed to send impression data", error);
      // Only log error, don't propagate it
    }
  }

  async function sh_sendConversionData(payload) {
    var url = "https://go.splithub.io/conversion"; // Removed trailing slash
    try {
      sh_logger.info(`Sending conversion data for variant: ${payload.variant_id}`);
      var response = await fetch(url, {
        method: "POST",
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'omit',
        mode: 'cors',
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        sh_logger.info(`Conversion successfully registered`);
        try {
          await response.json();
        } catch (jsonError) {
          sh_logger.info(`Conversion endpoint returned non-JSON response`);
        }
      } else {
        sh_logger.error(`Conversion API error: ${response.status}`);
      }
    } catch (error) {
      sh_logger.error("Failed to send conversion data", error);
      // Don't propagate error to prevent script crashes
    }
  }

  function sh_startTrackingMetrics() {
    var maxScroll = parseInt(localStorage.getItem("sh_max_scroll_depth") || "0", 10);
    var timeOnPage = parseInt(localStorage.getItem("sh_time_on_page") || "0", 10);
    var clickCount = parseInt(localStorage.getItem("sh_click_count") || "0", 10);
    var focusEvents = parseInt(localStorage.getItem("sh_focus_events") || "0", 10);
    var pageViews = parseInt(localStorage.getItem("sh_page_views") || "0", 10);
    var startTime = Date.now();
    var lastActiveTime = Date.now();
    var ticking = false;
    var idleTimeout = 30000; // 30 seconds idle timeout
    var isActive = true;

    // Increment page views
    pageViews++;
    localStorage.setItem("sh_page_views", pageViews.toString());

    function updateScroll() {
      var currentScroll = window.scrollY + window.innerHeight;
      var documentHeight = Math.max(
        document.body.scrollHeight,
        document.body.offsetHeight,
        document.documentElement.clientHeight,
        document.documentElement.scrollHeight,
        document.documentElement.offsetHeight
      );
      
      // Calculate scroll percentage
      var scrollPercentage = Math.min(100, Math.round((currentScroll / documentHeight) * 100));
      maxScroll = Math.max(maxScroll, scrollPercentage);
      localStorage.setItem("sh_max_scroll_depth", maxScroll.toString());
      
      // Track scroll milestones (25%, 50%, 75%, 100%)
      var milestones = localStorage.getItem("sh_scroll_milestones") || "0,0,0,0";
      var milestonesArray = milestones.split(',').map(Number);
      
      if (scrollPercentage >= 25 && !milestonesArray[0]) milestonesArray[0] = 1;
      if (scrollPercentage >= 50 && !milestonesArray[1]) milestonesArray[1] = 1;
      if (scrollPercentage >= 75 && !milestonesArray[2]) milestonesArray[2] = 1;
      if (scrollPercentage >= 100 && !milestonesArray[3]) milestonesArray[3] = 1;
      
      localStorage.setItem("sh_scroll_milestones", milestonesArray.join(','));
      
      lastActiveTime = Date.now();
      isActive = true;
      ticking = false;
    }

    // Enhanced scroll tracking
    window.addEventListener("scroll", function () {
      if (!ticking) {
        window.requestAnimationFrame(updateScroll);
        ticking = true;
      }
    });

    // Click tracking
    function trackClick(event) {
      clickCount++;
      localStorage.setItem("sh_click_count", clickCount.toString());
      
      // Track specific element interactions
      var target = event.target;
      var elementType = target.tagName.toLowerCase();
      var interactions = JSON.parse(localStorage.getItem("sh_element_interactions") || "{}");
      interactions[elementType] = (interactions[elementType] || 0) + 1;
      localStorage.setItem("sh_element_interactions", JSON.stringify(interactions));
      
      lastActiveTime = Date.now();
      isActive = true;
    }

    // Focus/blur tracking for engagement
    function trackFocus() {
      focusEvents++;
      localStorage.setItem("sh_focus_events", focusEvents.toString());
      lastActiveTime = Date.now();
      isActive = true;
    }

    // Mouse movement tracking for engagement
    var mouseMovements = 0;
    function trackMouseMove() {
      mouseMovements++;
      if (mouseMovements % 50 === 0) { // Track every 50th movement to avoid spam
        localStorage.setItem("sh_mouse_movements", mouseMovements.toString());
      }
      lastActiveTime = Date.now();
      isActive = true;
    }

    // Keyboard activity tracking
    var keyStrokes = parseInt(localStorage.getItem("sh_key_strokes") || "0", 10);
    function trackKeyPress() {
      keyStrokes++;
      localStorage.setItem("sh_key_strokes", keyStrokes.toString());
      lastActiveTime = Date.now();
      isActive = true;
    }

    // Add event listeners for comprehensive tracking
    document.addEventListener("click", trackClick);
    window.addEventListener("focus", trackFocus);
    window.addEventListener("blur", function() {
      localStorage.setItem("sh_last_blur_time", Date.now().toString());
    });
    document.addEventListener("mousemove", trackMouseMove);
    document.addEventListener("keypress", trackKeyPress);

    // Enhanced time tracking with idle detection
    function updateTime() {
      var currentTime = Date.now();
      var timeSinceLastActive = currentTime - lastActiveTime;
      
      // Only count active time (not idle time)
      if (timeSinceLastActive < idleTimeout) {
        var diff = Math.min(currentTime - startTime, 1000); // Max 1 second increments
        timeOnPage = Math.min(timeOnPage + diff, 30 * 60 * 1000); // Max 30 minutes
        localStorage.setItem("sh_time_on_page", timeOnPage.toString());
      } else {
        isActive = false;
      }
      
      startTime = currentTime;
      
      // Track session duration milestones (1min, 5min, 10min, 20min)
      var sessionMilestones = localStorage.getItem("sh_session_milestones") || "0,0,0,0";
      var sessionArray = sessionMilestones.split(',').map(Number);
      var activeMinutes = Math.floor(timeOnPage / 60000);
      
      if (activeMinutes >= 1 && !sessionArray[0]) sessionArray[0] = 1;
      if (activeMinutes >= 5 && !sessionArray[1]) sessionArray[1] = 1;
      if (activeMinutes >= 10 && !sessionArray[2]) sessionArray[2] = 1;
      if (activeMinutes >= 20 && !sessionArray[3]) sessionArray[3] = 1;
      
      localStorage.setItem("sh_session_milestones", sessionArray.join(','));
    }

    // Update time every second
    var interval = setInterval(updateTime, 1000);

    // Track page visibility changes
    var isVisible = true;
    function handleVisibilityChange() {
      if (document.hidden) {
        isVisible = false;
        localStorage.setItem("sh_last_visibility_change", Date.now().toString());
      } else {
        isVisible = true;
        lastActiveTime = Date.now();
        isActive = true;
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Enhanced cleanup after 30 minutes
    setTimeout(function () {
      clearInterval(interval);
      updateTime();
      
      // Remove event listeners to prevent memory leaks
      document.removeEventListener("click", trackClick);
      window.removeEventListener("focus", trackFocus);
      document.removeEventListener("mousemove", trackMouseMove);
      document.removeEventListener("keypress", trackKeyPress);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, 30 * 60 * 1000);

    // Track initial page load metrics
    if (window.performance && window.performance.timing) {
      var loadTime = window.performance.timing.loadEventEnd - window.performance.timing.navigationStart;
      if (loadTime > 0) {
        localStorage.setItem("sh_page_load_time", loadTime.toString());
      }
    }

    // Track viewport size
    localStorage.setItem("sh_viewport_width", window.innerWidth.toString());
    localStorage.setItem("sh_viewport_height", window.innerHeight.toString());
  }

  var urlParams = new URLSearchParams(window.location.search);

  // Save any UTM parameters to localStorage
  const utmParams = sh_getUTMParameters();
  if (Object.keys(utmParams).length > 0) {
    localStorage.setItem("splithub_utm_params", JSON.stringify(utmParams));
  }

  if (urlParams.get("sh_exp")) {
    removeOverlay();
    clearTimeout(overlayTimeout);
    // Don't return early, continue execution to track metrics on redirected pages
    sh_startTrackingMetrics();
  }

  async function sh_initializeSplitHub() {
    var originalPath = window.location.pathname;
    var currentPath = normalizePath(originalPath || "/");
    sh_logger.info(`Initializing with path: ${currentPath}`);

    // Start metrics tracking on all pages including redirected ones
    sh_startTrackingMetrics();

    // Check for configuration and provide clear error message
    if (!window.SplithubConfig) {
      sh_logger.warn("SplitHub config not found. Make sure to add window.SplithubConfig = { version: 'YOUR_WEBSITE_ID' } before loading the script.");
      removeOverlay();
      return;
    }
    
    if (!window.SplithubConfig.version) {
      sh_logger.warn("SplitHub version missing. Make sure to set window.SplithubConfig.version to your website ID.");
      removeOverlay();
      return;
    }

    var noTestsCacheKey = "splithub_no_tests_" + window.SplithubConfig.version;
    var noTestsCache = localStorage.getItem(noTestsCacheKey);
    if (noTestsCache) {
      var cacheData = JSON.parse(noTestsCache);
      var cacheAge = Date.now() - cacheData.timestamp;
      if (cacheAge < 1800000) {
        sh_logger.info("No active tests cached - skipping server request");
        removeOverlay();
        clearTimeout(overlayTimeout);
        return;
      } else {
        localStorage.removeItem(noTestsCacheKey);
      }
    }

    // Rate limiting: don't make requests more than once per 30 seconds for one domain
    var rateLimitKey = "splithub_last_request_" + window.SplithubConfig.version;
    var lastRequestTime = localStorage.getItem(rateLimitKey);
    if (lastRequestTime) {
      var timeSinceLastRequest = Date.now() - parseInt(lastRequestTime);
      if (timeSinceLastRequest < 30000) { // 30 seconds
        sh_logger.info("Rate limit: too many requests, skipping");
        removeOverlay();
        clearTimeout(overlayTimeout);
        return;
      }
    }

    // Request deduplication: prevent multiple simultaneous requests
    var pendingRequestKey = "splithub_pending_request_" + window.SplithubConfig.version;
    if (window[pendingRequestKey]) {
      sh_logger.info("Request already in progress, skipping duplicate");
      removeOverlay();
      clearTimeout(overlayTimeout);
      return;
    }
    
    // Mark request as pending
    window[pendingRequestKey] = true;
    
    // Record current request time
    localStorage.setItem(rateLimitKey, Date.now().toString());

    var sh_id = urlParams.get("sh_id");
    if (sh_id) {
      try {
        sh_logger.info(`Processing sh_id parameter: ${sh_id}`);
        // Add error handling for malformed base64 values
        var decoded;
        try {
          decoded = atob(sh_id);
        } catch (base64Error) {
          sh_logger.error(`Invalid base64 format in sh_id parameter: ${base64Error.message}`);
          removeOverlay();
          clearTimeout(overlayTimeout);
          return;
        }
        
        // Add error handling for JSON parsing
        var parsed;
        try {
          parsed = JSON.parse(decoded);
        } catch (jsonError) {
          sh_logger.error(`Invalid JSON in decoded sh_id: ${jsonError.message}`);
          removeOverlay();
          clearTimeout(overlayTimeout);
          return;
        }
        
        var website_id = parsed.website_id, test_id = parsed.test_id, variant_id = parsed.variant_id;

        if (!website_id || !test_id || !variant_id) {
          sh_logger.warn(`Invalid sh_id: missing required properties`);
          removeOverlay();
          clearTimeout(overlayTimeout);
          return;
        }

        sh_logger.info(`Decoded sh_id, website: ${website_id}, test: ${test_id}, variant: ${variant_id}`);
        localStorage.setItem("splithub_variant_id", variant_id);
        var utm = sh_getUTMParameters();
        // Store test_id in localStorage for conversion tracking
        localStorage.setItem("splithub_test_id", test_id);
        // Store current timestamp for impression time tracking
        const currentTimestamp = Date.now();
        localStorage.setItem("splithub_impression_time", currentTimestamp.toString());
        sh_logger.info(`Saved impression timestamp to localStorage: ${currentTimestamp}`);

        var payload = {
          sh_id: sh_id,
          website_id: website_id,
          test_id: test_id,
          variant_id: variant_id,
          utm_source: utm.utm_source || null,
          utm_medium: utm.utm_medium || null,
          utm_campaign: utm.utm_campaign || null,
          utm_term: utm.utm_term || null,
          utm_content: utm.utm_content || null
        };
        await sh_sendImpressionData(payload);
      } catch (error) {
        sh_logger.error("Failed to process sh_id parameter", error);
        handleError(error);
      }
      removeOverlay();
      clearTimeout(overlayTimeout);
      return;
    }

    var triggerPath = localStorage.getItem("splithub_trigger_page_path");
    if (triggerPath) {
      removeOverlay();
      clearTimeout(overlayTimeout);
      return;
    }

    var tests = [];
    try {
      var testsStr = localStorage.getItem("splithub_tests");
      if (testsStr) {
        tests = JSON.parse(testsStr);
        if (!Array.isArray(tests)) {
          tests = [];
        }
      }
    } catch (e) {
      tests = [];
    }

    if (tests.length > 0 && !tests.includes(currentPath)) {
      removeOverlay();
      clearTimeout(overlayTimeout);
      return;
    }

    var utm = sh_getUTMParameters();

    try {
      var baseUrl = "https://go.splithub.io/split/" + window.SplithubConfig.version;
      var forceTest = localStorage.getItem("splithub_force_test") === "true";
      if (forceTest) {
        sh_logger.info("Force test mode is enabled");
      }

      sh_logger.info(`Checking for active tests at path: ${currentPath}`);
      var payloadToSend = {
        page_path: currentPath,
        utm_params: utm,
        force_test: forceTest
      };

      var response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        credentials: 'omit',
        mode: 'cors',
        body: JSON.stringify(payloadToSend)
      });

      var fetchData;
      try {
        fetchData = await response.json();
        if (fetchData && fetchData.data) {
          fetchData = fetchData.data;
        }
      } catch (jsonError) {
        fetchData = {};
      }

      if (fetchData && fetchData.redirect_url) {
        sh_logger.info(`Redirect URL found: ${fetchData.redirect_url}`);
        try {
          var redirectUrlStr = fetchData.redirect_url;
          if (!redirectUrlStr || typeof redirectUrlStr !== 'string') {
            sh_logger.warn(`Invalid redirect URL from server: ${redirectUrlStr}`);
            removeOverlay();
            clearTimeout(overlayTimeout);
            return;
          }
          
          if (!redirectUrlStr.startsWith('http')) {
            sh_logger.info(`Adding https protocol to redirect URL`);
            redirectUrlStr = 'https://' + redirectUrlStr;
          }
          
          var redirectUrl;
          try {
            redirectUrl = new URL(redirectUrlStr);
          } catch (urlError) {
            sh_logger.error(`Invalid URL format: ${redirectUrlStr}`);
            removeOverlay();
            clearTimeout(overlayTimeout);
            return;
          }
          urlParams.forEach(function (value, key) {
            redirectUrl.searchParams.append(key, value);
          });
          
          // Get timestamp for this redirect
          const timestamp = fetchData.timestamp;
          if (timestamp) {
            // Save the timestamp to localStorage immediately
            localStorage.setItem("splithub_impression_time", timestamp.toString());
            sh_logger.info(`Using timestamp for redirect: ${timestamp}`);
            
            // Add experiment marker to redirect URL
            redirectUrl.searchParams.set("sh_exp", "1");
            
            // Store test_id in localStorage if available
            if (fetchData.test_id) {
              localStorage.setItem("splithub_test_id", fetchData.test_id);
            }
          } else {
            sh_logger.warn("No timestamp found in response, using client-side timestamp");
            // Use client-side timestamp as a fallback
            const clientTimestamp = Date.now();
            localStorage.setItem("splithub_impression_time", clientTimestamp.toString());
            sh_logger.info(`Using client-side timestamp for redirect: ${clientTimestamp}`);
            redirectUrl.searchParams.set("sh_exp", "1");
          }
          var finalUrl = redirectUrl.toString();
          sh_logger.info(`Final redirect URL: ${finalUrl}`);

          console.log("%c🔀 SplitHub Redirect", "background: #4a6ee0; color: white; padding: 5px; border-radius: 3px;", {
            message: "Test triggered - redirecting to variant",
            from: currentPath,
            to: finalUrl,
            variant_id: fetchData.variant_id || "unknown"
          });

          localStorage.setItem("splithub_page_path", finalUrl);
          localStorage.setItem("splithub_trigger_page_path", currentPath);

          if (fetchData.variant_id) {
            sh_logger.info(`Setting variant ID: ${fetchData.variant_id}`);
            localStorage.setItem("splithub_variant_id", fetchData.variant_id);
            
            // Make sure we always have a timestamp when setting a variant ID
            if (!localStorage.getItem("splithub_impression_time")) {
              const fallbackTimestamp = Date.now();
              localStorage.setItem("splithub_impression_time", fallbackTimestamp.toString());
              sh_logger.info(`Setting fallback impression timestamp: ${fallbackTimestamp}`);
            }
          } else {
            sh_logger.warn(`No variant_id in redirect response`);
          }

          sh_logger.info(`Redirecting to variant URL...`);
          window.location.href = finalUrl;
          return;
        } catch (redirectError) {
          try {
            window.location.href = redirectUrlStr + "?sh_exp=1";
            return;
          } catch (fallbackError) {
          }
        }
      } else if (fetchData && fetchData.test_paths) {
        localStorage.setItem("splithub_tests", JSON.stringify(fetchData.test_paths));
        
        if (Array.isArray(fetchData.test_paths) && fetchData.test_paths.length === 0) {
          var noTestsCacheData = {
            timestamp: Date.now(),
            website_id: window.SplithubConfig.version
          };
          localStorage.setItem(noTestsCacheKey, JSON.stringify(noTestsCacheData));
          sh_logger.info("Cached 'no tests' response for 30 minutes");
        }
      } else {
        var noTestsCacheData = {
          timestamp: Date.now(),
          website_id: window.SplithubConfig.version
        };
        localStorage.setItem(noTestsCacheKey, JSON.stringify(noTestsCacheData));
        sh_logger.info("Cached 'no tests' response (no data) for 30 minutes");
      }
    } catch (error) {
      if (!error.message.includes("No active test for this page path")) {
        handleError(error);
      }
    } finally {
      // Clear pending request flag
      window[pendingRequestKey] = false;
    }

    removeOverlay();
    clearTimeout(overlayTimeout);
  }

  window.splithub = window.splithub || {};
  window.splithub.conversion = function (params) {
    var website_id = params.website_id;
    var variantId = localStorage.getItem("splithub_variant_id");
    var testId = localStorage.getItem("splithub_test_id");
    var impressionTime = localStorage.getItem("splithub_impression_time");
    
    // Collect all tracked metrics
    var maxScroll = localStorage.getItem("sh_max_scroll_depth");
    var timeOnPage = localStorage.getItem("sh_time_on_page");
    var clickCount = localStorage.getItem("sh_click_count");
    var focusEvents = localStorage.getItem("sh_focus_events");
    var pageViews = localStorage.getItem("sh_page_views");
    var mouseMovements = localStorage.getItem("sh_mouse_movements");
    var keyStrokes = localStorage.getItem("sh_key_strokes");
    var pageLoadTime = localStorage.getItem("sh_page_load_time");
    var viewportWidth = localStorage.getItem("sh_viewport_width");
    var viewportHeight = localStorage.getItem("sh_viewport_height");
    var scrollMilestones = localStorage.getItem("sh_scroll_milestones");
    var sessionMilestones = localStorage.getItem("sh_session_milestones");
    var elementInteractions = localStorage.getItem("sh_element_interactions");
    
    // Get UTMs first from localStorage (from impression time)
    var storedUtmStr = localStorage.getItem("splithub_utm_params");
    var storedUtm = {};
    try {
      if (storedUtmStr) {
        storedUtm = JSON.parse(storedUtmStr);
      }
    } catch (e) {
      sh_logger.warn("Failed to parse stored UTM params");
    }
    
    // Then check current UTMs on the page (might be different from impression)
    var currentUtm = sh_getUTMParameters();
    
    // Merge the two, giving priority to stored values
    var utm = { ...currentUtm, ...storedUtm };

    sh_logger.info(`Conversion requested for website: ${website_id || 'unknown'}`);

    // Check if we have the required data
    if (!variantId) {
      sh_logger.warn(`Conversion failed: Missing variant ID`);
      return;
    }
    
    // Check if we already sent a conversion for this session
    // Use variant_id as the key since that's all we need now
    var conversionKey = variantId;
    var conversionSent = localStorage.getItem("splithub_conversion_sent_" + conversionKey);
    if (conversionSent) {
      sh_logger.info(`Conversion already sent for variant: ${variantId}`);
      return;
    }

    // Calculate time since impression
    let timeSinceImpression = null;
    if (impressionTime) {
      try {
        // Validate that impression time is a number
        const impressionTimestamp = parseInt(impressionTime, 10);
        if (isNaN(impressionTimestamp)) {
          sh_logger.warn(`Invalid impression timestamp: ${impressionTime}`);
        } else {
          const impressionDate = new Date(impressionTimestamp);
          const currentDate = new Date();
          timeSinceImpression = Math.floor((currentDate.getTime() - impressionDate.getTime()) / 1000); // in seconds
          sh_logger.info(`Time since impression: ${timeSinceImpression} seconds (${Math.floor(timeSinceImpression/60)} minutes)`);
        }
      } catch (e) {
        sh_logger.warn(`Failed to calculate time since impression: ${e.message}`);
      }
    } else {
      sh_logger.info("No impression time stored in localStorage");
    }

    // Sanitize and validate numeric values with enhanced metrics
    function safeParseInt(value, defaultValue = 0) {
      if (!value || value === 'null') return defaultValue;
      try {
        var parsed = parseInt(value, 10);
        return isNaN(parsed) ? defaultValue : parsed;
      } catch (e) {
        return defaultValue;
      }
    }

    var safeMaxScroll = safeParseInt(maxScroll);
    var safeTimeOnPage = safeParseInt(timeOnPage);
    var safeClickCount = safeParseInt(clickCount);
    var safeFocusEvents = safeParseInt(focusEvents);
    var safePageViews = safeParseInt(pageViews);
    var safeMouseMovements = safeParseInt(mouseMovements);
    var safeKeyStrokes = safeParseInt(keyStrokes);
    var safePageLoadTime = safeParseInt(pageLoadTime);
    var safeViewportWidth = safeParseInt(viewportWidth);
    var safeViewportHeight = safeParseInt(viewportHeight);
    
    // Parse milestone arrays
    var parsedScrollMilestones = scrollMilestones ? scrollMilestones.split(',').map(Number) : [0,0,0,0];
    var parsedSessionMilestones = sessionMilestones ? sessionMilestones.split(',').map(Number) : [0,0,0,0];
    
    // Parse element interactions
    var parsedElementInteractions = {};
    try {
      if (elementInteractions) {
        parsedElementInteractions = JSON.parse(elementInteractions);
      }
    } catch (e) {
      sh_logger.warn("Failed to parse element interactions");
    }
    
    // Calculate engagement score based on multiple metrics
    var engagementScore = 0;
    engagementScore += Math.min(safeMaxScroll / 100, 1) * 25; // Max 25 points for scroll depth
    engagementScore += Math.min(safeTimeOnPage / 300000, 1) * 25; // Max 25 points for 5+ minutes
    engagementScore += Math.min(safeClickCount / 10, 1) * 20; // Max 20 points for 10+ clicks
    engagementScore += Math.min(safeKeyStrokes / 50, 1) * 15; // Max 15 points for 50+ keystrokes
    engagementScore += Math.min(safeMouseMovements / 500, 1) * 10; // Max 10 points for mouse activity
    engagementScore += parsedScrollMilestones.reduce((a, b) => a + b, 0) * 1.25; // 5 points for all milestones
    
    var payload = {
      website_id: website_id || window.SplithubConfig.version, // Fallback to config version
      variant_id: variantId,
      // Include test_id if available, but it's optional now
      ...(testId && { test_id: testId }),
      
      // Basic metrics (existing)
      max_scroll_depth: safeMaxScroll,
      time_on_page: safeTimeOnPage,
      impression_time: impressionTime,
      
      // Enhanced engagement metrics (new)
      click_count: safeClickCount,
      focus_events: safeFocusEvents,
      page_views: safePageViews,
      mouse_movements: safeMouseMovements,
      key_strokes: safeKeyStrokes,
      page_load_time: safePageLoadTime,
      viewport_width: safeViewportWidth,
      viewport_height: safeViewportHeight,
      engagement_score: Math.round(engagementScore * 100) / 100,
      
      // Milestone tracking (new)
      scroll_25_percent: parsedScrollMilestones[0] || 0,
      scroll_50_percent: parsedScrollMilestones[1] || 0,
      scroll_75_percent: parsedScrollMilestones[2] || 0,
      scroll_100_percent: parsedScrollMilestones[3] || 0,
      session_1_min: parsedSessionMilestones[0] || 0,
      session_5_min: parsedSessionMilestones[1] || 0,
      session_10_min: parsedSessionMilestones[2] || 0,
      session_20_min: parsedSessionMilestones[3] || 0,
      
      // Element interaction counts (new)
      button_clicks: parsedElementInteractions.button || 0,
      link_clicks: parsedElementInteractions.a || 0,
      input_interactions: parsedElementInteractions.input || 0,
      form_interactions: parsedElementInteractions.form || 0,
      
      // UTM parameters
      utm_source: utm.utm_source || null,
      utm_medium: utm.utm_medium || null,
      utm_campaign: utm.utm_campaign || null,
      utm_term: utm.utm_term || null,
      utm_content: utm.utm_content || null
    };

    sh_logger.info(`Enhanced conversion data collected:`, {
      engagement_score: payload.engagement_score,
      scroll_depth: safeMaxScroll,
      time_on_page: Math.round(safeTimeOnPage / 1000) + 's',
      interactions: safeClickCount + safeKeyStrokes + safeMouseMovements
    });

    // Mark this test/variant combination as having sent a conversion
    localStorage.setItem("splithub_conversion_sent_" + conversionKey, "true");
    sh_sendConversionData(payload);
  };

  // Enhanced logger for SplitHub with better visibility
  const sh_logger = {
    init: () => {
      console.log("%c🔄 SplitHub initializing...", "font-weight: bold; color: #4a6ee0;");
    },
    success: () => {
      console.log("%c✅ SplitHub initialized successfully", "font-weight: bold; color: #3eac5c;");
    },
    error: (message, error) => {
      console.error("%c❌ SplitHub error:", "font-weight: bold; color: #e34c4c;", message, error);
      return error;
    },
    warn: (message) => {
      console.warn("%c⚠️ SplitHub warning:", "font-weight: bold; color: #e3a74c;", message);
    },
    info: (message) => {
      console.log("%cℹ️ SplitHub:", "font-weight: bold; color: #4a6ee0;", message);
    }
  };

  (async function () {
    try {
      console.log("%c🚀 SplitHub Initializing", "background: #4a6ee0; color: white; padding: 5px; border-radius: 3px;");
      sh_logger.init();
      await sh_initializeSplitHub();
      console.log("%c✅ SplitHub Initialized", "background: #3eac5c; color: white; padding: 5px; border-radius: 3px;");
      sh_logger.success();
    } catch (error) {
      console.log("%c❌ SplitHub Error", "background: #e34c4c; color: white; padding: 5px; border-radius: 3px;", error);
      sh_logger.error("Initialization failed", error);
      handleError(error);
    }
  })();

  document.addEventListener("DOMContentLoaded", function () {
    document.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== document) {
        if (target.tagName === 'A' && window.SplithubConfig && target.href.includes(window.SplithubConfig.CLICK)) {
          if (typeof window.splithub.conversion === "function") {
            window.splithub.conversion({ website_id: window.SplithubConfig.version });
          }
          break;
        }
        target = target.parentNode;
      }
    });
  });
})();
