# ChronoMap changelog

## v4.0.0 · 2026-12-19

- **Design** The clock, news bar, menus, tools and city pages now share the globe’s orbital logo, colours and controls. You can pause the headlines independently.
- **World clock** Explore a rotating globe with a geodesic grid, switch to a flat map or expand either view. Zoom with two fingers and pause rotation whenever you like.
- **Cities** Compare six suggested cities at a glance. Search with or without accents, then select a saved city to centre the map.
- **Timeline** Drag the new scale, use the arrow keys to move by a minute or press Page Up and Page Down to jump an hour. Return to live time with one tap.
- **Reminders** Set a timer or a local alarm with a note. Keep ChronoMap open to receive the alert, even in a background tab.
- **Time zones** Convert a date and time between cities and time zones, then share the result. City pages include sunrise, sunset, nearby places and good times to call.
- **Meetings and Discord** Choose a meeting date and see the closest match when no hour suits everyone. Generate nine Discord timestamp formats or read a code you received.
- **Travel** See the time back home when you land and plan sleep around your trip. The jet lag calculator now accounts for the shorter way around the clock.
- **Apps and widgets** ChronoMap is on Google Play. Installed windows have a draggable news bar and an offline retry screen. The embeddable clock keeps its light and dark themes.
- **Privacy and hosting** Cloudflare Workers now serves the site. Fonts load directly from ChronoMap, and the About and Privacy pages explain sources and data use.

## v3.2.0 · Travel Tools

- **Flight time calculator** Get your local arrival time from a flight duration, or the real duration between two local times.
- **Flight route map** Plot airports and layovers on a world map and see the local time at every stop across time zones.
- **Jet lag calculator** Estimate time zones crossed, direction, recovery time and tips.
- **Clock widget** A dedicated page to embed a free live clock for any city on your website.
- **Share the map view** A shared link now also restores the exact map type, position and zoom.
- **Navigation & SEO** A nav header on every page and a keyword-focused home heading.

## v3.1.0 · Tools, Sharing & Español

- **Spanish version** The whole site is now available in Spanish at /es, with a language switch and hreflang.
- **Meeting planner** New /meeting-planner finds the best overlapping time to meet across time zones.
- **Time converter** City comparison pages now convert any time between the two cities, DST-aware.
- **Shareable links** The Share button copies a link that restores your pinned cities, the selected time, and the exact map type, position and zoom.
- **Add to calendar** Turn a planned time into a Google Calendar event or an .ics download.
- **Clock widget** Embed a free live clock for any city on your website (/clock-widget).
- **Daylight-saving info** City pages now show the next clock change.
- **Faster & navigable** The heavy map loads lazily for a quicker first paint, and a nav header was added to every page.

## v3.0.1 · Globe Centering Fix

- **City Centering** Selecting or searching a city in 3D Globe mode now rotates the globe until the location is perfectly centered. Previously the animation stopped halfway and never finished. The 2D map centering benefits from the same fix.

## v3.0.0 · Geopolitical Update

- **Naming Update** Renamed 'Israel' to "Occupied territories" across the map and tooltips to reflect the requested geopolitical terminology.

## v2.9.9 · Marker Deduplication

- **Double Tooltip Fix** Implemented a deduplication check to prevent multiple markers from being added to the same location.
- **Event Handling** Refined the map interaction logic to prevent overlapping click events from triggering multiple location additions.

## v2.9.8 · Globe Visibility Fix

- **Occlusion Culling** Implemented a visibility check for cities and markers on the 3D globe. Points on the back hemisphere are now correctly hidden and non-interactive.
- **Improved Interaction** Fixed an issue where cities on the far side of the globe could still be hovered and selected.

## v2.9.7 · Enhanced Controls Visibility

- **Arrow Visibility** Significantly increased the visibility of the time-shift arrows by adding a persistent background and a stronger border.
- **Improved Contrast** Refined the color palette for these controls to ensure they are easily identifiable against the map.

## v2.9.6 · Visibility & Theme Fix

- **Button Visibility** Fixed an issue where the "Live" button text was too dark to read. It now uses a high-contrast blue with a subtle glow.
- **Theme Definition** Properly defined the primary color in the global CSS to ensure consistent rendering across all components.

## v2.9.5 · UI Polish

- **Arrow Styling** Added a subtle persistent border to the time-shift arrows for better definition.
- **Hover Feedback** Refined the hover state to be more distinct against the new persistent border.

## v2.9.4 · Control Bar Consolidation

- **Unified Controls** Integrated the "Back to Present" (Live) button directly into the central control bar.
- **Improved Accessibility** All temporal controls (Play/Pause, Calendar, and Return to Live) are now grouped together in a single, centered floating bar.
- **Visual Balance** Restored the clean, centered look of the footer by consolidating the right-side action into the main control group.

## v2.9.3 · Header Centering Fix

- **Clock Centering** Removed the secondary "Present" button from the header that was causing the main clock to shift off-center.
- **Visual Symmetry** Restored perfect horizontal centering for the central time display.

