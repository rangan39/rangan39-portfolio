"use client";

import { useEffect, useRef } from "react";

// The backgrounds are soft, glowing effects that look the same at 1 canvas
// pixel per CSS pixel. At the library's default of up to 2, a 1440x900 window
// on a Retina display redraws a 2880x1800 canvas every frame, which costs 2-8x
// the GPU time (measured 35 vs 19 ms for ambient-ribbon, 51 vs 6 ms for
// neon-rails and star-trail) and made the whole browser lag.
const maxCanvasPixelRatio = 1;

const backgrounds = [
  {
    name: "ambient-ribbon",
    tag: "bb-ambient-ribbon",
    load: () => import("beautiful-backgrounds/ambient-ribbon"),
    attributes: {
      "ribbon-count": "4",
      // 64 lines per ribbon, not 110: each is a full-screen curve redrawn
      // every frame. Brighter lines keep the original density of colour.
      "ribbon-width": "64",
      "ribbon-rotation": "65",
      "ribbon-hue-start": "35",
      "ribbon-hue-end": "53",
      "ribbon-saturation-start": "85",
      "ribbon-saturation-end": "100",
      "ribbon-lightness-start": "42",
      "ribbon-lightness-end": "65",
      "ribbon-amplitude": "0.75",
      "ribbon-speed-min": "0.025",
      "ribbon-speed-max": "0.06",
      "ribbon-line-width": "0.75",
      "ribbon-line-opacity": "0.55",
      "bg-colors": "#050505, #050505",
      "bg-angle": "90",
      "trail-opacity": "0.18",
    },
  },
  {
    name: "glow-swirl",
    tag: "bb-glow-swirl",
    load: () => import("beautiful-backgrounds/glow-swirl"),
    attributes: {
      "swirl-colors": "#8a4d00, #ffb000, #ffe08a",
      "particle-amount": "1500",
      "particle-size": "2",
      spread: "1",
      turns: "16",
      glow: "4",
      speed: "1.2",
      "trail-opacity": "1",
      "bg-colors": "#050505, #050505",
      "bg-angle": "90",
    },
  },
  {
    name: "drifting-orbs",
    tag: "bb-drifting-orbs",
    load: () => import("beautiful-backgrounds/drifting-orbs"),
    attributes: {
      "orb-colors": "#8a4d00, #ff9900, #ffd166",
      "orb-amount": "7",
      "orb-size": "420",
      "orb-blur": "72",
      speed: "0.6",
      "bg-colors": "#050505, #050505",
      "trail-opacity": "0.15",
    },
  },
  {
    name: "contour-flow",
    tag: "bb-contour-flow",
    load: () => import("beautiful-backgrounds/contour-flow"),
    attributes: {
      "line-colors": "#8a4d00, #ffae00, #ffe08a",
      "line-opacity": "0.42",
      "particle-amount": "420",
      "particle-life": "4",
      "pulse-strength": "0.6",
      "pulse-speed": "0.8",
      "flow-speed": "0.7",
      "terrain-size": "120",
      "trail-opacity": "0.08",
      "bg-colors": "#050505, #050505",
    },
  },
  {
    name: "digital-rain",
    tag: "bb-digital-rain",
    load: () => import("beautiful-backgrounds/digital-rain"),
    attributes: {
      characters: "ｱｲｳｴｵｶｷｸｹｺ",
      randomness: "0.9",
      "font-size": "18",
      columns: "64",
      speed: "8",
      "font-color-hue-start": "34",
      "font-color-hue-end": "50",
      "font-color-saturation-start": "88",
      "font-color-saturation-end": "100",
      "font-color-lightness-start": "45",
      "font-color-lightness-end": "85",
      "bg-colors": "#050505, #050505",
      "trail-opacity": "0.08",
    },
  },
  {
    name: "digital-glitch",
    tag: "bb-digital-glitch",
    load: () => import("beautiful-backgrounds/digital-glitch"),
    attributes: {
      characters: "01#%<>",
      randomness: "1",
      speed: "8",
      "font-size": "14",
      columns: "70",
      rows: "45",
      "font-color-hue-start": "34",
      "font-color-hue-end": "50",
      "font-color-saturation-start": "88",
      "font-color-saturation-end": "100",
      "font-color-lightness-start": "45",
      "font-color-lightness-end": "85",
      "bg-colors": "#050505, #050505",
      "trail-opacity": "0.08",
    },
  },
  {
    name: "neon-rails",
    tag: "bb-neon-rails",
    load: () => import("beautiful-backgrounds/neon-rails"),
    attributes: {
      "particle-size-min": "0.1",
      "particle-size-max": "0.1",
      "particle-speed-min": "1.7",
      "particle-speed-max": "3.2",
      "particle-color-hue-start": "32",
      "particle-color-hue-end": "50",
      "particle-color-saturation-start": "90",
      "particle-color-saturation-end": "100",
      "particle-color-lightness-start": "48",
      "particle-color-lightness-end": "82",
      "particle-lifespan-min": "3600",
      "particle-lifespan-max": "7900",
      "particle-amount": "2000",
      "grid-sides": "6",
      "grid-size": "60",
      "grid-angle": "90",
      "trail-opacity": "0.0125",
      "clean-trail": "true",
      "bg-colors": "#000, #000",
      "bg-angle": "0",
    },
  },
  {
    name: "star-trail",
    tag: "bb-star-trail",
    load: () => import("beautiful-backgrounds/star-trail"),
    attributes: {
      "particle-force": "40",
      "particle-radius-min": "400",
      "particle-radius-max": "800",
      "particle-size-min": "0.8",
      "particle-size-max": "2.5",
      "particle-speed-min": "0.1",
      "particle-speed-max": "0.2",
      "particle-color-hue-start": "30",
      "particle-color-hue-end": "75",
      "particle-color-saturation-start": "100",
      "particle-color-saturation-end": "100",
      "particle-color-lightness-start": "50",
      "particle-color-lightness-end": "50",
      "particle-lifespan-min": "2000",
      "particle-lifespan-max": "8000",
      "particle-amount": "3500",
      "trail-opacity": "0.075",
      "clean-trail": "true",
      "particle-colors": "#8a4d00, #ffb000, #ffe08a",
      "bg-colors": "#000000, #000000",
      "bg-angle": "0",
    },
  },
];

