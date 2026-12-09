/* ==========================================================================
   V Brothers AI Consulting — Interactive App Logic
   Trilingual (EN / RU / UK), ROI Calculator, AI Webmaster Simulator,
   Case Studies, Insights Modals, 3-Step Audit Funnel -> +1 483 925 0568 / Telegram
   ========================================================================== */

(function () {
  "use strict";

  const CONFIG = {
    PHONE_RAW: "+14839250568",
    WHATSAPP_NUM: "14839250568",
    TELEGRAM_URL: "https://t.me/+380963340093",
    YOUTUBE_VIDEOS: {
      visibility: {
        en: { id: "c82FebrWPd4", dur: "2:28", poster: "assets/images/vid-visibility-en.jpg" },
        ru: { id: "CYQaTArPmio", dur: "2:35", poster: "assets/images/vid-visibility-ru.jpg" },
        uk: { id: "DwnpcXrLmvI", dur: "2:45", poster: "assets/images/vid-visibility-uk.jpg" }
      },
      webmaster: {
        en: { id: "htJidmyCTvQ", dur: "2:34", poster: "assets/images/vid-webmaster-en.jpg" },
        ru: { id: "5igt9aWc4Gk", dur: "2:50", poster: "assets/images/vid-webmaster-ru.jpg" },
        uk: { id: "xXLnN8eKCYM", dur: "2:57", poster: "assets/images/vid-webmaster-uk.jpg" }
      }
    },
    // Optional: plug in a Cloudflare Worker / Formspree / V Brothers webhook URL when deploying
    FORM_WEBHOOK_URL: ""
  };

  const T = window.VB_TRANSLATIONS || {};
  let currentLang = "en";
  let activeVideoKey = "visibility";
  let cinemaPlaying = false;

  // Simulator state
  const simState = {
    quota: 19,
    version: 0, // 0 => v1.0, 1 => v1.1, ...
    activeScenario: null,
    applied: { pricing: false, promo: false, hours: false },
    timers: []
  };

  // Audit form state
  let currentStep = 1;
  let lastBriefText = "";

  /* ---------- Utilities ---------- */
  function getByPath(obj, path) {
    return path.split(".").reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);
  }

  function tr(path, fallback = "") {
    const val = getByPath(T[currentLang], path);
    if (val !== undefined) return val;
    const enVal = getByPath(T.en, path);
    return enVal !== undefined ? enVal : fallback;
  }

  function formatMoney(num) {
    return "$" + Math.round(num).toLocaleString("en-US");
  }

  function detectInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get("lang") || "").toLowerCase();
    if (q === "ru") return "ru";
    if (q === "uk" || q === "ua") return "uk";
    if (q === "en") return "en";
    try {
      const saved = localStorage.getItem("vb_lang");
      if (saved && T[saved]) return saved;
    } catch (_) {}
    return "en";
  }

  /* ---------- Trilingual Engine ---------- */
  function applyLanguage(lang, updateUrl = true) {
    if (!T[lang]) lang = "en";
    currentLang = lang;
    document.documentElement.lang = lang === "uk" ? "uk" : lang;

    try { localStorage.setItem("vb_lang", lang); } catch (_) {}

    if (updateUrl && window.history && window.history.replaceState) {
      const url = new URL(window.location.href);
      if (lang === "en") {
        url.searchParams.delete("lang");
      } else {
        url.searchParams.set("lang", lang);
      }
      window.history.replaceState({}, "", url.toString());
    }

    // Update page title & meta description
    document.title = tr("meta.title", document.title);
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", tr("meta.desc"));

    // Update switcher buttons
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const isActive = btn.dataset.lang === lang;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    // Translate static text nodes
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = tr(key);
      if (val !== undefined && val !== "") {
        el.textContent = val;
      }
    });

    // Translate placeholders
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      const val = tr(key);
      if (val) el.setAttribute("placeholder", val);
    });

    // Re-render dynamic modules in active language
    updateRoiCalculator();
    renderSimPreview(false);
    updateVideoShowcase(false);
  }

  /* ---------- Sticky Header & Mobile Drawer ---------- */
  function initHeader() {
    const header = document.getElementById("siteHeader");
    const menuBtn = document.getElementById("mobileMenuBtn");
    const drawer = document.getElementById("mobileDrawer");

    const onScroll = () => {
      header.classList.toggle("scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", () => {
        const open = drawer.hasAttribute("hidden");
        if (open) {
          drawer.removeAttribute("hidden");
          menuBtn.setAttribute("aria-expanded", "true");
        } else {
          drawer.setAttribute("hidden", "");
          menuBtn.setAttribute("aria-expanded", "false");
        }
      });

      drawer.querySelectorAll(".mobile-link").forEach((link) => {
        link.addEventListener("click", () => {
          drawer.setAttribute("hidden", "");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  /* ---------- Interactive ROI Calculator ---------- */
  function getRoiNumbers() {
    const staff = Number(document.getElementById("roiStaff").value);
    const hours = Number(document.getElementById("roiHours").value);
    const rate = Number(document.getElementById("roiRate").value);
    const annualHours = staff * hours * 52;
    const annualCost = annualHours * rate;
    const monthlyCost = annualCost / 12;
    // Typical focused API pipeline investment benchmark ~$7,500 -> realistic payback weeks
    const paybackWeeks = Math.max(3, Math.min(26, Math.round(7500 / Math.max(1, annualCost / 52))));
    return { staff, hours, rate, annualHours, annualCost, monthlyCost, paybackWeeks };
  }

  function updateRoiCalculator() {
    const staffEl = document.getElementById("roiStaff");
    if (!staffEl) return;

    const r = getRoiNumbers();
    document.getElementById("roiStaffOut").textContent = String(r.staff);
    document.getElementById("roiHoursOut").textContent = `${r.hours} ${tr("roi.hrUnit", "h")}`;
    document.getElementById("roiRateOut").textContent = `$${r.rate}${tr("roi.rateUnit", "/hr")}`;
    document.getElementById("roiAnnualOut").textContent = formatMoney(r.annualCost);
    document.getElementById("roiMonthlyOut").textContent = formatMoney(r.monthlyCost);
    document.getElementById("roiHoursYearOut").textContent = tr("roi.hoursYearTpl")
      .replace("{hours}", r.annualHours.toLocaleString("en-US"));
    document.getElementById("roiPaybackOut").textContent = tr("roi.weeksTpl")
      .replace("{weeks}", String(r.paybackWeeks));

    // Update tactile gauge bar (scales cleanly up to $250k in-house benchmark)
    const barFill = document.getElementById("roiBarFill");
    if (barFill) {
      const pct = Math.max(8, Math.min(100, Math.round((r.annualCost / 250000) * 100)));
      barFill.style.width = `${pct}%`;
    }

    // Update custom slider track fill gradient
    ["roiStaff", "roiHours", "roiRate"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const pct = ((Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100;
      el.style.background = `linear-gradient(90deg, #E2B880 ${pct}%, rgba(246, 244, 238, 0.18) ${pct}%)`;
    });
  }

  function initRoiCalculator() {
    ["roiStaff", "roiHours", "roiRate"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", updateRoiCalculator);
    });

    const attachBtn = document.getElementById("roiUseInAudit");
    if (attachBtn) {
      attachBtn.addEventListener("click", () => {
        const r = getRoiNumbers();
        const summary = tr("roi.attachedTpl")
          .replace("{annual}", formatMoney(r.annualCost))
          .replace("{hours}", r.annualHours.toLocaleString("en-US"))
          .replace("{staff}", String(r.staff));

        document.getElementById("auditRoiAttached").value =
          `${formatMoney(r.annualCost)}/yr (${r.annualHours} hrs/yr, ${r.staff} staff @ $${r.rate}/hr)`;
        document.getElementById("roiAttachedText").textContent = summary;
        document.getElementById("roiAttachedBanner").removeAttribute("hidden");

        // Pre-select Workflow & API Automation
        const autoRadio = document.querySelector('input[name="goal"][value="Workflow & API Automation"]');
        if (autoRadio) autoRadio.checked = true;

        document.getElementById("audit").scrollIntoView({ behavior: "smooth" });
        setAuditStep(2);
      });
    }
  }

  /* ---------- Interactive AI Webmaster Studio Simulator ---------- */
  function clearSimTimers() {
    simState.timers.forEach((t) => clearTimeout(t));
    simState.timers = [];
  }

  function flashEl(el) {
    if (!el) return;
    el.classList.remove("flash-updated");
    void el.offsetWidth;
    el.classList.add("flash-updated");
  }

  function renderSimPreview(animateFlash) {
    const simDict = tr("webmaster.sim");
    if (!simDict) return;
    const base = simDict.mockBase;
    const upd = simDict.mockUpdated;

    document.getElementById("simQuota").textContent = `${simState.quota} / 20`;
    document.getElementById("simVersionTag").textContent = `v1.${simState.version}`;
    document.getElementById("simRollbackBtn").disabled = simState.version === 0;

    // Promo bar
    const promoBar = document.getElementById("mockPromoBar");
    document.getElementById("mockPromoText").textContent = base.promo;
    if (simState.applied.promo) {
      promoBar.removeAttribute("hidden");
      if (animateFlash && simState.activeScenario === "promo") flashEl(promoBar);
    } else {
      promoBar.setAttribute("hidden", "");
    }

    // Static baseline texts
    document.getElementById("mockTag").textContent = base.tag;
    document.getElementById("mockHeading").textContent = base.heading;
    document.getElementById("mockSub").textContent = base.sub;
    document.getElementById("mockPriceLbl").textContent = base.priceLbl;
    document.getElementById("mockPhoneVal").textContent = base.phoneVal;

    // Pricing state
    const priceCard = document.getElementById("mockPriceCard");
    document.getElementById("mockPriceVal").textContent = simState.applied.pricing ? upd.priceVal : base.priceVal;
    document.getElementById("mockPriceNote").textContent = simState.applied.pricing ? upd.priceNote : base.priceNote;
    if (animateFlash && simState.activeScenario === "pricing") flashEl(priceCard);

    // Hours & 24/7 dispatch state
    const hoursEl = document.getElementById("mockHours");
    hoursEl.textContent = simState.applied.hours ? upd.hours : base.hours;
    document.getElementById("mockDispatchLbl").textContent = simState.applied.hours ? upd.dispatchLbl : base.dispatchLbl;
    document.getElementById("mockDispatchNote").textContent = simState.applied.hours ? upd.dispatchNote : base.dispatchNote;
    if (animateFlash && simState.activeScenario === "hours") flashEl(hoursEl);

    // Diff strip & status text if idle
    const diffText = document.getElementById("mockDiffText");
    const statusText = document.getElementById("simStatusText");
    const verStr = `1.${simState.version}`;

    if (simState.version === 0) {
      diffText.textContent = tr("webmaster.diffDefault");
      if (!simState.activeScenario) statusText.textContent = tr("webmaster.simReady");
    } else if (simState.activeScenario === "pricing") {
      diffText.textContent = simDict.diffPricing.replace("{ver}", verStr);
      statusText.textContent = simDict.deployedPricing.replace("{ver}", verStr);
    } else if (simState.activeScenario === "promo") {
      diffText.textContent = simDict.diffPromo.replace("{ver}", verStr);
      statusText.textContent = simDict.deployedPromo.replace("{ver}", verStr);
    } else if (simState.activeScenario === "hours") {
      diffText.textContent = simDict.diffHours.replace("{ver}", verStr);
      statusText.textContent = simDict.deployedHours.replace("{ver}", verStr);
    }
  }

  function runSimScenario(key, btn) {
    clearSimTimers();
    const simDict = tr("webmaster.sim");
    const wave = document.getElementById("simWave");
    const statusText = document.getElementById("simStatusText");
    const liveBadge = document.getElementById("simLiveBadge");

    document.querySelectorAll(".sim-scenario-btn").forEach((b) => b.classList.remove("active"));
    if (btn) btn.classList.add("active");

    wave.removeAttribute("hidden");
    statusText.textContent = simDict.listening;
    liveBadge.textContent = tr("webmaster.badgeDeploying");

    simState.timers.push(setTimeout(() => {
      statusText.textContent = tr("webmaster.sim").applying;
    }, 650));

    simState.timers.push(setTimeout(() => {
      wave.setAttribute("hidden", "");
      if (!simState.applied[key]) {
        simState.applied[key] = true;
        simState.version += 1;
        simState.quota = Math.max(0, simState.quota - 1);
      }
      simState.activeScenario = key;
      liveBadge.textContent = tr("webmaster.badgeLive");
      renderSimPreview(true);
    }, 1350));
  }

  function initSimulator() {
    document.querySelectorAll(".sim-scenario-btn").forEach((btn) => {
      btn.addEventListener("click", () => runSimScenario(btn.dataset.scenario, btn));
    });

    const rbBtn = document.getElementById("simRollbackBtn");
    if (rbBtn) {
      rbBtn.addEventListener("click", () => {
        clearSimTimers();
        simState.applied = { pricing: false, promo: false, hours: false };
        simState.version = 0;
        simState.activeScenario = null;
        document.getElementById("simWave").setAttribute("hidden", "");
        document.getElementById("simLiveBadge").textContent = tr("webmaster.badgeLive");
        document.querySelectorAll(".sim-scenario-btn").forEach((b) => b.classList.remove("active"));
        renderSimPreview(false);
        document.getElementById("simStatusText").textContent = tr("webmaster.sim").rolledBack;
      });
    }
  }

  /* ---------- Case Studies Switcher ---------- */
  function initCaseTabs() {
    const tabs = document.querySelectorAll(".case-tab");
    const panels = document.querySelectorAll(".case-panel");

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.case;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", String(active));
        });
        panels.forEach((p) => {
          const match = p.dataset.casePanel === target;
          p.classList.toggle("active", match);
          if (match) p.removeAttribute("hidden");
          else p.setAttribute("hidden", "");
        });
      });
    });

    // Prefill audit goal from Case / Training CTAs
    document.querySelectorAll("[data-case-prefill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.casePrefill;
        let goalVal = "Workflow & API Automation";
        if (kind === "training") goalVal = "Hands-On Team AI Workshop";
        const radio = document.querySelector(`input[name="goal"][value="${goalVal}"]`);
        if (radio) radio.checked = true;
      });
    });
  }

  /* ---------- Modals (Insights & Video Walkthrough) ---------- */
  function openInsightModal(slug) {
    const articles = tr("insights.articles");
    const art = articles && articles[slug];
    if (!art) return;

    document.getElementById("insightModalImg").src = art.img;
    document.getElementById("insightModalImg").alt = art.title;
    document.getElementById("insightModalBadge").textContent = art.badge;
    document.getElementById("insightModalTitle").textContent = art.title;

    const body = document.getElementById("insightModalBody");
    body.innerHTML = "";
    art.paragraphs.forEach((pText) => {
      const p = document.createElement("p");
      p.textContent = pText;
      body.appendChild(p);
    });
    if (art.bullets && art.bullets.length) {
      const ul = document.createElement("ul");
      art.bullets.forEach((bText) => {
        const li = document.createElement("li");
        li.textContent = bText;
        ul.appendChild(li);
      });
      body.appendChild(ul);
    }

    document.getElementById("insightModal").removeAttribute("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeAllModals() {
    document.querySelectorAll(".modal-backdrop").forEach((m) => m.setAttribute("hidden", ""));
    const ytFrame = document.getElementById("ytGuideFrame");
    if (ytFrame) ytFrame.src = "";
    document.body.style.overflow = "";
  }

  function initModals() {
    document.querySelectorAll("[data-insight]").forEach((btn) => {
      btn.addEventListener("click", () => openInsightModal(btn.dataset.insight));
    });

    const vidBtn = document.getElementById("openVideoGuideBtn");
    if (vidBtn) {
      vidBtn.addEventListener("click", () => {
        const ytFrame = document.getElementById("ytGuideFrame");
        const vObj = CONFIG.YOUTUBE_VIDEOS.webmaster[currentLang] || CONFIG.YOUTUBE_VIDEOS.webmaster.en;
        ytFrame.src = `https://www.youtube.com/embed/${vObj.id}?autoplay=1&rel=0&modestbranding=1`;
        document.getElementById("videoModal").removeAttribute("hidden");
        document.body.style.overflow = "hidden";
      });
    }

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", closeAllModals);
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeAllModals();
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllModals();
    });
  }

  /* ---------- 3-Step Audit Funnel ---------- */
  function setAuditStep(step) {
    currentStep = step;
    document.querySelectorAll(".form-step").forEach((el) => {
      const s = Number(el.dataset.step);
      if (s === step) {
        el.removeAttribute("hidden");
        el.classList.add("active");
      } else {
        el.setAttribute("hidden", "");
        el.classList.remove("active");
      }
    });

    document.querySelectorAll("[data-step-dot]").forEach((dot) => {
      const s = Number(dot.dataset.stepDot);
      dot.classList.toggle("active", s === step);
      dot.classList.toggle("done", s < step);
    });
  }

  function initAuditForm() {
    const form = document.getElementById("auditForm");
    const successBox = document.getElementById("auditSuccess");
    const stepIndicator = document.getElementById("stepIndicator");
    const errEl = document.getElementById("auditError");

    document.querySelectorAll("[data-next-step]").forEach((btn) => {
      btn.addEventListener("click", () => setAuditStep(Number(btn.dataset.nextStep)));
    });
    document.querySelectorAll("[data-prev-step]").forEach((btn) => {
      btn.addEventListener("click", () => setAuditStep(Number(btn.dataset.prevStep)));
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.setAttribute("hidden", "");

      const name = (document.getElementById("auditName").value || "").trim();
      const company = (document.getElementById("auditCompany").value || "").trim();
      const contact = (document.getElementById("auditContact").value || "").trim();
      const channel = document.getElementById("auditChannel").value;
      const notes = (document.getElementById("auditNotes").value || "").trim();
      const roi = (document.getElementById("auditRoiAttached").value || "").trim();
      const goal = (form.querySelector('input[name="goal"]:checked') || {}).value || "";
      const size = (form.querySelector('input[name="size"]:checked') || {}).value || "";
      const tools = Array.from(form.querySelectorAll('input[name="tools"]:checked')).map((c) => c.value);

      if (!name || !contact) {
        errEl.textContent = tr("audit.errRequired");
        errEl.removeAttribute("hidden");
        return;
      }

      const lines = [
        tr("audit.briefHeader"),
        `Lang: ${currentLang.toUpperCase()}`,
        `Name: ${name}${company ? " (" + company + ")" : ""}`,
        `Contact: ${contact} | Preferred: ${channel}`,
        `Goal: ${goal}`,
        `Team size: ${size}`,
        tools.length ? `Stack: ${tools.join(", ")}` : null,
        roi ? `ROI Calculator: ${roi}` : null,
        notes ? `Bottleneck: ${notes}` : null
      ].filter(Boolean);

      lastBriefText = lines.join("\n");

      // Optional webhook dispatch if configured
      if (CONFIG.FORM_WEBHOOK_URL) {
        try {
          fetch(CONFIG.FORM_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, company, contact, channel, goal, size, tools, roi, notes, lang: currentLang })
          }).catch(() => {});
        } catch (_) {}
      }

      try { localStorage.setItem("vb_last_brief", lastBriefText); } catch (_) {}

      document.getElementById("briefPreview").textContent = lastBriefText;
      const encoded = encodeURIComponent(lastBriefText);
      document.getElementById("dispatchSms").href = `sms:${CONFIG.PHONE_RAW}?body=${encoded}`;
      document.getElementById("dispatchWhatsapp").href = `https://wa.me/${CONFIG.WHATSAPP_NUM}?text=${encoded}`;

      form.setAttribute("hidden", "");
      stepIndicator.setAttribute("hidden", "");
      successBox.removeAttribute("hidden");
    });

    document.getElementById("copyBriefBtn").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(lastBriefText);
        btn.textContent = tr("audit.copied");
        setTimeout(() => { btn.textContent = tr("audit.copyBrief"); }, 2200);
      } catch (_) {}
    });

    document.getElementById("resetAuditBtn").addEventListener("click", () => {
      successBox.setAttribute("hidden", "");
      form.removeAttribute("hidden");
      stepIndicator.removeAttribute("hidden");
      setAuditStep(3);
    });
  }

  /* ---------- Live Calgary Clock, Parallax, Progress & Reveal ---------- */
  function initEditorialMotion() {
    // 1. Live Calgary Mountain Time clock
    const clockEl = document.getElementById("calgaryClock");
    if (clockEl) {
      const updateClock = () => {
        try {
          const fmt = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/Edmonton",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
          });
          clockEl.textContent = fmt.format(new Date());
        } catch (_) {
          clockEl.textContent = "MST";
        }
      };
      updateClock();
      setInterval(updateClock, 15000);
    }

    // 2. Scroll progress bar & subtle Hero Rockies parallax
    const progressEl = document.getElementById("scrollProgress");
    const heroImg = document.getElementById("heroImg");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onScrollFrame = () => {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (progressEl && docH > 0) {
        const pct = Math.min(100, Math.max(0, (window.scrollY / docH) * 100));
        progressEl.style.width = `${pct.toFixed(2)}%`;
      }
      if (heroImg && !reduceMotion && window.scrollY < window.innerHeight * 1.2) {
        heroImg.style.transform = `translate3d(0, ${(window.scrollY * 0.12).toFixed(1)}px, 0) scale(1.03)`;
      }
    };
    window.addEventListener("scroll", onScrollFrame, { passive: true });
    onScrollFrame();

    // 3. Calm scroll-triggered editorial reveal
    const revealEls = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window && !reduceMotion) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });

      revealEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.95) {
          el.classList.add("is-visible");
        } else {
          io.observe(el);
        }
      });
    } else {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    }
  }

  /* ---------- Official YouTube Video Briefings Showcase (EN / RU / UK) ---------- */
  function getVideoMeta(key) {
    const group = CONFIG.YOUTUBE_VIDEOS[key] || CONFIG.YOUTUBE_VIDEOS.visibility;
    return group[currentLang] || group.en;
  }

  function updateVideoShowcase(startPlayback) {
    const posterBtn = document.getElementById("cinemaPosterBtn");
    const posterImg = document.getElementById("cinemaPosterImg");
    const iframe = document.getElementById("cinemaIframe");
    if (!posterBtn || !posterImg || !iframe) return;

    const vis = getVideoMeta("visibility");
    const web = getVideoMeta("webmaster");
    const cur = getVideoMeta(activeVideoKey);

    const durVis = document.getElementById("vidDurVisibility");
    const durWeb = document.getElementById("vidDurWebmaster");
    if (durVis) durVis.textContent = vis.dur;
    if (durWeb) durWeb.textContent = web.dur;

    posterImg.src = cur.poster;
    const playMeta = document.getElementById("cinemaPlayMeta");
    if (playMeta) playMeta.textContent = `${currentLang.toUpperCase()} · ${cur.dur} · YouTube`;

    const stageTitle = document.getElementById("cinemaStageTitle");
    if (stageTitle) {
      stageTitle.textContent = activeVideoKey === "visibility" ? tr("videos.v1Short") : tr("videos.v2Short");
    }

    const extLink = document.getElementById("cinemaWatchExt");
    if (extLink) extLink.href = `https://www.youtube.com/watch?v=${cur.id}`;

    document.querySelectorAll(".briefing-card").forEach((card) => {
      const isAct = card.dataset.videoKey === activeVideoKey;
      card.classList.toggle("active", isAct);
      card.setAttribute("aria-selected", String(isAct));
    });

    if (startPlayback) {
      cinemaPlaying = true;
      posterBtn.setAttribute("hidden", "");
      iframe.removeAttribute("hidden");
      iframe.src = `https://www.youtube.com/embed/${cur.id}?autoplay=1&rel=0&modestbranding=1`;
    } else if (cinemaPlaying) {
      iframe.src = `https://www.youtube.com/embed/${cur.id}?rel=0&modestbranding=1`;
    } else {
      iframe.setAttribute("hidden", "");
      iframe.src = "";
      posterBtn.removeAttribute("hidden");
    }
  }

  function initVideoShowcase() {
    const posterBtn = document.getElementById("cinemaPosterBtn");
    if (posterBtn) {
      posterBtn.addEventListener("click", () => updateVideoShowcase(true));
    }

    document.querySelectorAll(".briefing-card").forEach((card) => {
      card.addEventListener("click", () => {
        const key = card.dataset.videoKey;
        const already = key === activeVideoKey;
        activeVideoKey = key;
        if (already && !cinemaPlaying) {
          updateVideoShowcase(true);
        } else if (cinemaPlaying) {
          updateVideoShowcase(true);
        } else {
          updateVideoShowcase(false);
        }
      });
    });
  }

  /* ---------- Bootstrap ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    const yearEl = document.getElementById("footerYear");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyLanguage(btn.dataset.lang, true));
    });

    initHeader();
    initEditorialMotion();
    initRoiCalculator();
    initVideoShowcase();
    initSimulator();
    initCaseTabs();
    initModals();
    initAuditForm();

    applyLanguage(detectInitialLang(), false);
  });
})();