## v2.9.2 · Layout Restoration

- **Footer Layout Fix** Restored the balanced 3-column layout in the footer.
- **Back to Present** Returned the "Back to Present" button to the right side of the footer for better accessibility and visual balance.
- **Always Visible** The button is now always visible in the footer (disabled when already in live mode) to maintain UI consistency.

## v2.9.1 · UI Accessibility Fix

- **Present Button Relocation** Moved the "Back to Present" button from the footer to the central header for better visibility.
- **Dynamic Visibility** The button now only appears when you are viewing past or future time, providing a clear way to return to live mode.

## v2.9.0 · Time Sync & Accuracy Fix

- **Real-time Hover Sync** Fixed an issue where the hover tooltip time would become stale. It now updates every second to stay perfectly synchronized with the global clock.
- **Closure Fix** Resolved a technical debt where map event handlers were using outdated time data due to stale closures.

## v2.8.9 · Globe Visual Refinement

- **Monochrome Hover** Updated the 3D Globe hover effect to use a transparent white highlight, matching the aesthetic of the 2D map mode.
- **Subtle Interaction** Refined the highlight intensity for a more professional and integrated look.

## v2.8.8 · 3D Globe Enhancements

- **Interactive Globe** Added a hover effect to the 3D Globe view, highlighting countries as you move your cursor over them.
- **Refined Transparency** Adjusted the globe's country colors to be more transparent, creating a more sophisticated and layered visual effect.
- **Visual Feedback** Hovered countries now feature a subtle blue highlight and border for better geographic context.

## v2.8.7 · Button Visibility Fix

- **High-Visibility Buttons** Fixed an issue where copy buttons were too dark. They now use a clear zinc-based theme for maximum legibility.
- **Enhanced Contrast** Improved the contrast of all interactive elements in the Discord Generator modal.

## v2.8.6 · Discord Generator UX

- **Improved Copy Flow** Replaced raw code display with a dedicated "Copy" button in the Discord Timestamp Generator.
- **Visual Feedback** Added a clear "Copied" state with color changes to confirm successful clipboard actions.

## v2.8.5 · Tooltip Border Refinement

- **Enhanced Borders** Restored and refined borders for all map tooltips and pinned labels to ensure they stand out clearly against the dark background.
- **Improved Legibility** Increased the contrast of tooltip borders for better definition in both 2D and 3D views.

## v2.8.4 · Sidebar UI Refinement

- **Finer Card Borders** Reduced the thickness and intensity of pinned location card borders in the sidebar for a cleaner look.
- **Persistent Blue Pin** Pinned locations now always display their blue pin icon, ensuring you can immediately identify them without hovering.
- **Optimized Visual Hierarchy** Adjusted colors and opacity to ensure the most important information stands out without overwhelming the interface.

## v2.8.3 · UI Refinement & Abbreviations

- **Smart Abbreviations** Tooltips now use abbreviations for long names (e.g., "USA" instead of "United States of America") to ensure clean layout.
- **Subtle Pinned Markers** Refined the visual style of pinned locations with thinner borders and softer colors to reduce visual noise.
- **Blue Pin Head** Restored the classic blue pin head for pinned locations for better consistency.

## v2.8.2 · Interactive Hover Tooltips

- **Dynamic Tooltips** Added real-time hover tooltips that show the location name and local time as you move your cursor across the map or globe.
- **Globe Interaction** Enhanced the 3D globe with coordinate-aware hovering, allowing you to preview times before pinning a location.
- **City Previews** Hovering over major city markers now displays their specific local time and name.

## v2.8.1 · Timezone Accuracy Improvement

- **Accurate Timezones** Integrated tz-lookup to ensure correct local time based on precise coordinates, respecting political boundaries.
- **Fixed Spain Time** Resolved the issue where different times were shown across the Spanish peninsula; now correctly reflects a single timezone for the region.
- **Robust Lookup** Improved city and map-click handling to prioritize official timezone data over longitude-based estimations.

## v2.8.0 · Layer Visibility Fix

- **Fixed Ghosting** Resolved an issue where the 2D map remained visible on top of the 3D globe when switching modes.
- **Improved Cleanup** Enhanced the rendering pipeline to properly clear SVG layers when transitioning to high-performance Canvas rendering.

## v2.7.9 · Pinch-to-Zoom Refinement

- **Improved Touch Detection** Refined the interaction filters to ensure two-finger gestures are always prioritized for zooming on the 3D globe.
- **Fluid Zooming** Optimized the zoom behavior for smoother transitions when pinching in and out on mobile devices.

## v2.7.8 · High-Performance Globe

- **Canvas Rendering** Switched 3D globe rendering to HTML5 Canvas for ultra-smooth rotation and zoom on mobile devices.
- **Tooltip Fix** Corrected an issue where tooltips showed the capital city instead of the searched/selected city.
- **Optimized Transitions** Improved the centering animation for better responsiveness.