export function PortfolioBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let element: HTMLElement | null = null;
    let disposed = false;
    let loading = false;
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const background =
      backgrounds[Math.floor(Math.random() * backgrounds.length)];

    async function addBackground() {
      if (motionPreference.matches || element || loading) return;

      loading = true;
      try {
        await background.load();
        const container = containerRef.current;
        if (disposed || motionPreference.matches || !container) return;

        const nextElement = document.createElement(background.tag) as HTMLElement & {
          maxPixelRatio?: number;
        };
        // Set before attaching: the first resize sizes the canvas. Some
        // backgrounds already ask for less, so never raise theirs.
        nextElement.maxPixelRatio = Math.min(
          nextElement.maxPixelRatio ?? maxCanvasPixelRatio,
          maxCanvasPixelRatio,
        );
        for (const [name, value] of Object.entries(background.attributes)) {
          nextElement.setAttribute(name, value);
        }
        container.appendChild(nextElement);
        element = nextElement;
        container.dataset.background = background.name;
      } finally {
        loading = false;
      }
    }

    function removeBackground() {
      element?.remove();
      element = null;
      containerRef.current?.removeAttribute("data-background");
    }

    function handleMotionPreferenceChange() {
      if (motionPreference.matches) {
        removeBackground();
      } else {
        void addBackground().catch((error: unknown) => {
          console.error("Unable to load the portfolio background.", error);
        });
      }
    }

    void addBackground().catch((error: unknown) => {
      console.error("Unable to load the portfolio background.", error);
    });
    motionPreference.addEventListener("change", handleMotionPreferenceChange);

    return () => {
      disposed = true;
      motionPreference.removeEventListener(
        "change",
        handleMotionPreferenceChange,
      );
      removeBackground();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="portfolio-background"
      aria-hidden="true"
    />
  );
}
