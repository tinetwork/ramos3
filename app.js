/**
 * RAMOS TRANSPORTATION - INTERACTIVE WEB APP CONTROLLER
 */

document.addEventListener("DOMContentLoaded", () => {
  // --- STATE & CONSTANTS ---
  const form = document.getElementById("bookingForm");
  const detailsToggle = document.getElementById("detailsToggle");
  const expandedFields = document.getElementById("expandedFields");
  const estimateValue = document.getElementById("estimateValue");
  const statusText = document.getElementById("statusText");
  const submitLabel = document.getElementById("submitLabel");
  const payerInput = document.getElementById("payer");
  const serviceInput = document.getElementById("selectedService");
  const passengerInput = document.getElementById("selectedPassengerNeeds");
  const confirmationDialog = document.getElementById("confirmationDialog");
  const confirmationMessage = document.getElementById("confirmationMessage");
  const closeDialog = document.getElementById("closeDialog");
  
  // Theme elements
  const themeToggle = document.getElementById("themeToggle");
  
  // Dispatch Sim elements
  const simDispatchBtn = document.getElementById("simDispatchBtn");
  const logsContainer = document.getElementById("logsContainer");
  const bar1 = document.getElementById("bar-1");
  const label1 = document.getElementById("label-progress-1");
  const status1 = document.getElementById("status-1");
  const eta1 = document.getElementById("eta-1");
  const bar2 = document.getElementById("bar-2");
  const label2 = document.getElementById("label-progress-2");
  const status2 = document.getElementById("status-2");
  const eta2 = document.getElementById("eta-2");

  // Map elements
  const mapRegions = document.querySelectorAll(".map-region");
  const mapTooltip = document.getElementById("mapTooltip");
  const legendItems = document.querySelectorAll(".legend-item");

  // Base Prices for Services
  const basePrices = {
    "Ride only: standard curb-to-curb": 95,
    "Ride only: door-to-door assistance": 125,
    "Medical appointment ride": 120,
    "Ride only: mobility assistance": 135,
    "Legal or deposition ride": 145,
    "Ride + appointment support": 175
  };

  const isStaticPreview = true; // Always running in static preview on GitHub Pages

  // --- THEME ENGINE ---
  function initTheme() {
    const savedTheme = localStorage.getItem("ramos-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    
    if (savedTheme === "dark" || (!savedTheme && prefersDark)) {
      document.body.classList.add("dark-theme");
    } else {
      document.body.classList.remove("dark-theme");
    }
  }

  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark-theme");
    const currentTheme = document.body.classList.contains("dark-theme") ? "dark" : "light";
    localStorage.setItem("ramos-theme", currentTheme);
  });

  // --- FORM INPUT UTILITIES ---
  function nextBusinessDate() {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    if (date.getDay() === 0) date.setDate(date.getDate() + 1); // Sunday -> Monday
    if (date.getDay() === 6) date.setDate(date.getDate() + 2); // Saturday -> Monday
    return date.toISOString().slice(0, 10);
  }

  function seedDefaults() {
    if (form) {
      form.elements.date.value = nextBusinessDate();
      form.elements.time.value = "09:00";
    }
  }

  // --- REAL-TIME ESTIMATOR ENGINE ---
  function inferDistance() {
    const pickup = form.elements.pickup.value.trim();
    const dropoff = form.elements.dropoff.value.trim();
    if (!pickup || !dropoff) return 8; // Default mock distance
    
    const combined = `${pickup} ${dropoff}`.toLowerCase();
    if (combined.includes("hospital") || combined.includes("surgery") || combined.includes("medical center")) return 16;
    if (combined.includes("therapy") || combined.includes("rehab") || combined.includes("clinic")) return 11;
    
    // Fallback: stable pseudo-random distance based on string length
    return Math.min(45, Math.max(6, Math.round((pickup.length + dropoff.length) / 6.5)));
  }

  function estimatePrice() {
    const service = serviceInput.value;
    const base = basePrices[service] || 120;
    
    // Multipliers from passenger needs
    const needs = passengerInput.value;
    let extraCharges = 0;
    
    if (needs.includes("Wheelchair passenger") || needs.includes("mobility assistance")) {
      extraCharges += 25; // ADA loading/securing fee
    }
    if (needs.includes("Spanish-speaking driver requested") || needs.includes("Language support")) {
      extraCharges += 15; // Translator/Bilingual dispatcher allocation
    }
    if (needs.includes("Passenger + escort")) {
      extraCharges += 10; // Extra companion seat
    }

    const distance = inferDistance();
    const perMileFee = 3.50;
    const baseIncludedMiles = 8;
    const distanceCharge = Math.max(0, distance - baseIncludedMiles) * perMileFee;

    const total = Math.round(base + extraCharges + distanceCharge);
    
    // Sparkle anim for price
    if (estimateValue.textContent !== `$${total}`) {
      estimateValue.style.transform = "scale(1.15)";
      setTimeout(() => {
        estimateValue.style.transform = "scale(1)";
      }, 150);
    }
    
    estimateValue.textContent = `$${total}`;
    return { amount: total, distance };
  }

  // --- INTERACTIVE CARD SELECTORS ---
  
  // Service Cards Selection
  const serviceCards = document.querySelectorAll(".service-card");
  serviceCards.forEach(card => {
    card.addEventListener("click", () => {
      serviceCards.forEach(c => c.classList.remove("active"));
      card.classList.add("active");
      
      const val = card.getAttribute("data-service");
      serviceInput.value = val;
      
      estimatePrice();
    });
  });

  // Passenger Need Chips Selection
  const needChips = document.querySelectorAll(".need-chip");
  needChips.forEach(chip => {
    chip.addEventListener("click", () => {
      chip.classList.toggle("active");
      
      // Update passenger input list
      const activeNeeds = [];
      needChips.forEach(c => {
        if (c.classList.contains("active")) {
          activeNeeds.push(c.getAttribute("data-need"));
        }
      });
      
      passengerInput.value = activeNeeds.length > 0 ? activeNeeds.join(", ") : "1 passenger";
      estimatePrice();
    });
  });

  // Booking Tabs (Workers' Comp vs Private Pay)
  const tabButtons = document.querySelectorAll(".booking-tab");
  tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      tabButtons.forEach(b => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      
      const payerVal = btn.getAttribute("data-payer");
      payerInput.value = payerVal;
      
      updatePayerTheme(payerVal);
      estimatePrice();
    });
  });

  function updatePayerTheme(payerVal) {
    if (payerVal === "Bill workers' comp case") {
      submitLabel.textContent = "Request Booking Confirmation";
      statusText.textContent = "Case details will be transmitted to our dispatch agents. We will contact you to finalize billing credentials and scheduling details.";
    } else {
      submitLabel.textContent = "Continue to Checkout";
      statusText.textContent = "Secure checkout supports credit cards, bank transfer, and Apple Pay when live server is configured with Stripe.";
    }
  }

  // Details Toggler
  if (detailsToggle) {
    detailsToggle.addEventListener("click", () => {
      expandedFields.hidden = !expandedFields.hidden;
      detailsToggle.classList.toggle("open");
      
      const isOpen = !expandedFields.hidden;
      detailsToggle.querySelector("span").textContent = isOpen 
        ? "Hide Case Details" 
        : "Add Case Details (Claim Numbers, Case Manager, Notes)";
    });
  }

  // --- FORM ACCESSIBILITY & VALIDATION ---
  const syncAria = (el) => {
    if (el && el.setAttribute) {
      el.setAttribute('aria-invalid', el.matches(':invalid') ? 'true' : 'false');
    }
  };

  document.addEventListener("blur", (e) => {
    if (e.target.matches('input, select, textarea')) {
      syncAria(e.target);
    }
  }, true);

  // --- REGIONAL MAP INTERACTION ---
  mapRegions.forEach(region => {
    region.addEventListener("mouseover", (e) => {
      const name = region.getAttribute("data-region-name");
      const drivers = region.getAttribute("data-drivers");
      const status = region.getAttribute("data-status");
      
      mapTooltip.textContent = `${name}: ${drivers} drivers active (${status})`;
      mapTooltip.style.opacity = "1";
    });

    region.addEventListener("mousemove", (e) => {
      const paneRect = region.closest(".coverage-map-pane").getBoundingClientRect();
      const x = e.clientX - paneRect.left + 15;
      const y = e.clientY - paneRect.top + 15;
      mapTooltip.style.left = `${x}px`;
      mapTooltip.style.top = `${y}px`;
    });

    region.addEventListener("mouseleave", () => {
      mapTooltip.style.opacity = "0";
    });
  });

  // Link legend hover to map regions
  legendItems.forEach(item => {
    item.addEventListener("mouseenter", () => {
      const regionClass = `.${item.getAttribute("data-region")}-region`;
      const path = document.querySelector(regionClass);
      if (path) {
        path.style.fillOpacity = "0.35";
        path.style.strokeWidth = "3px";
        
        const name = path.getAttribute("data-region-name");
        const drivers = path.getAttribute("data-drivers");
        const status = path.getAttribute("data-status");
        
        mapTooltip.textContent = `${name}: ${drivers} drivers (${status})`;
        mapTooltip.style.opacity = "1";
        
        // center coordinates
        const rect = path.getBoundingClientRect();
        const paneRect = path.closest(".coverage-map-pane").getBoundingClientRect();
        mapTooltip.style.left = `${rect.left - paneRect.left + rect.width/2}px`;
        mapTooltip.style.top = `${rect.top - paneRect.top + rect.height/2 - 40}px`;
      }
    });

    item.addEventListener("mouseleave", () => {
      const regionClass = `.${item.getAttribute("data-region")}-region`;
      const path = document.querySelector(regionClass);
      if (path) {
        path.style.fillOpacity = "";
        path.style.strokeWidth = "";
      }
      mapTooltip.style.opacity = "0";
    });
  });

  // --- DISPATCH SIMULATOR LOOP ---
  let isSimulating = false;
  
  function addLog(message, type = "normal") {
    const log = document.createElement("div");
    log.className = `log-entry log-${type}`;
    
    const now = new Date();
    const timeStr = now.toTimeString().split(" ")[0];
    
    log.innerHTML = `<span class="log-time">${timeStr}</span><span class="log-text">${message}</span>`;
    logsContainer.appendChild(log);
    logsContainer.scrollTop = logsContainer.scrollHeight;
  }

  simDispatchBtn.addEventListener("click", () => {
    if (isSimulating) return;
    isSimulating = true;
    simDispatchBtn.disabled = true;
    simDispatchBtn.querySelector("span").textContent = "Simulation Running...";
    simDispatchBtn.style.opacity = "0.6";

    addLog("Intake simulation initialized.", "sim");

    // Phase 1 (2 seconds)
    setTimeout(() => {
      bar1.style.width = "75%";
      label1.textContent = "75% Complete";
      status1.textContent = "Arrived at destination";
      eta1.textContent = "ETA: 1 min";
      addLog("Trip #WC-2841 vehicle arrived at Core Rehab Clinic.", "normal");
    }, 2000);

    // Phase 2 (4.5 seconds)
    setTimeout(() => {
      bar2.style.width = "40%";
      label2.textContent = "40% Complete";
      status2.textContent = "Passenger picked up";
      eta2.textContent = "ETA: 9 mins";
      addLog("Trip #IME-7782 driver completed patient identity confirmation.", "normal");
      addLog("Trip #IME-7782 vehicle en-route to Apex IME Diagnostics.", "normal");
    }, 4500);

    // Phase 3 (7 seconds)
    setTimeout(() => {
      bar1.style.width = "100%";
      label1.textContent = "100% Complete";
      status1.textContent = "Completed";
      status1.className = "ride-status status-completed";
      eta1.textContent = "-";
      addLog("Trip #WC-2841 patient handoff complete. Handoff signature captured.", "normal");
      addLog("Trip #WC-2841 marked COMPLETED in dispatch console.", "system");
    }, 7000);

    // Phase 4 (9.5 seconds)
    setTimeout(() => {
      bar2.style.width = "70%";
      label2.textContent = "70% Complete";
      status2.textContent = "Approaching highway exit";
      eta2.textContent = "ETA: 4 mins";
      addLog("Trip #IME-7782 vehicle coordinates update (Interstate 10, Mile 84).", "normal");
    }, 9500);

    // Final Phase (12 seconds)
    setTimeout(() => {
      addLog("Simulation cycle completed. Resetting panel state.", "sim");
      isSimulating = false;
      simDispatchBtn.disabled = false;
      simDispatchBtn.querySelector("span").textContent = "Simulate Trip Dispatch";
      simDispatchBtn.style.opacity = "1";
    }, 12000);
  });

  // --- FORM SUBMIT (MOCK DATABASE & CONFIRMATION) ---
  if (form) {
    form.addEventListener("input", estimatePrice);
    
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      
      const submitBtn = document.getElementById("submitBtn");
      const originalText = submitLabel.textContent;
      
      submitBtn.disabled = true;
      submitLabel.textContent = "Transmitting Request to Dispatch...";
      submitBtn.style.opacity = "0.7";
      
      const pickup = form.elements.pickup.value.trim();
      const dropoff = form.elements.dropoff.value.trim();
      const date = form.elements.date.value;
      const time = form.elements.time.value;
      const service = serviceInput.value;
      const needs = passengerInput.value;
      const payer = payerInput.value;
      const estimate = estimateValue.textContent;
      
      const bookingId = `RIT-NEMT-${Math.floor(100000 + Math.random() * 900000)}`;
      
      // Save details to localStorage for verification
      const bookingData = {
        bookingId,
        pickup,
        dropoff,
        date,
        time,
        service,
        needs,
        payer,
        estimate,
        createdAt: new Date().toISOString()
      };
      
      localStorage.setItem("ramos-nemt-booking", JSON.stringify(bookingData));
      
      // Simulate database call and redirect to success.html
      setTimeout(() => {
        window.location.href = "success.html";
      }, 1200);
    });
  }

  if (closeDialog) {
    closeDialog.addEventListener("click", () => {
      confirmationDialog.close();
    });
  }

  // Smooth scroll helper
  document.querySelectorAll("[data-scroll-target='book']").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = document.getElementById("book");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState(null, "", "#book");
      }
    });
  });

  // --- PROGRESSIVE ENHANCEMENT: FALLBACK SCROLL REVEALS ---
  // If CSS View Timeline isn't supported, we animate using IntersectionObserver
  if (!CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) {
    const observerOptions = {
      root: null,
      threshold: 0.15,
      rootMargin: "0px 0px -50px 0px"
    };

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("reveal-visible");
          observer.unobserve(entry.target); // Trigger only once
        }
      });
    }, observerOptions);

    const sectionsToAnimate = [
      ".services-overview",
      ".audiences-section",
      ".dispatch-section",
      ".coverage-section",
      ".faq-section"
    ];

    sectionsToAnimate.forEach(selector => {
      const el = document.querySelector(selector);
      if (el) {
        // Setup visual styling states for fallback
        el.style.opacity = "0";
        el.style.transform = "translateY(30px)";
        el.style.transition = "opacity 0.8s ease, transform 0.8s ease";
        
        // Define active visual rule
        const style = document.createElement("style");
        style.textContent = `
          ${selector}.reveal-visible {
            opacity: 1 !important;
            transform: translateY(0) !important;
          }
        `;
        document.head.appendChild(style);

        revealObserver.observe(el);
      }
    });
  }

  // --- INITIALIZE RUNS ---
  initTheme();
  seedDefaults();
  estimatePrice();
  updatePayerTheme(payerInput.value);
});