## v2.7.7 · 3D Globe Smoothness

- **Spherical Centering** Implemented geoInterpolate for the 3D globe, ensuring the camera follows the shortest path on the sphere when centering on a city.
- **Optimized Rendering** Adjusted projection precision to improve frame rates during zoom and rotation gestures.
- **Snappier Transitions** Reduced animation duration for a more responsive feel when switching locations.

## v2.7.6 · Mobile Zoom Optimization

- **Real-time Zoom** Fixed an issue where pinch-to-zoom on mobile only updated after releasing. Now it scales smoothly in real-time.
- **Performance** Optimized map rendering pipeline for better responsiveness during gestures.

## v2.7.5 · Marker Label Improvements

- **Country Labels** Replaced the generic "Local" label with the actual country name in map markers when no specific city is selected.
- **Data Consistency** Improved location metadata to better track country information across the app.

## v2.7.4 · Map Label Refinement

- **Smart Labels** Removed automatic "nearest city" labeling.
- **Country Detection** Now displays the country name when clicking on a point without a registered city.
- **City Selection** City names are now only shown when explicitly selecting a city marker or searching for one.

## v2.7.3 · Layering & Z-Index Fixes

- **Layering** Fixed an issue where the news ticker appeared on top of modals.
- **Z-Index** Adjusted stacking order to ensure popups and search results always stay on top.

## v2.7.2 · Mobile UI Optimization

- **News Feed** Hidden "Geopolitical Feed" text on mobile to maximize space for news headlines.
- **Responsive Design** Improved ticker layout for small screens.

## v2.7.1 · Vercel Deployment Fixes

- **Serverless Functions** Added Vercel-native API support to ensure backend routes work in production.
- **Routing** Implemented vercel.json for correct SPA and API routing.
- **Error Handling** Improved detection of non-JSON responses to provide better debugging info.

## v2.7.0 · Security & Backend Architecture

- **Full-Stack Transition** Migrated to an Express.js backend to secure API keys.
- **Server-Side News Fetching** The Gemini API is now called from the server, preventing API key exposure in the browser.
- **Enhanced Security** Removed all client-side references to sensitive environment variables.

## v2.6.4 · Deployment Compatibility

- **Vercel Support** Updated API key handling to support standard Vite environment variables (VITE_ prefix).
- **Error Messaging** Improved guidance when API keys are missing in production environments.

## v2.6.3 · Stability & Style Fixes

- **News Feed Reliability** Improved API error handling and added fallback mechanisms for the geopolitical feed.
- **Scrollbar Styling** Implemented custom, subtle scrollbars for the location sidebar to match the app aesthetic.

## v2.6.2 · Visual Identity & Map Precision

- **New Animated Logo** Replaced the static logo with a custom-designed, animated SVG representing time and space.
- **Fixed Zoom Scaling** Map tooltips and markers now maintain a constant visual size during zoom operations for better clarity.

## v2.6.1 · News Feed & UI Polish

- **News Feed Optimization** Adjusted scrolling speed and added pause on hover for better readability.
- **UI Layout Fixes** Resolved header overlap issues with the news ticker.
- **Visual Improvements** Restored original branding colors to the Share Timestamp button and improved modal close button visibility.
- **Security Audit** Verified API key safety and removed legacy caching mechanisms.

## v2.5.1 · Globe Interaction & Animation Fixes

- **Globe Centering Fix** Resolved a critical bug causing the 3D globe animation to get stuck midway.
- **Smooth 3D Zoom** Eliminated the visual "jump" when using the zoom buttons in 3D globe mode.
- **Reliable Mobile Centering** Fixed map centering on mobile devices and implemented shortest-path rotation for the globe.

## v2.5.0 · Interaction & Animation

- **Auto-Centering** The map now automatically animates to center on newly added locations.
- **Mobile Zoom Fix** Resolved a bug that prevented pinch-to-zoom on touch devices.
- **Smoother Transitions** Improved animation handling to prevent errors during user interaction.

## v2.4.0 · Full English Localization

- **App-wide Translation** The entire application UI, including all text, labels, and metadata, has been translated to English.
- **Locale Formatting** Date and time formats now consistently use the `en-US` locale.

## v2.3.3 · Visual & Render Fixes

- **Dynamic Stroke Width** Fixed bug where 2D map borders became too thick on zoom.
- **Tooltip Z-Index** Corrected render order to ensure location tooltips always appear above the map.

## v2.3.2 · Mobile Experience

- **Mobile Sidebar** You can now hide the location list on mobile to interact with the full map.
- **New Logo** Updated the application's branding image.

## v2.3.1 · 3D Visual Fix

- **Coastlines** Fixed a bug that hid coastlines in 3D Globe mode.

## v2.3.0 · 3D Globe Update

- **3D Zoom** You can now zoom in and out in 3D Globe view.
- **Visual Details** Added borders and coastlines to the 3D view.
- **Style Refinement** Restored the classic dark aesthetic for the 2D map.
