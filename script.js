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

  document.querySelectorAll('[data-lightbox-src]').forEach((trigger) => {
    trigger.addEventListener('click', () => openLightbox(trigger));
  });

  // Hover silent video preview on desktop Demo Ads cards
  if (!prefersReducedMotion) {
    document.querySelectorAll('.demo-video-card').forEach((card) => {
      const vid = card.querySelector('video');
      if (!vid) return;
      card.addEventListener('mouseenter', () => {
        const p = vid.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      });
      card.addEventListener('mouseleave', () => {
        vid.pause();
        vid.currentTime = 0;
      });
    });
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
     4b. Case Study Deliverable Tabs (Campaign Creatives / Carousel Post)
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
          panel.hidden = panel.getAttribute('data-case-panel') !== targetId;
        });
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
