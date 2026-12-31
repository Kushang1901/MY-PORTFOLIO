"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import styles from "./WelcomeLoader.module.css";

export default function WelcomeLoader() {
  const [progress, setProgress] = useState(0);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const intervalRef = useRef(null);
  const autoExitTimerRef = useRef(null);
  const doneTimerRef = useRef(null);
  const hasExitedRef = useRef(false);

  const phaseMessages = [
    "Preparing coastal scene...",
    "Loading interactive modules...",
    "Curating portfolio showcase...",
    "Welcome to Dwarka",
  ];

  const clearTimers = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (autoExitTimerRef.current) {
      clearTimeout(autoExitTimerRef.current);
      autoExitTimerRef.current = null;
    }
  }, []);

  const handleComplete = useCallback(() => {
    if (hasExitedRef.current) return;
    hasExitedRef.current = true;
    clearTimers();
    setProgress(100);
    setPhaseIndex(3);
    setIsExiting(true);

    if (doneTimerRef.current) {
      clearTimeout(doneTimerRef.current);
    }
    doneTimerRef.current = setTimeout(() => {
      setIsDone(true);
      document.body.style.overflow = "";
    }, 950);
  }, [clearTimers]);

  const handleSkip = useCallback(() => {
    handleComplete();
  }, [handleComplete]);

  useEffect(() => {
    document.body.style.overflow = "hidden";

    let currentProgress = 0;
    intervalRef.current = setInterval(() => {
      if (hasExitedRef.current) {
        clearTimers();
        return;
      }

      const increment = Math.max(
        1,
        Math.floor(Math.random() * 3) + (currentProgress > 75 ? 3 : 2)
      );
      currentProgress = Math.min(100, currentProgress + increment);
      setProgress(currentProgress);

      if (currentProgress < 30) {
        setPhaseIndex(0);
      } else if (currentProgress < 65) {
        setPhaseIndex(1);
      } else if (currentProgress < 95) {
        setPhaseIndex(2);
      } else {
        setPhaseIndex(3);
      }

      if (currentProgress >= 100) {
        clearTimers();
        autoExitTimerRef.current = setTimeout(() => {
          handleComplete();
        }, 300);
      }
    }, 32);

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        // Prevent the browser from aborting in-flight image/WebGL loads on Escape
        e.preventDefault();
        e.stopPropagation();
        handleSkip();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimers();
      if (doneTimerRef.current) {
        clearTimeout(doneTimerRef.current);
        doneTimerRef.current = null;
      }
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [clearTimers, handleComplete, handleSkip]);

  if (isDone) return null;

  return (
    <div
      className={`${styles.loaderOverlay} ${isExiting ? styles.exiting : ""}`}
      role="status"
      aria-label="Welcome loader animation"
    >
      {/* Twilight sky & warm sunset horizon glow */}
      <div className={styles.sunsetGlow} aria-hidden="true" />
      <div className={styles.centerGlow} aria-hidden="true" />
      <div className={styles.horizonLine} aria-hidden="true" />

      {/* Top bar */}
      <div className={styles.loaderTopBar}>
        <div className={styles.systemTag}>
          <span className={styles.systemDot} />
          <span>PORTFOLIO · 2026</span>
        </div>
        <button
          type="button"
          onClick={handleSkip}
          className={styles.skipBtn}
          aria-label="Skip intro animation"
        >
          <span>Skip</span>
          <span className={styles.skipKey}>ESC</span>
        </button>
      </div>

      {/* Center Stage */}
      <div className={styles.centerStage}>
        {/* Circular Glass Emblem with White Serif K + Golden Swoosh */}
        <div className={styles.insigniaWrap}>
          <div className={styles.insigniaOuterRing} aria-hidden="true" />
          <div className={styles.insigniaGlass}>
            <svg
              className={styles.logoMark}
              width="58"
              height="58"
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M15 39C11 45 14 51 24 52C35 53 47 45 50 36"
                stroke="url(#loaderKSwoosh)"
                strokeWidth="3.6"
                strokeLinecap="round"
                opacity="0.72"
              />
              <text
                x="32"
                y="45"
                textAnchor="middle"
                fill="#ffffff"
                fontFamily="var(--font-head), 'Playfair Display', Georgia, serif"
                fontSize="44"
                fontWeight="700"
              >
                K
              </text>
              <path
                d="M13 41C16 51 34 53 48 39"
                stroke="url(#loaderKSwoosh)"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <defs>
                <linearGradient id="loaderKSwoosh" x1="12" y1="50" x2="50" y2="36" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#f7cf67" />
                  <stop offset="55%" stopColor="#e8b343" />
                  <stop offset="100%" stopColor="#fbd97c" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>

        {/* Editorial Name Lockup matching Hero */}
        <div className={styles.brandGroup}>
          <div className={styles.eyebrowRow}>
            <span className={styles.eyebrowLine} aria-hidden="true" />
            <p className={styles.brandRole}>Frontend Architect</p>
            <span className={styles.eyebrowLine} aria-hidden="true" />
          </div>
          <h1 className={styles.brandName}>
            Kushang <em className={styles.brandAccent}>Acharya</em>
          </h1>
        </div>

        {/* Minimal Glass Progress Bar */}
        <div className={styles.progressContainer}>
          <div className={styles.progressMetrics}>
            <span className={styles.phaseText}>{phaseMessages[phaseIndex]}</span>
            <span className={styles.progressNumber}>
              {String(progress).padStart(2, "0")}%
            </span>
          </div>

          <div className={styles.track}>
            <div className={styles.fill} style={{ width: `${progress}%` }}>
              <div className={styles.fillGlow} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Location Bar */}
      <div className={styles.loaderFooter}>
        <span className={styles.footerLocation}>
          <span className="material-symbols-outlined" style={{ fontSize: "0.95rem", color: "#f5c451" }} aria-hidden="true">
            location_on
          </span>
          <span>Dwarka, Gujarat</span>
        </span>
        <span className={styles.footerCoords}>22.2376° N · 68.9675° E</span>
      </div>
    </div>
  );
}
