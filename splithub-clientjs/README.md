# SplitHub Client Library

The client-side JavaScript library for SplitHub A/B Testing Platform.

## Overview

This is a lightweight, vanilla JavaScript library that runs on your website to:
- Load and execute A/B tests
- Track impressions and conversions
- Redirect visitors to test variants
- Store visitor data in localStorage

## Features

- **Lightweight**: Minimal file size for fast loading
- **Non-blocking**: Async loading doesn't affect page performance
- **Privacy-friendly**: Anonymous visitor tracking with no PII
- **Simple integration**: Just add a snippet to your website

## Installation

Add the following snippet to your website's `<head>` section:

```html
<script>
  (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'t.id':i});
  var f=d.getElementsByTagName(s)[0],j=d.createElement(s);
  j.async=true;j.src='https://your-cdn-url/sh-full.min.js';
  f.parentNode.insertBefore(j,f);
  })(window,document,'script','_sh','YOUR_PROJECT_ID');
</script>
```

Replace:
- `your-cdn-url` with your CDN URL or API URL
- `YOUR_PROJECT_ID` with your actual project ID from the dashboard

## Usage

### Automatic Tracking

The library automatically tracks:
- Page impressions
- Time on page
- Scroll depth
- Test variant assignments

### Manual Conversion Tracking

Track custom conversion events:

```javascript
// Track a conversion
if (window.SplitHub) {
  window.SplitHub.trackConversion();
}

// Example: Track button click as conversion
document.getElementById('cta-button').addEventListener('click', function() {
  if (window.SplitHub) {
    window.SplitHub.trackConversion();
  }
});
```

## Development

### Building the Library

```bash
# Minify the library
terser sh-full.js -o sh-full.min.js --compress --mangle
```

### Files

- `sh-full.js` - Full source code
- `sh-full.min.js` - Minified production version

## How It Works

1. Script loads asynchronously on your website
2. Fetches active tests from the API
3. Checks if current page matches any test conditions
4. Applies targeting rules (geo, device, browser, etc.)
5. Assigns visitor to a variant based on traffic allocation
6. Redirects visitor to variant URL if needed
7. Tracks events and sends data to the backend

## LocalStorage Data

The library stores data in browser localStorage:

- `splithub_unique_id` - Anonymous visitor identifier
- `splithub_variant_id` - Assigned variant ID
- `splithub_page_path` - Original page path
- `splithub_tests` - Active tests cache
- `splithub_conversion_sent_[ID]` - Conversion tracking flags
- `sh_time_on_page` - Time tracking
- `sh_max_scroll_depth` - Scroll tracking

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers

## Documentation

For full documentation, see the [main README](../README.md) in the repository root.

## License

MIT - see [LICENSE](../LICENSE) for details.
