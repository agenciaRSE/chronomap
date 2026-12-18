
import React, { useEffect, useLayoutEffect, useRef, useState, useMemo } from 'react';
import { drawGrid, drawOrbit } from '../src/lib/globeGrid';
import * as d3 from 'd3';
import * as topojson from 'topojson-client';
import { MAJOR_CITIES } from '../constants';
import { SavedLocation, MapClickEvent } from '../types';
import { formatInTimeZone } from 'date-fns-tz';
import tzlookup from 'tz-lookup';
import { Plus, Minus, Maximize, Minimize, RotateCcw, Globe, Map as MapIcon, Play, Pause } from 'lucide-react';
import { t } from '../src/lib/i18n';
import { localizePlace } from '../src/lib/placeNames';

const HOME: [number, number, number] = [90, -20, 0];
const baseRadius = (width: number, height: number) => Math.min(width * .473, height * .47);

function insideGlobe(projection: d3.GeoProjection, x: number, y: number) {
  const [cx, cy] = projection.translate();
  return Math.hypot(x - cx, y - cy) <= projection.scale();
}

// Shareable camera state: map type (globe vs 2D), globe rotation + zoom, and the
// 2D pan/zoom transform.
export interface MapView {
  g: boolean;
  r: [number, number, number];
  z: number;
  t: [number, number, number]; // [x, y, k]
}

interface MapChartProps {
  currentTime: Date;
  onMapClick: (data: MapClickEvent) => void;
  locations: SavedLocation[];
  centerTarget: [number, number] | null;
  onCenterComplete: () => void;
  initialView?: MapView | null;
  onViewChange?: (v: MapView) => void;
}

