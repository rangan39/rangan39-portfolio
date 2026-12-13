"use client";

import { useEffect, useRef } from "react";

const backgrounds = [
  {
    name: "ambient-ribbon",
    tag: "bb-ambient-ribbon",
    load: () => import("beautiful-backgrounds/ambient-ribbon"),
    attributes: {
      "ribbon-count": "4",
      "ribbon-width": "110",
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
      "ribbon-line-opacity": "0.38",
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
      "swirl-colors": "#b87314, #ffae00, #ffe08a",
      "particle-amount": "400",
      "particle-size": "2",
      spread: "0.18",
      turns: "3",
      glow: "24",
      speed: "1.2",
      "trail-opacity": "0.16",
      "bg-colors": "#050505, #050505",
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
    name: "light-shafts",
    tag: "bb-light-shafts",
    load: () => import("beautiful-backgrounds/light-shafts"),
    attributes: {
      "shaft-colors": "#8a4d00, #ff9e00, #ffe08a",
      "shaft-amount": "12",
      speed: "1",
      "shaft-angle": "14",
      "trail-opacity": "0.2",
      "bg-colors": "#050505, #050505",
    },
  },
  {
    name: "silk-waves",
    tag: "bb-silk-waves",
    load: () => import("beautiful-backgrounds/silk-waves"),
    attributes: {
      "silk-color": "#ffb000",
      swell: "0.25",
      sheen: "0.85",
      reach: "1.2",
      speed: "1.2",
      "trail-opacity": "0.18",
      "bg-colors": "#050505, #050505",
    },
  },
  {
    name: "digital-rain",
    tag: "bb-digital-rain",
    load: () => import("beautiful-backgrounds/digital-rain"),
    attributes: {
      characters: "01",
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
      "particle-size-min": "0.8",
      "particle-size-max": "2",
      "particle-speed-min": "2.5",
      "particle-speed-max": "7",
      "particle-color-hue-start": "32",
      "particle-color-hue-end": "50",
      "particle-color-saturation-start": "90",
      "particle-color-saturation-end": "100",
      "particle-color-lightness-start": "48",
      "particle-color-lightness-end": "82",
      "particle-amount": "800",
      "grid-sides": "6",
      "grid-size": "48",
      "grid-angle": "180",
      "trail-opacity": "0.04",
      "bg-colors": "#050505, #050505",
    },
  },
];

export function PortfolioBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let element: HTMLElement | null = null;
    let disposed = false;
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const background =
      backgrounds[Math.floor(Math.random() * backgrounds.length)];

    async function addBackground() {
      if (motionPreference.matches || element) return;

      await background.load();
      if (disposed || motionPreference.matches || !containerRef.current) return;

      element = document.createElement(background.tag);
      for (const [name, value] of Object.entries(background.attributes)) {
        element.setAttribute(name, value);
      }
      containerRef.current.dataset.background = background.name;
      containerRef.current.appendChild(element);
    }

    function handleMotionPreferenceChange() {
      if (motionPreference.matches) {
        element?.remove();
        element = null;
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
      element?.remove();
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
