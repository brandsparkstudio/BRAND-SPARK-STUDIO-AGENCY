/**
 * Brand Spark Studio — Vanilla JavaScript Interactions
 * Handles: sticky navbar shadow, mobile drawer, scroll reveal,
 * service-to-form prefill, lightbox gallery, testimonial carousel,
 * and Netlify Forms validation & submission.
 */

(() => {
  'use strict';

  /* -----------------------------------------------------------------------
     1. Sticky Header Scroll State & Mobile Menu
     ----------------------------------------------------------------------- */
  const header = document.getElementById('site-header');
  const navToggle = document.getElementById('nav-toggle');
  const mobileNav = document.getElementById('mobile-nav');

  const updateHeaderScroll = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 18);
  };

  window.addEventListener('scroll', updateHeaderScroll, { passive: true });
  updateHeaderScroll();

  if (navToggle && mobileNav) {
    const closeMobileNav = () => {
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-label', 'Open navigation menu');
      mobileNav.hidden = true;
    };

    navToggle.addEventListener('click', () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      if (isOpen) {
        closeMobileNav();
      } else {
        navToggle.setAttribute('aria-expanded', 'true');
        navToggle.setAttribute('aria-label', 'Close navigation menu');
        mobileNav.hidden = false;
      }
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMobileNav);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileNav.hidden) {
        closeMobileNav();
        navToggle.focus();
      }
    });
  }

  /* -----------------------------------------------------------------------
     2. Scroll Reveal Observer (Resilient for Iframes & Standard Viewports)
     ----------------------------------------------------------------------- */
  const revealNodes = Array.from(document.querySelectorAll('.reveal'));
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const revealAll = () => {
    revealNodes.forEach((el) => el.classList.add('is-visible'));
  };

  const checkVisibleInViewport = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    revealNodes.forEach((el) => {
      if (el.classList.contains('is-visible')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top <= vh * 1.05 && rect.bottom >= -40) {
        el.classList.add('is-visible');
      }
    });
  };

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealAll();
  } else {
    document.documentElement.classList.add('js-reveal');
    checkVisibleInViewport();

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px 40px 0px' }
    );

    revealNodes.forEach((el) => {
      if (!el.classList.contains('is-visible')) {
        revealObserver.observe(el);
      }
    });

    window.addEventListener('scroll', checkVisibleInViewport, { passive: true });
    window.addEventListener('resize', checkVisibleInViewport, { passive: true });
    // Safety fallback in case preview iframe resizes or suppresses IntersectionObserver
    window.setTimeout(revealAll, 1400);
  }

  /* -----------------------------------------------------------------------
     3. Pre-select Service in Consultation Form from Service / Case CTAs
     ----------------------------------------------------------------------- */
  const serviceSelect = document.getElementById('lead-service');
  document.querySelectorAll('[data-service]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      if (!serviceSelect) return;
      const chosen = trigger.getAttribute('data-service');
      if (chosen) {
        serviceSelect.value = chosen;
        serviceSelect.removeAttribute('aria-invalid');
        const err = document.getElementById('error-service');
        if (err) err.textContent = '';
      }
    });
  });

  /* -----------------------------------------------------------------------
     4. Accessible Lightbox (Demo Ads & Case Study Galleries)
     ----------------------------------------------------------------------- */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxVideo = document.getElementById('lightbox-video');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxMeta = document.getElementById('lightbox-meta');
  const lightboxCount = document.getElementById('lightbox-count');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxPrev = document.getElementById('lightbox-prev');
  const lightboxNext = document.getElementById('lightbox-next');

  let activeGroupItems = [];
  let activeIndex = 0;
  let lastFocusedTrigger = null;

  const stopLightboxVideo = () => {
    if (!lightboxVideo) return;
    lightboxVideo.pause();
    lightboxVideo.removeAttribute('src');
    lightboxVideo.removeAttribute('poster');
    lightboxVideo.load();
    lightboxVideo.hidden = true;
  };

  const renderLightboxSlide = () => {
    const item = activeGroupItems[activeIndex];
    if (!item || !lightboxImg || !lightboxTitle || !lightboxMeta || !lightboxCount) return;

    const isVideo = item.dataset.lightboxType === 'video';
    const src = item.dataset.lightboxSrc || '';

    if (isVideo && lightboxVideo) {
      lightboxImg.hidden = true;
      lightboxImg.src = '';
      lightboxVideo.hidden = false;
      lightboxVideo.poster = item.dataset.lightboxPoster || '';
      lightboxVideo.src = src;
      lightboxVideo.currentTime = 0;
      const playPromise = lightboxVideo.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    } else {
      stopLightboxVideo();
      lightboxImg.hidden = false;
      lightboxImg.src = src;
      const innerImg = item.querySelector('img');
      lightboxImg.alt = innerImg ? innerImg.alt : item.dataset.lightboxTitle || 'Preview image';
    }

    lightboxTitle.textContent = item.dataset.lightboxTitle || '';
    lightboxMeta.textContent = item.dataset.lightboxMeta || '';
    lightboxCount.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(
      activeGroupItems.length
    ).padStart(2, '0')}`;

    const showNav = activeGroupItems.length > 1;
    if (lightboxPrev) lightboxPrev.hidden = !showNav;
    if (lightboxNext) lightboxNext.hidden = !showNav;
  };

  const openLightbox = (trigger) => {
    if (!lightbox) return;
    const group = trigger.dataset.lightboxGroup;
    activeGroupItems = group
      ? Array.from(document.querySelectorAll(`[data-lightbox-group="${group}"]`))
      : [trigger];
    activeIndex = Math.max(0, activeGroupItems.indexOf(trigger));
    lastFocusedTrigger = trigger;

    renderLightboxSlide();
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lightboxImg) lightboxImg.src = '';
    stopLightboxVideo();
    if (lastFocusedTrigger) {
      lastFocusedTrigger.focus();
      lastFocusedTrigger = null;
    }
  };

  const stepLightbox = (delta) => {
    if (activeGroupItems.length <= 1) return;
    activeIndex = (activeIndex + delta + activeGroupItems.length) % activeGroupItems.length;
    renderLightboxSlide();
  };

  document.querySelectorAll('[data-lightbox-src]:not(.showcase3d-card)').forEach((trigger) => {
    trigger.addEventListener('click', () => openLightbox(trigger));
  });

  /* -----------------------------------------------------------------------
     4a. Floating 3D Demo Ads Showcase (CSS 3D + Vanilla JS)
     ----------------------------------------------------------------------- */
  const showcaseShell = document.getElementById('demo-showcase');
  const showcaseViewport = document.getElementById('showcase-viewport');
  const showcaseTilt = document.getElementById('showcase-tilt');
  const showcaseRing = document.getElementById('showcase-ring');
  const showcaseCategoryEl = document.getElementById('showcase-category');
  const showcaseTitleEl = document.getElementById('showcase-title');
  const showcasePrevBtn = document.getElementById('showcase-prev');
  const showcaseNextBtn = document.getElementById('showcase-next');
  const showcaseDots = Array.from(document.querySelectorAll('[data-showcase-dot]'));
  const showcaseSlots = Array.from(document.querySelectorAll('.showcase3d-slot'));
  const showcaseParticles = Array.from(document.querySelectorAll('#showcase-particles .showcase3d-particle'));

  if (showcaseShell && showcaseViewport && showcaseTilt && showcaseRing && showcaseSlots.length === 6) {
    const CARD_COUNT = showcaseSlots.length;
    const STEP_DEG = 360 / CARD_COUNT;

    let ringRadius = 330;
    let currentAngle = 0;
    let snapTarget = null;
    let angularVelocity = 0; // deg per ms
    let isHovered = false;
    let isFocusWithin = false;
    let isDragging = false;
    let hasDragged = false;
    let suppressClickUntil = 0;
    let activeFrontIndex = -1;

    let activePointerId = null;
    let startPointerX = 0;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let autoResumeAt = 0;

    let tiltX = 0;
    let tiltY = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;
    let hasMouseTilt = false;

    const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

    const computeRadius = () => {
      const vw = showcaseViewport.clientWidth || window.innerWidth || 960;
      const cardEl = showcaseSlots[0];
      const cardW = cardEl ? cardEl.offsetWidth || 220 : 220;
      const minGapRadius = Math.round(cardW * 1.15);
      ringRadius = clamp(Math.round(vw * 0.3), Math.max(190, minGapRadius), 375);

      showcaseSlots.forEach((slot, idx) => {
        slot.style.transform = `rotateY(${idx * STEP_DEG}deg) translate3d(0, 0, ${ringRadius}px)`;
      });
    };

    const getNormalizedFrontIndex = (angleDeg) => {
      const raw = Math.round(-angleDeg / STEP_DEG);
      return ((raw % CARD_COUNT) + CARD_COUNT) % CARD_COUNT;
    };

    const updateReadout = (frontIdx) => {
      if (frontIdx === activeFrontIndex) return;
      activeFrontIndex = frontIdx;

      const frontCard = showcaseSlots[frontIdx]?.querySelector('.showcase3d-card');
      if (frontCard) {
        if (showcaseCategoryEl) {
          showcaseCategoryEl.textContent = frontCard.dataset.category || '';
        }
        if (showcaseTitleEl) {
          const fullTitle = frontCard.dataset.lightboxTitle || '';
          showcaseTitleEl.textContent = fullTitle.split('—')[0].trim();
        }
      }

      showcaseDots.forEach((dot, idx) => {
        const isCurrent = idx === frontIdx;
        dot.classList.toggle('is-active', isCurrent);
        dot.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });
    };

    const renderRing = () => {
      showcaseRing.style.transform = `translate3d(0, 0, ${-ringRadius}px) rotateY(${currentAngle.toFixed(3)}deg)`;

      let closestIdx = 0;
      let bestCos = -2;

      showcaseSlots.forEach((slot, idx) => {
        const rel = (((idx * STEP_DEG + currentAngle) % 360) + 540) % 360 - 180;
        const rad = (rel * Math.PI) / 180;
        const cos = Math.cos(rad);
        const depth01 = (cos + 1) * 0.5;

        if (cos > bestCos) {
          bestCos = cos;
          closestIdx = idx;
        }

        const brightness = 0.42 + depth01 * 0.58;
        const opacity = 0.36 + depth01 * 0.64;
        slot.style.opacity = opacity.toFixed(3);
        slot.style.filter = `brightness(${brightness.toFixed(3)})`;
        slot.style.zIndex = String(Math.round(depth01 * 100));
      });

      showcaseSlots.forEach((slot, idx) => {
        const isFront = idx === closestIdx;
        slot.classList.toggle('is-front', isFront);
        const btn = slot.querySelector('.showcase3d-card');
        if (btn) {
          if (isFront) {
            btn.setAttribute('aria-current', 'true');
          } else {
            btn.removeAttribute('aria-current');
          }
        }
      });

      updateReadout(closestIdx);
    };

    const renderTiltAndParallax = () => {
      if (prefersReducedMotion) return;
      tiltX += (targetTiltX - tiltX) * 0.12;
      tiltY += (targetTiltY - tiltY) * 0.12;
      showcaseTilt.style.transform = `rotateX(${tiltX.toFixed(3)}deg) rotateY(${tiltY.toFixed(3)}deg)`;

      showcaseParticles.forEach((particle) => {
        const depth = Number(particle.dataset.depth || 0.5);
        const px = tiltY * depth * 3.4;
        const py = -tiltX * depth * 3.4;
        particle.style.marginLeft = `${px.toFixed(2)}px`;
        particle.style.marginTop = `${py.toFixed(2)}px`;
      });
    };

    const spinToIndex = (targetIdx) => {
      const normalizedCurrent = (((-currentAngle / STEP_DEG) % CARD_COUNT) + CARD_COUNT) % CARD_COUNT;
      let deltaSlots = targetIdx - normalizedCurrent;
      if (deltaSlots > CARD_COUNT / 2) deltaSlots -= CARD_COUNT;
      if (deltaSlots < -CARD_COUNT / 2) deltaSlots += CARD_COUNT;

      const currentSlotFloat = -currentAngle / STEP_DEG;
      snapTarget = -(currentSlotFloat + deltaSlots) * STEP_DEG;
      angularVelocity = 0;
      autoResumeAt = performance.now() + 2600;
    };

    const stepCard = (delta) => {
      const baseIndex =
        snapTarget !== null
          ? getNormalizedFrontIndex(snapTarget)
          : getNormalizedFrontIndex(currentAngle);
      const nextIndex = (baseIndex + delta + CARD_COUNT) % CARD_COUNT;
      spinToIndex(nextIndex);
    };

    if (showcasePrevBtn) showcasePrevBtn.addEventListener('click', () => stepCard(-1));
    if (showcaseNextBtn) showcaseNextBtn.addEventListener('click', () => stepCard(1));

    showcaseDots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const targetIdx = Number(dot.dataset.showcaseDot || 0);
        spinToIndex(targetIdx);
      });
    });

    // Click front card -> open full-size lightbox; click side card -> rotate it to front
    showcaseSlots.forEach((slot, idx) => {
      const cardBtn = slot.querySelector('.showcase3d-card');
      if (!cardBtn) return;

      cardBtn.addEventListener('click', (event) => {
        if (performance.now() < suppressClickUntil) {
          event.preventDefault();
          return;
        }
        if (idx === activeFrontIndex) {
          openLightbox(cardBtn);
        } else {
          spinToIndex(idx);
        }
      });
    });

    // Keyboard arrow navigation
    showcaseShell.addEventListener('keydown', (event) => {
      if (lightbox && !lightbox.hidden) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepCard(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepCard(1);
      }
    });

    // Hover pause & mouse tilt (max 8 deg)
    showcaseShell.addEventListener('mouseenter', () => {
      isHovered = true;
    });

    showcaseShell.addEventListener('mouseleave', () => {
      isHovered = false;
      hasMouseTilt = false;
      targetTiltX = 0;
      targetTiltY = 0;
    });

    showcaseShell.addEventListener('focusin', () => {
      isFocusWithin = true;
    });

    showcaseShell.addEventListener('focusout', (event) => {
      if (!showcaseShell.contains(event.relatedTarget)) {
        isFocusWithin = false;
      }
    });

    showcaseViewport.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse' && !prefersReducedMotion) {
        const rect = showcaseViewport.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
          const ny = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
          hasMouseTilt = true;
          targetTiltY = clamp(nx * 8, -8, 8);
          targetTiltX = clamp(-ny * 6, -8, 8);
        }
      }

      if (!isDragging && activePointerId !== event.pointerId) return;
      const dxTotal = event.clientX - startPointerX;
      if (!hasDragged && Math.abs(dxTotal) > 7) {
        hasDragged = true;
        isDragging = true;
        showcaseViewport.classList.add('is-dragging');
        if (typeof showcaseViewport.setPointerCapture === 'function') {
          try {
            showcaseViewport.setPointerCapture(event.pointerId);
          } catch {}
        }
      }

      if (hasDragged) {
        const now = performance.now();
        const dx = event.clientX - lastPointerX;
        const dt = Math.max(4, now - lastPointerTime);
        const deltaDeg = dx * 0.34;
        currentAngle += deltaDeg;
        snapTarget = null;
        const instantVel = deltaDeg / dt;
        angularVelocity = angularVelocity * 0.45 + instantVel * 0.55;
        lastPointerX = event.clientX;
        lastPointerTime = now;
      }
    });

    showcaseViewport.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      activePointerId = event.pointerId;
      startPointerX = event.clientX;
      lastPointerX = event.clientX;
      lastPointerTime = performance.now();
      hasDragged = false;
      isDragging = false;
      angularVelocity = 0;
      snapTarget = null;
    });

    const endPointerDrag = (event) => {
      if (activePointerId !== event.pointerId) return;
      if (hasDragged) {
        suppressClickUntil = performance.now() + 120;
        autoResumeAt = performance.now() + 2800;
        if (Math.abs(angularVelocity) < 0.035) {
          snapTarget = Math.round(currentAngle / STEP_DEG) * STEP_DEG;
          angularVelocity = 0;
        }
      }
      isDragging = false;
      hasDragged = false;
      activePointerId = null;
      showcaseViewport.classList.remove('is-dragging');
      if (typeof showcaseViewport.releasePointerCapture === 'function') {
        try {
          if (showcaseViewport.hasPointerCapture(event.pointerId)) {
            showcaseViewport.releasePointerCapture(event.pointerId);
          }
        } catch {}
      }
    };

    showcaseViewport.addEventListener('pointerup', endPointerDrag);
    showcaseViewport.addEventListener('pointercancel', endPointerDrag);

    // Mobile gyroscope subtle parallax when available without forced permission prompts
    if (
      !prefersReducedMotion &&
      typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission !== 'function'
    ) {
      window.addEventListener(
        'deviceorientation',
        (event) => {
          if (hasMouseTilt || isDragging) return;
          if (typeof event.gamma !== 'number' || typeof event.beta !== 'number') return;
          targetTiltY = clamp(event.gamma * 0.22, -7, 7);
          targetTiltX = clamp((event.beta - 42) * 0.16, -6, 6);
        },
        { passive: true }
      );
    }

    let lastFrameTime = performance.now();
    const tickShowcase = (now) => {
      const dtMs = Math.min(48, Math.max(1, now - lastFrameTime));
      lastFrameTime = now;

      const lightboxOpen = Boolean(lightbox && !lightbox.hidden);

      if (!isDragging && !lightboxOpen) {
        if (Math.abs(angularVelocity) >= 0.025) {
          currentAngle += angularVelocity * dtMs;
          const decay = Math.pow(0.92, dtMs / 16.667);
          angularVelocity *= decay;
          if (Math.abs(angularVelocity) < 0.025) {
            angularVelocity = 0;
            snapTarget = Math.round(currentAngle / STEP_DEG) * STEP_DEG;
          }
        } else if (snapTarget !== null) {
          const diff = snapTarget - currentAngle;
          if (Math.abs(diff) < 0.15) {
            currentAngle = snapTarget;
            snapTarget = null;
          } else {
            currentAngle += diff * (1 - Math.pow(0.84, dtMs / 16.667));
          }
        } else if (!prefersReducedMotion && !isHovered && !isFocusWithin && now >= autoResumeAt) {
          currentAngle -= (dtMs / 1000) * 8.5;
        }
      }

      renderRing();
      renderTiltAndParallax();
      window.requestAnimationFrame(tickShowcase);
    };

    computeRadius();
    renderRing();
    window.addEventListener('resize', computeRadius, { passive: true });
    window.requestAnimationFrame(tickShowcase);
  }

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener('click', () => stepLightbox(-1));
  if (lightboxNext) lightboxNext.addEventListener('click', () => stepLightbox(1));

  document.querySelectorAll('[data-lightbox-close]').forEach((el) => {
    el.addEventListener('click', closeLightbox);
  });

  document.addEventListener('keydown', (event) => {
    if (!lightbox || lightbox.hidden) return;
    if (event.key === 'Escape') {
      closeLightbox();
    } else if (event.key === 'ArrowLeft') {
      stepLightbox(-1);
    } else if (event.key === 'ArrowRight') {
      stepLightbox(1);
    }
  });

  /* -----------------------------------------------------------------------
     4b. Case Study Deliverable Tabs (Campaign Creatives / Carousel / Reels)
     ----------------------------------------------------------------------- */
  document.querySelectorAll('.case-media-panel').forEach((container) => {
    const panelTabs = Array.from(container.querySelectorAll('[data-case-tab]'));
    const panels = Array.from(container.querySelectorAll('[data-case-panel]'));

    panelTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const targetId = tab.getAttribute('data-case-tab');
        if (!targetId) return;

        panelTabs.forEach((btn) => {
          const isTarget = btn === tab;
          btn.classList.toggle('is-active', isTarget);
          btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
        });

        panels.forEach((panel) => {
          const shouldHide = panel.getAttribute('data-case-panel') !== targetId;
          panel.hidden = shouldHide;
          if (shouldHide) {
            panel.querySelectorAll('video').forEach((vid) => {
              vid.pause();
              vid.currentTime = 0;
            });
          }
        });
      });
    });
  });

  /* -----------------------------------------------------------------------
     4b-2. Demo Showcase Tabs (Demo Ads / Demo Websites) & Live Preview
     ----------------------------------------------------------------------- */
  const demoTabs = Array.from(document.querySelectorAll('[data-demo-tab]'));
  const demoPanels = Array.from(document.querySelectorAll('[data-demo-panel]'));
  const demoSection = document.getElementById('demo-ads');

  const activateDemoTab = (tabKey) => {
    if (!demoTabs.length || !demoPanels.length) return;
    demoTabs.forEach((btn) => {
      const isTarget = btn.getAttribute('data-demo-tab') === tabKey;
      btn.classList.toggle('is-active', isTarget);
      btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    });

    demoPanels.forEach((panel) => {
      const isTarget = panel.getAttribute('data-demo-panel') === tabKey;
      panel.hidden = !isTarget;
      if (!isTarget) {
        panel.querySelectorAll('[data-preview-iframe]').forEach((frame) => {
          frame.removeAttribute('src');
        });
        panel.querySelectorAll('[data-preview-frame-wrap]').forEach((wrap) => {
          wrap.hidden = true;
        });
        panel.querySelectorAll('[data-preview-poster]').forEach((poster) => {
          poster.hidden = false;
        });
        panel.querySelectorAll('[data-live-preview-toggle]').forEach((toggle) => {
          toggle.textContent = 'Preview Live Here';
        });
      }
    });

    if (tabKey === 'ads') {
      window.requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
      });
    }
  };

  demoTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.getAttribute('data-demo-tab');
      if (key) activateDemoTab(key);
    });
  });

  document.querySelectorAll('a[href="#demo-websites"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (!demoSection) return;
      event.preventDefault();
      activateDemoTab('websites');
      demoSection.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      history.replaceState(null, '', '#demo-websites');
    });
  });

  document.querySelectorAll('a[href="#demo-ads"]').forEach((link) => {
    link.addEventListener('click', () => {
      activateDemoTab('ads');
    });
  });

  if (window.location.hash === '#demo-websites') {
    activateDemoTab('websites');
  }

  document.querySelectorAll('[data-live-preview-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.demo-website-card');
      if (!card) return;
      const poster = card.querySelector('[data-preview-poster]');
      const frameWrap = card.querySelector('[data-preview-frame-wrap]');
      const iframe = card.querySelector('[data-preview-iframe]');
      const url = btn.getAttribute('data-preview-url');
      if (!poster || !frameWrap || !iframe || !url) return;

      const showingLive = !frameWrap.hidden;
      if (showingLive) {
        iframe.removeAttribute('src');
        frameWrap.hidden = true;
        poster.hidden = false;
        btn.textContent = 'Preview Live Here';
      } else {
        iframe.src = url;
        poster.hidden = true;
        frameWrap.hidden = false;
        btn.textContent = 'Back to Overview';
      }
    });
  });


  if (!prefersReducedMotion) {
    document.querySelectorAll('.case-reel-card').forEach((card) => {
      const vid = card.querySelector('video');
      if (!vid) return;
      card.addEventListener('mouseenter', () => {
        const playPromise = vid.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      });
      card.addEventListener('mouseleave', () => {
        vid.pause();
        vid.currentTime = 0;
      });
    });
  }

  /* -----------------------------------------------------------------------
     4c. FAQ Accordion (Single-open behavior)
     ----------------------------------------------------------------------- */
  const faqItems = Array.from(document.querySelectorAll('#faq-list .faq-item'));
  faqItems.forEach((item) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      faqItems.forEach((other) => {
        if (other !== item && other.open) {
          other.open = false;
        }
      });
    });
  });

  /* -----------------------------------------------------------------------
     5. Testimonials Carousel
     ----------------------------------------------------------------------- */
  const slides = Array.from(document.querySelectorAll('.testimonial-card'));
  const dots = Array.from(document.querySelectorAll('.carousel-dot'));
  const prevSlideBtn = document.getElementById('testimonial-prev');
  const nextSlideBtn = document.getElementById('testimonial-next');
  const counterEl = document.getElementById('testimonial-counter');
  let currentSlide = 0;

  const setSlide = (index) => {
    if (!slides.length) return;
    currentSlide = (index + slides.length) % slides.length;

    slides.forEach((slide, i) => {
      const active = i === currentSlide;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
    });

    dots.forEach((dot, i) => {
      const active = i === currentSlide;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (counterEl) {
      counterEl.textContent = `${String(currentSlide + 1).padStart(2, '0')} / ${String(
        slides.length
      ).padStart(2, '0')}`;
    }
  };

  if (prevSlideBtn) prevSlideBtn.addEventListener('click', () => setSlide(currentSlide - 1));
  if (nextSlideBtn) nextSlideBtn.addEventListener('click', () => setSlide(currentSlide + 1));

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const target = Number(dot.dataset.slide || 0);
      setSlide(target);
    });
  });

  /* -----------------------------------------------------------------------
     6. Consultation Form Validation & Netlify Submission
     ----------------------------------------------------------------------- */
  const form = document.getElementById('consultation-form');
  const successPanel = document.getElementById('form-success');
  const successGreeting = document.getElementById('success-greeting');
  const resetFormBtn = document.getElementById('reset-form-btn');
  const submitBtn = document.getElementById('submit-btn');

  if (form) {
    const nameInput = document.getElementById('lead-name');
    const phoneInput = document.getElementById('lead-phone');
    const businessInput = document.getElementById('lead-business');
    const serviceInput = document.getElementById('lead-service');
    const budgetInput = document.getElementById('lead-budget');
    const messageInput = document.getElementById('lead-message');
    const websiteInput = document.getElementById('lead-website');

    const errorName = document.getElementById('error-name');
    const errorPhone = document.getElementById('error-phone');
    const errorBusiness = document.getElementById('error-business');
    const errorService = document.getElementById('error-service');
    const errorForm = document.getElementById('error-form');

    let isSubmitting = false;

    const clearFieldError = (input, errorEl) => {
      if (input) input.removeAttribute('aria-invalid');
      if (errorEl) errorEl.textContent = '';
    };

    const setFieldError = (input, errorEl, message) => {
      if (input) input.setAttribute('aria-invalid', 'true');
      if (errorEl) errorEl.textContent = message;
    };

    const showFormError = (message) => {
      if (!errorForm) return;
      errorForm.textContent = message;
      errorForm.hidden = false;
    };

    const clearFormError = () => {
      if (!errorForm) return;
      errorForm.textContent = '';
      errorForm.hidden = true;
    };

    [
      [nameInput, errorName],
      [phoneInput, errorPhone],
      [businessInput, errorBusiness],
      [serviceInput, errorService],
    ].forEach(([input, errorEl]) => {
      if (!input) return;
      input.addEventListener('input', () => {
        clearFieldError(input, errorEl);
        clearFormError();
      });
      input.addEventListener('change', () => {
        clearFieldError(input, errorEl);
        clearFormError();
      });
    });

    const isValidPhone = (phoneRaw) => {
      const trimmed = phoneRaw.trim();
      if (trimmed.length < 8 || trimmed.length > 25) return false;
      if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return false;
      const digits = trimmed.replace(/\D/g, '');
      if (/^(\d)\1+$/.test(digits)) return false;
      if (/^(?:91|0)?[6-9]\d{9}$/.test(digits)) return true;
      return trimmed.startsWith('+') && digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0');
    };

    const validateForm = () => {
      let valid = true;
      let firstInvalid = null;

      const nameVal = nameInput ? nameInput.value.trim() : '';
      if (nameVal.length < 2) {
        setFieldError(nameInput, errorName, 'Please enter your full name.');
        valid = false;
        firstInvalid = firstInvalid || nameInput;
      } else {
        clearFieldError(nameInput, errorName);
      }

      const phoneRaw = phoneInput ? phoneInput.value.trim() : '';
      if (!isValidPhone(phoneRaw)) {
        setFieldError(
          phoneInput,
          errorPhone,
          'Please enter a valid Indian or international phone / WhatsApp number.'
        );
        valid = false;
        firstInvalid = firstInvalid || phoneInput;
      } else {
        clearFieldError(phoneInput, errorPhone);
      }

      clearFieldError(businessInput, errorBusiness);

      const serviceVal = serviceInput ? serviceInput.value : '';
      if (!serviceVal) {
        setFieldError(serviceInput, errorService, 'Please select the service you need.');
        valid = false;
        firstInvalid = firstInvalid || serviceInput;
      } else {
        clearFieldError(serviceInput, errorService);
      }

      if (firstInvalid) firstInvalid.focus();
      return valid;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (isSubmitting) return;
      clearFormError();
      if (!validateForm()) return;

      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending Request...';
      }

      const nameVal = nameInput ? nameInput.value.trim() : '';
      const payload = {
        name: nameVal,
        phone: phoneInput ? phoneInput.value.trim() : '',
        business: businessInput ? businessInput.value.trim() : '',
        service: serviceInput ? serviceInput.value.trim() : '',
        budget: budgetInput ? budgetInput.value.trim() : '',
        message: messageInput ? messageInput.value.trim() : '',
        website: websiteInput ? websiteInput.value.trim() : '',
      };

      try {
        const response = await fetch('/.netlify/functions/submit-lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        let result = {};
        try {
          result = await response.json();
        } catch {
          result = {};
        }

        if (!response.ok || !result.ok) {
          showFormError(
            result.error ||
              'We could not submit your request right now. Please try again or message us on WhatsApp.'
          );
          return;
        }

        if (successGreeting) {
          successGreeting.textContent = `Thanks ${nameVal}, we'll contact you on WhatsApp shortly`;
        }
        form.reset();
        form.hidden = true;
        if (successPanel) {
          successPanel.hidden = false;
          successPanel.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'nearest',
          });
        }
      } catch {
        showFormError(
          'Network error while sending your request. Please check your connection or message us on WhatsApp.'
        );
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Book My Free Consultation';
        }
      }
    });

    if (resetFormBtn) {
      resetFormBtn.addEventListener('click', () => {
        form.reset();
        clearFormError();
        [
          [nameInput, errorName],
          [phoneInput, errorPhone],
          [businessInput, errorBusiness],
          [serviceInput, errorService],
        ].forEach(([input, errorEl]) => clearFieldError(input, errorEl));
        if (successPanel) successPanel.hidden = true;
        form.hidden = false;
        if (nameInput) nameInput.focus();
      });
    }
  }
})();