export const MapChart: React.FC<MapChartProps> = ({ currentTime, onMapClick, locations, centerTarget, onCenterComplete, initialView, onViewChange }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapGroupRef = useRef<SVGGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const currentTimeRef = useRef(currentTime);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  
  const [mapData, setMapData] = useState<{ features: any[], borders: any, coast: any } | null>(null);
  const [mapError, setMapError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [dimensions, setDimensions] = useState({ width: 960, height: 500 });
  
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [expanded]);

  const [isGlobe, setIsGlobe] = useState(() => initialView?.g ?? true);
  // Slow globe spin that keeps going while the user interacts. Off for shared links (exact camera),
  // reduced-motion users, and anyone who paused it before (remembered per browser).
  const [autoRotate, setAutoRotate] = useState(() => {
    if (initialView || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try { return localStorage.getItem('chronomap.globeSpin') !== 'off'; } catch { return true; }
  });
  const toggleAutoRotate = () => setAutoRotate(on => {
    try { localStorage.setItem('chronomap.globeSpin', on ? 'off' : 'on'); } catch { /* storage blocked */ }
    return !on;
  });
  // The centering tween sets absolute rotations; spinning on top of it would make it jitter.
  const orbitPhase = useRef(.1);
  const centeringRef = useRef(false);
  const [hoveredInfo, setHoveredInfo] = useState<{
    x: number;
    y: number;
    name: string;
    time: string;
    lat?: number;
    lng?: number;
    timezone?: string;
  } | null>(null);
  const [hoveredCountry, setHoveredCountry] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState<[number, number, number]>(() => initialView?.r ?? HOME);
  const [globeZoom, setGlobeZoom] = useState(() => initialView?.z ?? 1);
  const [mapTransform, setMapTransform] = useState(() =>
    initialView ? d3.zoomIdentity.translate(initialView.t[0], initialView.t[1]).scale(initialView.t[2]) : d3.zoomIdentity
  );


  const rotationRef = useRef(rotation);
  const globeZoomRef = useRef(globeZoom);
  const inertiaRef = useRef<number | null>(null);
  const behaviorModeRef = useRef(isGlobe);
  const velocityRef = useRef<[number, number]>([0, 0]);


  useEffect(() => {
    rotationRef.current = rotation;
    globeZoomRef.current = globeZoom;
  }, [rotation, globeZoom]);

  // Report the current camera state up so App can put it in a share link.
  useEffect(() => {
    onViewChange?.({ g: isGlobe, r: rotation, z: globeZoom, t: [mapTransform.x, mapTransform.y, mapTransform.k] });
  }, [isGlobe, rotation, globeZoom, mapTransform, onViewChange]);

  useEffect(() => {
    if (!isGlobe || !autoRotate || !mapData) return;
    const DEG_PER_SEC = 2.0;
    let last = performance.now();
    let frame = requestAnimationFrame(function spin(now) {
      // Limit idle work on high-refresh displays. Gestures still run at full rate.
      if (now - last < 32) {
        frame = requestAnimationFrame(spin);
        return;
      }
      const dt = Math.min(now - last, 100); // clamp so a backgrounded tab doesn't jump
      last = now;
      orbitPhase.current = (orbitPhase.current + dt * Math.PI / 8000) % (2 * Math.PI);
      if (!centeringRef.current) setRotation(r => [r[0] + (DEG_PER_SEC * dt) / 1000, r[1], r[2]]);
      frame = requestAnimationFrame(spin);
    });
    return () => cancelAnimationFrame(frame);
  }, [isGlobe, autoRotate, mapData]);

  useEffect(() => {
    return () => {
      if (inertiaRef.current) {
        cancelAnimationFrame(inertiaRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // Self-hosted (was jsdelivr) to drop the third-party runtime dependency.
    fetch('/countries-110m.json', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Map data responded ${response.status}`);
        return response.json();
      })
      .then(data => {
        const features = (topojson.feature(data, data.objects.countries) as any).features;
        const borders = topojson.mesh(data, data.objects.countries, (a, b) => a !== b);
        const coast = topojson.mesh(data, data.objects.countries, (a, b) => a === b);
        setMapData({ features, borders, coast });
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          console.error('Failed to load map data', err);
          setMapError(true);
        }
      });

    const handleResize = () => {
      if (containerRef.current) {
        const { clientWidth: width, clientHeight: height } = containerRef.current;
        setDimensions(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
      }
    };

    const observer = new ResizeObserver(handleResize);
    if (containerRef.current) observer.observe(containerRef.current);
    handleResize();

    return () => {
      controller.abort();
      observer.disconnect();
    };
  }, [attempt]);

  const projection = useMemo(() => {
    const { width, height } = dimensions;
    
    if (isGlobe) {
      const baseScale = baseRadius(width, height);
      return d3.geoOrthographic()
        .scale(baseScale * globeZoom)
        .translate([width / 2, height / 2])
        .rotate(rotation)
        .precision(0.5) // Reduced precision for better performance
        .clipAngle(90);
    } else {
      return d3.geoEquirectangular()
        .fitSize([width, height], mapData ? { type: "FeatureCollection", features: mapData.features } : { type: "Sphere" })
        .translate([width / 2, height / 2 + (height * 0.05)]);
    }
  }, [dimensions, mapData, isGlobe, rotation, globeZoom]);

  const pathGenerator = useMemo(() => d3.geoPath().projection(projection), [projection]);

  // --- Canvas Rendering for Globe ---
  useLayoutEffect(() => {
    if (!isGlobe || !canvasRef.current || !mapData || !dimensions.width) return;
    
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return;

    const { width, height } = dimensions;
    const canvasPath = d3.geoPath(projection, context);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    const [x, y] = projection.translate();
    const radius = projection.scale();
    const surface = context.createRadialGradient(x, y, 0, x, y, radius);
    surface.addColorStop(0, '#020407');
    surface.addColorStop(.8, '#070b11');
    surface.addColorStop(.97, '#0f1723');
    surface.addColorStop(1, '#1e293a');
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fillStyle = surface;
    context.fill();
    context.strokeStyle = 'rgba(190,210,239,.58)';
    context.lineWidth = .85;
    context.stroke();

    drawGrid(context, projection);
    if (hoveredCountry) {
      const feature = mapData.features.find(f => f.properties?.name === hoveredCountry);
      if (feature) {
        context.beginPath();
        canvasPath(feature);
        context.fillStyle = 'rgba(166,207,255,.16)';
        context.fill();
        context.strokeStyle = '#b7d7ff';
        context.lineWidth = 1;
        context.stroke();
      }
    }

    context.beginPath();
    canvasPath(mapData.borders);
    context.strokeStyle = 'rgba(170,192,226,.36)';
    context.lineWidth = .65;
    context.stroke();
    context.beginPath();
    canvasPath(mapData.coast);
    context.strokeStyle = 'rgba(223,234,255,.92)';
    context.lineWidth = .95;
    context.stroke();
    if (globeZoom <= 1.4) drawOrbit(context, projection, orbitPhase.current);

  }, [isGlobe, projection, mapData, dimensions, hoveredCountry, globeZoom]);



  // --- Centering Animation ---
  useEffect(() => {
    if (!isGlobe || !centerTarget || !svgRef.current || !zoomBehaviorRef.current) return;

    const [lng, lat] = centerTarget;
    const svg = d3.select(svgRef.current);
    const zoom = zoomBehaviorRef.current;

    svg.interrupt("centering").interrupt("resetting");
    if (inertiaRef.current) {
        cancelAnimationFrame(inertiaRef.current);
        inertiaRef.current = null;
    }

    const p1: [number, number] = [-rotationRef.current[0], -rotationRef.current[1]];
    const p2: [number, number] = [lng, lat];
    const interpolator = d3.geoInterpolate(p1, p2);
    
    const currentTransform = d3.zoomTransform(svg.node() as Element);
    zoom.transform(svg, currentTransform);

    svg.transition("centering")
        .duration(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1000)
        .ease(d3.easeCubicOut)
        .tween('rotate', () => t => {
            const [l, a] = interpolator(t);
            setRotation([-l, -a, rotationRef.current[2]]);
        })
        .on('start', () => { centeringRef.current = true; })
        .on('end', () => { centeringRef.current = false; onCenterComplete(); })
        .on('interrupt', () => { centeringRef.current = false; onCenterComplete(); });

  }, [centerTarget, onCenterComplete, isGlobe]);

  useEffect(() => {
    if (isGlobe || !centerTarget || !svgRef.current) return;

    const [lng, lat] = centerTarget;
    const svg = d3.select(svgRef.current);

    if (zoomBehaviorRef.current && projection.invert) {
        const [tx, ty] = projection([lng, lat]) as [number, number];
        const zoom = zoomBehaviorRef.current;
        svg.transition("centering")
            .duration(750)
            .ease(d3.easeCubicOut)
            .call(transition => zoom.translateTo(transition, tx, ty))
            .on('end', onCenterComplete)
            .on('interrupt', onCenterComplete);
    } else {
        onCenterComplete();
    }
  }, [centerTarget, onCenterComplete, isGlobe, projection]);


  // Narrow the hit test before checking spherical polygons on every spin tick.
  const countries = useMemo(() => mapData?.features.map(feature => ({
    feature, bounds: d3.geoBounds(feature),
  })), [mapData]);

  const findCountryAt = (lng: number, lat: number) => {
    const country = countries?.find(({ feature, bounds: [[west, south], [east, north]] }) =>
      lat >= south && lat <= north &&
      (west <= east ? lng >= west && lng <= east : lng >= west || lng <= east) &&
      d3.geoContains(feature, [lng, lat]));
    return country?.feature.properties?.name;
  };

  const shortenName = (name: string) => {
    const mapping: Record<string, string> = {
      "Israel": "Occupied territories",
      "United States of America": "USA",
      "United Kingdom": "UK",
      "Russian Federation": "Russia",
      "United Arab Emirates": "UAE",
      "Democratic Republic of the Congo": "DR Congo",
      "Central African Republic": "CAR",
      "Dominican Republic": "Dom. Rep.",
      "Equatorial Guinea": "Eq. Guinea",
      "Papua New Guinea": "PNG",
      "Solomon Islands": "Solomon Is.",
      "Marshall Islands": "Marshall Is.",
      "Federated States of Micronesia": "Micronesia",
      "Saint Vincent and the Grenadines": "St. Vincent",
      "Trinidad and Tobago": "Trinidad",
      "Antigua and Barbuda": "Antigua",
      "Saint Kitts and Nevis": "St. Kitts",
      "Bosnia and Herzegovina": "Bosnia",
      "North Macedonia": "N. Macedonia",
      "Czech Republic": "Czechia",
    };
    return mapping[name] || name;
  };

  const getTimeAt = React.useCallback((lat: number, lng: number, timezone?: string) => {
    let tz = timezone;
    const time = currentTimeRef.current;
    if (!tz) {
      try {
        tz = tzlookup(lat, lng);
      } catch (e) {
        const offset = lng / 15;
        const shifted = new Date(time.getTime() + (offset * 3600 * 1000));
        return formatInTimeZone(shifted, 'UTC', 'HH:mm');
      }
    }
    return formatInTimeZone(time, tz, 'HH:mm');
  }, []);

  // Update hovered info time when currentTime changes
  useEffect(() => {
    if (hoveredInfo && hoveredInfo.lat !== undefined && hoveredInfo.lng !== undefined) {
      setHoveredInfo(prev => prev ? {
        ...prev,
        time: getTimeAt(prev.lat!, prev.lng!, prev.timezone)
      } : null);
    }
  }, [currentTime, getTimeAt]);

  // Last cursor position over the globe, so the tooltip can follow the spin without mouse moves.
  const globePointerRef = useRef<{ x: number; y: number; clientX: number; clientY: number } | null>(null);

  const hoverGlobeAt = (proj: d3.GeoProjection, p: { x: number; y: number; clientX: number; clientY: number }) => {
    const coords = insideGlobe(proj, p.x, p.y) && proj.invert?.([p.x, p.y]);
    if (coords) {
      const [lng, lat] = coords;
      if (isFinite(lng) && isFinite(lat)) {
        const country = findCountryAt(lng, lat);
        if (country) {
          const finalCountry = country === "Israel" ? "Occupied territories" : country;
          setHoveredInfo({ x: p.clientX, y: p.clientY, name: shortenName(finalCountry), time: getTimeAt(lat, lng), lat, lng });
          setHoveredCountry(country);
          return;
        }
      }
    }
    setHoveredInfo(null);
    setHoveredCountry(null);
  };

  // The globe turns under a still cursor (auto-spin, inertia, centering): re-test what's under it.
  useEffect(() => {
    const p = globePointerRef.current;
    if (!isGlobe || !p) return;
    // A city marker under the cursor owns the tooltip (its own handlers set it).
    const el = document.elementFromPoint(p.clientX, p.clientY);
    if (el?.tagName === 'circle' && el.classList.contains('cursor-pointer')) return;
    hoverGlobeAt(projection, p);
  }, [projection]);

  // --- Interaction Handling ---
  useEffect(() => {
    if (!svgRef.current || !mapGroupRef.current) return;

    const svg = d3.select(svgRef.current);
    const g = d3.select(mapGroupRef.current);
    
    // Only a map type switch cancels centering: this effect also re-runs on resize,
    // which on phones fires mid-animation when the keyboard or URL bar moves.
    if (behaviorModeRef.current !== isGlobe) {
      behaviorModeRef.current = isGlobe;
      svg.interrupt("centering").interrupt("resetting");
    }
    svg.on(".zoom", null);
    svg.on(".drag", null).on(".globe", null);
    globePointerRef.current = null;
    setHoveredInfo(null);
    setHoveredCountry(null);
    
    if (inertiaRef.current) {
      cancelAnimationFrame(inertiaRef.current);
      inertiaRef.current = null;
    }

    if (isGlobe) {
      g.attr("transform", null);
      let totalMovement = 0;
      let pinched = false; // a second finger turned this touch into a pinch: no click or inertia on release
      const { width, height } = dimensions;
      const baseScale = baseRadius(width, height);

      const drag = d3.drag<SVGSVGElement, unknown>()
        .filter((event) => {
           // Only allow single-touch for drag (rotation)
           if (event.touches) return event.touches.length === 1;
           return !event.button; 
        })
        .on("start", (event) => {
          svg.interrupt("centering").interrupt("resetting");
          if (inertiaRef.current) {
            cancelAnimationFrame(inertiaRef.current);
            inertiaRef.current = null;
          }
          velocityRef.current = [0, 0];
          totalMovement = 0;
          pinched = false;
          svg.style("cursor", "grabbing");
        })
        .on("drag", (event) => {
          totalMovement += Math.hypot(event.dx, event.dy);
          const currentScale = baseScale * globeZoomRef.current;
          const sensitivity = 80 / currentScale;
          const dx = event.dx * sensitivity;
          const dy = event.dy * sensitivity;
          velocityRef.current = [dx, dy];
          setRotation(prevRotation => {
              let newLon = prevRotation[0] + dx;
              let newLat = prevRotation[1] - dy;
              newLat = Math.max(-90, Math.min(90, newLat));
              return [newLon, newLat, prevRotation[2]];
          });
        })
        .on("end", (event) => {
          svg.style("cursor", "crosshair");
          if (pinched) return;
          if (Math.hypot(...velocityRef.current) > 0.1) {
            const inertiaLoop = () => {
              const decay = 0.95;
              let [vx, vy] = velocityRef.current;
              if (Math.abs(vx) < 0.01 && Math.abs(vy) < 0.01) {
                inertiaRef.current = null;
                return;
              }
              vx *= decay;
              vy *= decay;
              velocityRef.current = [vx, vy];
              setRotation(prevRotation => {
                let newLon = prevRotation[0] + vx;
                let newLat = prevRotation[1] - vy;
                newLat = Math.max(-90, Math.min(90, newLat));
                return [newLon, newLat, prevRotation[2]];
              });
              inertiaRef.current = requestAnimationFrame(inertiaLoop);
            };
            inertiaRef.current = requestAnimationFrame(inertiaLoop);
          }
          if (totalMovement < 10) {
             let clientX, clientY;
             if (event.sourceEvent.type === 'touchend') {
                const touch = event.sourceEvent.changedTouches[0];
                if (touch) { clientX = touch.clientX; clientY = touch.clientY; }
             } else {
                clientX = event.sourceEvent.clientX;
                clientY = event.sourceEvent.clientY;
             }
             if (clientX === undefined || clientY === undefined) return;

             // Check if the click was on a marker to avoid double trigger
             const target = event.sourceEvent.target as Element;
             if (target && target.tagName === 'circle' && target.classList.contains('cursor-pointer')) {
                return;
             }

             const rect = containerRef.current?.getBoundingClientRect();
             if (!rect) return;
             const relX = clientX - rect.left;
             const relY = clientY - rect.top;
             if (Math.hypot(relX - width / 2, relY - height / 2) > baseScale * globeZoomRef.current) return; // click off the globe
             const tempProjection = d3.geoOrthographic().scale(baseScale * globeZoomRef.current).translate([width / 2, height / 2]).rotate(rotationRef.current).clipAngle(90);
             const coords = tempProjection.invert?.([relX, relY]);
             if (coords) {
               const [lng, lat] = coords;
               if (isFinite(lng) && isFinite(lat)) {
                 const country = findCountryAt(lng, lat);
                 const finalCountry = country === "Israel" ? "Occupied territories" : country;
                 onMapClick({ x: clientX, y: clientY, lat, lng, country: finalCountry });
               }
             }
          }
        });
      
      const zoom = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.5, 8])
        .filter((event) => {
          // Allow wheel and multi-touch zoom
          if (event.type === 'wheel') return true;
          if (event.touches && event.touches.length > 1) return true;
          // Don't allow single-touch zoom (panning) on globe
          return false;
        })
        // sourceEvent is null for programmatic zooms: only a user gesture cancels centering.
        .on("start", (event) => {
          if (!event.sourceEvent) return;
          svg.interrupt("centering").interrupt("resetting");
          if (event.sourceEvent.touches) pinched = true;
        })
        .on("zoom", (event) => {
          setGlobeZoom(event.transform.k);
        });

      // Zoom before drag: phones deliver the two fingers as separate touchstarts, so the
      // first finger starts a drag, and d3-drag stops every later touchmove from reaching
      // a zoom registered after it. The pinch then only applied on release, or never.
      svg.call(zoom).on("dblclick.zoom", null);
      svg.call(drag).style("cursor", "crosshair");
      svg.call(zoom.transform, d3.zoomIdentity.scale(globeZoomRef.current));
      zoomBehaviorRef.current = zoom;

      svg.on("mousemove.globe", (event) => {
        const [x, y] = d3.pointer(event);
        globePointerRef.current = { x, y, clientX: event.clientX, clientY: event.clientY };
        const tempProjection = d3.geoOrthographic()
          .scale(baseScale * globeZoomRef.current)
          .translate([width / 2, height / 2])
          .rotate(rotationRef.current)
          .clipAngle(90);
        hoverGlobeAt(tempProjection, globePointerRef.current);
      }).on("mouseleave.globe", () => {
        globePointerRef.current = null;
        setHoveredInfo(null);
        setHoveredCountry(null);
      });

    } else { // 2D Map Logic
      const handle2DZoom = (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        setMapTransform(event.transform);
        setZoomLevel(event.transform.k);
      };

      const zoom = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([1, 12])
        .translateExtent([[-100, -100], [dimensions.width + 100, dimensions.height + 100]])
        .on("start", (event) => { if (event.sourceEvent) svg.interrupt("centering").interrupt("resetting"); })
        .on("zoom", handle2DZoom);

      zoomBehaviorRef.current = zoom;
      svg.call(zoom).on("dblclick.zoom", null);
      svg.style("cursor", "move");
      svg.call(zoom.transform, mapTransform);
    }

  }, [isGlobe, dimensions, onMapClick, mapData]);
  
  useLayoutEffect(() => {
    if (isGlobe || !mapData || !mapGroupRef.current) return;

    const group = d3.select(mapGroupRef.current);
    const staticGroup = group.select<SVGGElement>(".static-map-layer");
    if (staticGroup.empty()) return;

    const fill = "#09090b"; 
    const hoverFill = "#18181b";
    const stroke = "#738096";

    staticGroup.selectAll("path.country")
      .data(mapData.features)
      .join("path")
      .attr("class", "country")
      .attr("d", pathGenerator as any)
      .attr("fill", fill)
      .attr("stroke", stroke) 
      .style("pointer-events", "auto")
      .style("cursor", "crosshair")
      .on("click", (event, d: any) => {
         const [x, y] = d3.pointer(event, mapGroupRef.current);
         const coords = projection.invert?.([x, y]);
         if (coords) {
           const [lng, lat] = coords;
           onMapClick({ 
             x: event.clientX, 
             y: event.clientY, 
             lat, 
             lng, 
             country: d.properties?.name === "Israel" ? "Occupied territories" : d.properties?.name 
           });
         }
      })
      .on("mouseenter", function() { d3.select(this).attr("fill", hoverFill); })
      .on("mousemove", (event, d: any) => {
          const [x, y] = d3.pointer(event, mapGroupRef.current);
          const coords = projection.invert?.([x, y]);
          if (coords) {
            const [lng, lat] = coords;
            const time = getTimeAt(lat, lng);
            setHoveredInfo({
              x: event.clientX,
              y: event.clientY,
              name: shortenName(d.properties?.name === "Israel" ? "Occupied territories" : (d.properties?.name || "Unknown")),
              time,
              lat,
              lng
            });
          }
      })
      .on("mouseleave", function() { 
        d3.select(this).attr("fill", fill);
        setHoveredInfo(null);
      });
      
    d3.select(mapGroupRef.current).selectAll("path.country").attr("vector-effect", "non-scaling-stroke").attr("stroke-width", 0.75);

  }, [mapData, pathGenerator, projection, onMapClick, isGlobe]);

  // --- Control Handlers ---
  const handleZoomIn = () => {
    if (svgRef.current && zoomBehaviorRef.current) {
      const zoom = zoomBehaviorRef.current;
      d3.select(svgRef.current!).transition().duration(isGlobe ? 250 : 300).call(transition => zoom.scaleBy(transition, 1.5));
    }
  };

  const handleZoomOut = () => {
    if (svgRef.current && zoomBehaviorRef.current) {
      const zoom = zoomBehaviorRef.current;
      d3.select(svgRef.current!).transition().duration(isGlobe ? 250 : 300).call(transition => zoom.scaleBy(transition, 0.66));
    }
  };

  const handleResetView = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    const svg = d3.select(svgRef.current!);
    const zoom = zoomBehaviorRef.current;
    svg.interrupt("centering").interrupt("resetting");
  
    if (isGlobe) {
      if (inertiaRef.current) {
        cancelAnimationFrame(inertiaRef.current);
        inertiaRef.current = null;
      }
      const [lon, lat, roll] = rotationRef.current;
      const delta = (lon - HOME[0]) % 360;
      const start = HOME[0] + (delta > 180 ? delta - 360 : delta < -180 ? delta + 360 : delta);
      const interpolate = d3.interpolate([start, lat, roll], HOME);
      svg.transition("resetting").duration(750).ease(d3.easeCubicOut)
        .call(transition => zoom.transform(transition, d3.zoomIdentity))
        .tween('rotate', () => t => setRotation([...interpolate(t)] as [number, number, number]))
        .on('start', () => { centeringRef.current = true; })
        .on('end interrupt cancel', () => { centeringRef.current = false; });
    } else {
      setMapTransform(d3.zoomIdentity);
      svg.transition().duration(500).call(transition => zoom.transform(transition, d3.zoomIdentity));
    }
  };

  const getTimeString = (loc: SavedLocation) => {
    if (loc.timezone) return formatInTimeZone(currentTime, loc.timezone, 'HH:mm');
    const shifted = new Date(currentTime.getTime() + loc.lngOffset * 3600000);
    return formatInTimeZone(shifted, 'UTC', 'HH:mm');
  };

  const markerTimes = useMemo(() => locations.map(getTimeString), [locations, currentTime]);
  const markerScale = isGlobe ? 1 : 1 / zoomLevel; 
  const textScale = isGlobe ? 1 : 1 / zoomLevel;

  // Helper to check if a coordinate is on the visible hemisphere of the globe
  const center: [number, number] = [-rotation[0], -rotation[1]];
  const isPointVisible = (lng: number, lat: number) =>
    !isGlobe || d3.geoDistance([lng, lat], center) < Math.PI / 2;

  return (
    <div ref={containerRef} data-expanded={expanded} className="map-stage w-full h-full relative overflow-hidden bg-black shadow-inner">
      <div className="star-field absolute inset-0 pointer-events-none" />
      {mapError && (
        <button className="absolute top-3 left-1/2 -translate-x-1/2 z-20 rounded-lg bg-zinc-800 px-4 py-3 text-sm"
          onClick={() => { setMapError(false); setAttempt(n => n + 1); }}>
          {t('Map unavailable. Retry')}
        </button>
      )}
      
      {isGlobe && (
        <canvas 
          ref={canvasRef} 
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      )}

      <svg ref={svgRef} width="100%" height="100%" className={`relative z-10 touch-none ${isGlobe ? 'cursor-crosshair' : 'cursor-move'}`}>
         <g ref={mapGroupRef} transform={isGlobe ? undefined : mapTransform.toString()}>
            {!isGlobe && <g className="static-map-layer" />}
            <g className="markers-layer">
                {MAJOR_CITIES.map(city => {
                  if (!isPointVisible(city.lng, city.lat)) return null;
                  const pos = projection([city.lng, city.lat]);
                  if (!pos) return null; 
                  return (
                    <circle 
                        key={`${city.name}-${city.country}`}
                        cx={pos[0]}
                        cy={pos[1]}
                        r={(isGlobe ? 1.65 : 2) * markerScale}
                        className={`fill-slate-300/75 stroke-black/50 stroke-[0.5] hover:fill-white transition-colors cursor-pointer`}
                        onMouseMove={(e) => {
                          e.stopPropagation();
                          const time = getTimeAt(city.lat, city.lng, city.timezone);
                          setHoveredInfo({
                            x: e.clientX,
                            y: e.clientY,
                            name: `${city.name}, ${shortenName(city.country)}`,
                            time,
                            lat: city.lat,
                            lng: city.lng,
                            timezone: city.timezone
                          });
                        }}
                        onMouseLeave={() => setHoveredInfo(null)}
                        onClick={(e) => {
                          e.stopPropagation(); 
                          onMapClick({ x: e.clientX, y: e.clientY, lat: city.lat, lng: city.lng, city: city });
                        }}
                    />
                  )
                })}
                {locations.map((loc, index) => {
                  if (!isPointVisible(loc.lng, loc.lat)) return null;
                  const pos = projection([loc.lng, loc.lat]);
                  if (!pos) return null;
                  const timeStr = markerTimes[index];
                  const label = localizePlace(shortenName(loc.name.split(',')[0]));
                  const boxW = Math.max(70, label.length * 5.4 + 14); // 8px uppercase: room for long names
                  return (
                    <g key={loc.id} transform={`translate(${pos[0]}, ${pos[1]})`} className={isGlobe ? 'pointer-events-none' : ''}>
                        <circle r={8 * markerScale} className="fill-blue-500/10 animate-ping" />
                        <circle r={3 * markerScale} className="fill-blue-500 stroke-blue-400/20" strokeWidth={0.5 * markerScale} />
                        <line x1="0" y1={-3 * markerScale} x2="0" y2={-25 * markerScale} className="stroke-blue-500/30" strokeWidth={1 * markerScale} />
                        <g transform={`translate(0, ${-45 * markerScale}) scale(${textScale})`}>
                          <rect x={-boxW / 2} y="0" width={boxW} height="32" rx="4" className="fill-black/80 stroke-zinc-700 stroke-1" />
                          <text x="0" y="14" className="text-[12px] font-mono font-bold fill-white pointer-events-none" textAnchor="middle" dominantBaseline="middle">{timeStr}</text>
                          <text x="0" y="26" className="text-[8px] fill-zinc-400 pointer-events-none uppercase" textAnchor="middle" dominantBaseline="middle">
                            {label}
                          </text>
                        </g>
                    </g>
                  )
                })}
            </g>
         </g>
      </svg>
      
      <div className="map-tools absolute z-40 flex">
        <button 
          onClick={() => {
            setIsGlobe(!isGlobe);
          }}
          className={`p-2 rounded-lg border transition-all shadow-lg ${isGlobe ? 'bg-blue-500 text-white border-blue-400' : 'bg-zinc-900/80 text-zinc-200 border-zinc-800 hover:bg-zinc-800'}`}
          title={isGlobe ? t("Switch to 2D Map") : t("Switch to 3D Globe")}
          aria-label={isGlobe ? t("Switch to 2D Map") : t("Switch to 3D Globe")}
        >
          {isGlobe ? <MapIcon className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
        </button>

        {isGlobe && (
          <button
            onClick={toggleAutoRotate}
            className="p-2 rounded-lg border border-zinc-800 shadow-lg transition-all bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 hover:text-white"
            title={autoRotate ? t('Pause rotation') : t('Play rotation')}
            aria-label={autoRotate ? t('Pause rotation') : t('Play rotation')}
            aria-pressed={!autoRotate}
          >
            {autoRotate ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
        )}

        <div className="h-[1px] w-full bg-zinc-800 my-1" />
        <button onClick={handleZoomIn} className="p-2 rounded-lg border border-zinc-800 shadow-lg transition-all bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 hover:text-white" title={t('Zoom In')} aria-label={t('Zoom In')}><Plus className="w-4 h-4" /></button>
        <button onClick={handleZoomOut} className="p-2 rounded-lg border border-zinc-800 shadow-lg transition-all bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 hover:text-white" title={t('Zoom Out')} aria-label={t('Zoom Out')}><Minus className="w-4 h-4" /></button>
        <button onClick={handleResetView} className="p-2 bg-zinc-900/80 backdrop-blur text-zinc-200 rounded-lg border border-zinc-800 hover:bg-zinc-800 hover:text-white transition-all shadow-lg" title={t('Reset View')} aria-label={t('Reset View')}><RotateCcw className="w-4 h-4" /></button>
        <button onClick={() => setExpanded(value => !value)}
          title={expanded ? t('Exit map view') : t('Expand map')}
          aria-label={expanded ? t('Exit map view') : t('Expand map')}>
          {expanded ? <Minimize size={16} /> : <Maximize size={16} />}
        </button>
      </div>

      <div className="map-hint absolute bottom-4 left-4 pointer-events-none hidden md:block">
        <h2 className="text-slate-300 text-[10px] uppercase tracking-[.18em] font-mono">{isGlobe ? t('3D Globe View') : t('Multi-Point View')}</h2>
        <p className="text-zinc-400 mt-1 text-[11px]">{isGlobe ? t('Scroll to zoom • Drag to rotate') : t('Scroll to zoom • Drag to pan')}</p>
      </div>

      {hoveredInfo && (
        <div 
          className="fixed pointer-events-none z-[100] bg-black/90 border border-zinc-700 rounded-lg px-3 py-2 shadow-2xl backdrop-blur-sm flex flex-col gap-0.5 min-w-[140px]"
          style={{ 
            left: Math.max(8, Math.min(hoveredInfo.x + 15, window.innerWidth - 214)),
            top: Math.min(hoveredInfo.y + 15, window.innerHeight - 80), maxWidth: 206,
            transform: 'translate(0, 0)' 
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">{t('Local Time')}</span>
            <span className="text-[10px] font-mono font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">
              {hoveredInfo.time}
            </span>
          </div>
          <div className="text-sm font-medium text-zinc-200 truncate">
            {localizePlace(hoveredInfo.name)}
          </div>
        </div>
      )}
    </div>
  );
};
