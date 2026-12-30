"use client";

import { useEffect, useState } from "react";
import styles from "./Navbar.module.css";

const navItems = [
  { id: "about", label: "About" },
  { id: "skills", label: "Skills" },
  { id: "achievements", label: "Achievements" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "contact", label: "Contact" },
];

export default function Navbar() {
  const [activeSection, setActiveSection] = useState("about");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      let current = "about";
      for (const item of navItems) {
        const el = document.getElementById(item.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= window.innerHeight * 0.35) {
            current = item.id;
          }
        }
      }
      setActiveSection(current);
      setScrolled(window.scrollY > 16);
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      const targetPosition = el.getBoundingClientRect().top + window.scrollY - 80;
      const startPosition = window.scrollY;
      const distance = targetPosition - startPosition;
      const duration = 1200; // Smooth scroll duration in ms
      let start = null;

      const easeInOutCubic = (t) => {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      };

      const animation = (currentTime) => {
        if (start === null) start = currentTime;
        const elapsed = currentTime - start;
        const progress = Math.min(elapsed / duration, 1);
        const ease = easeInOutCubic(progress);
        window.scrollTo(0, startPosition + distance * ease);

        if (elapsed < duration) {
          requestAnimationFrame(animation);
        }
      };

      requestAnimationFrame(animation);
    }
  };

  return (
    <>
      <nav className={`${styles.nav} ${scrolled ? styles.scrolled : ""}`}>
        <div className={styles.navContainer}>
          <a
            href="#hero"
            className={styles.logo}
            aria-label="Kushang Acharya - Home"
            onClick={(event) => {
              event.preventDefault();
              scrollToSection("hero");
            }}
          >
            <svg
              className={styles.logoMark}
              width="44"
              height="44"
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Back half of golden swoosh behind the K */}
              <path
                d="M15 39C11 45 14 51 24 52C35 53 47 45 50 36"
                stroke="url(#kSwooshGrad)"
                strokeWidth="3.6"
                strokeLinecap="round"
                opacity="0.72"
              />
              {/* Crisp white editorial serif K */}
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
              {/* Front sweeping golden arc crossing cleanly over lower K */}
              <path
                d="M13 41C16 51 34 53 48 39"
                stroke="url(#kSwooshGrad)"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <defs>
                <linearGradient id="kSwooshGrad" x1="12" y1="50" x2="50" y2="36" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#f7cf67" />
                  <stop offset="55%" stopColor="#e8b343" />
                  <stop offset="100%" stopColor="#fbd97c" />
                </linearGradient>
              </defs>
            </svg>
          </a>

          <ul className={styles.navLinks}>
            {navItems.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`${styles.navLink} ${activeSection === item.id ? styles.active : ""}`}
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToSection(item.id);
                  }}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          <button
            className={`${styles.hamburger} ${mobileOpen ? styles.hamburgerActive : ""}`}
            onClick={() => setMobileOpen((value) => !value)}
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileOpen}
          >
            <span className={styles.bar}></span>
            <span className={styles.bar}></span>
            <span className={styles.bar}></span>
          </button>
        </div>

        {/* Backdrop overlay to dim page & close drawer on outside tap */}
        <div
          className={`${styles.mobileBackdrop} ${mobileOpen ? styles.mobileBackdropActive : ""}`}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        <div className={`${styles.mobileMenu} ${mobileOpen ? styles.mobileMenuActive : ""}`}>
          <div className={styles.mobileMenuHeader}>
            <span className={styles.mobileMenuEyebrow}>Navigation</span>
          </div>

          <ul className={styles.mobileLinks}>
            {navItems.map((item, idx) => (
              <li key={item.id} className={styles.mobileItem}>
                <a
                  href={`#${item.id}`}
                  className={`${styles.mobileLink} ${activeSection === item.id ? styles.mobileActive : ""}`}
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToSection(item.id);
                  }}
                >
                  <span className={styles.mobileIndex}>{String(idx + 1).padStart(2, "0")}</span>
                  <span className={styles.mobileLabel}>{item.label}</span>
                  <span className="material-symbols-outlined" style={{ fontSize: "1rem", marginLeft: "auto", opacity: 0.6 }}>
                    arrow_forward
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <div className={styles.mobileMenuFooter}>
            <a
              href="/resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.mobileResumeBtn}
              onClick={() => setMobileOpen(false)}
            >
              <span>Download Resume</span>
              <span className="material-symbols-outlined" style={{ fontSize: "1rem" }}>arrow_outward</span>
            </a>
            <div className={styles.mobileLocationPill}>
              <span className="material-symbols-outlined" style={{ fontSize: "0.95rem", color: "#f5c451" }}>
                location_on
              </span>
              <span>Dwarka, Gujarat</span>
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
