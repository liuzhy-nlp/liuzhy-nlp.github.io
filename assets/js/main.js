/**
 * Academic Homepage Interactions
 * - One-click Citation & BibTeX generation and clipboard copy
 * - Inline collapsible BibTeX preview drawer
 * - Anti-scraper email reconstruction & click-to-copy
 * - Active section scroll-spy in the sticky sidebar
 */
(function () {
  "use strict";

  const STOP_WORDS = new Set([
    "a", "an", "the", "for", "of", "in", "on", "to", "with", "via",
    "and", "or", "by", "from", "using", "based", "toward", "towards"
  ]);

  let toastTimer = null;

  /**
   * Show subtle bottom-right toast feedback.
   */
  function showToast(message) {
    const toast = document.getElementById("copy-toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2200);
  }

  /**
   * Copy text to clipboard with fallback for non-HTTPS local preview.
   */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        const ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (ok) resolve();
        else reject(new Error("execCommand copy returned false"));
      } catch (err) {
        document.body.removeChild(textarea);
        reject(err);
      }
    });
  }

  /**
   * Strip corresponding-author (*) and equal-contribution (†) annotations.
   */
  function cleanAuthorsForPlain(authors) {
    return authors
      .replace(/[*†]/g, "")
      .replace(/\s+,/g, ",")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  /**
   * Format APA-style author list into standard BibTeX "A and B and C" format.
   */
  function formatBibtexAuthors(authors) {
    const cleaned = cleanAuthorsForPlain(authors);
    if (/\.\s*,\s*/.test(cleaned)) {
      return cleaned.replace(/\.\s*,\s*(?:&\s*)?/g, ". and ");
    }
    return cleaned.replace(/\s*,\s*&\s*|\s*&\s*|\s*,\s+/g, " and ");
  }

  /**
   * Generate a clean scholarly BibTeX citation key (e.g., liu2026entity).
   */
  function makeBibtexKey(authors, year, title) {
    const firstSegment = cleanAuthorsForPlain(authors).split(/[,\s]+/)[0] || "author";
    const surname = firstSegment.toLowerCase().replace(/[^a-z0-9]/g, "") || "paper";
    const words = title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/[\s-]+/)
      .filter(Boolean);
    const keyword = words.find(function (w) {
      return w.length > 1 && !STOP_WORDS.has(w);
    }) || words[0] || "work";
    return surname + String(year) + keyword;
  }

  /**
   * Build plain-text formatted academic citation from a publication <li>.
   */
  function buildPlainCitation(pubEl) {
    const authors = cleanAuthorsForPlain(pubEl.dataset.authors || "");
    const year = pubEl.dataset.year || "";
    const title = (pubEl.dataset.title || "").replace(/\.$/, "");
    const venue = (pubEl.dataset.venue || "").replace(/\.$/, "");
    const type = pubEl.dataset.type || "conference";
    const venuePrefix = type === "conference" ? "In " : "";
    return authors + " (" + year + "). " + title + ". " + venuePrefix + venue + ".";
  }

  /**
   * Build clean BibTeX entry (or return custom data-bibtex if provided).
   */
  function buildBibtex(pubEl) {
    if (pubEl.dataset.bibtex && pubEl.dataset.bibtex.trim() !== "") {
      return pubEl.dataset.bibtex.trim();
    }
    const rawAuthors = pubEl.dataset.authors || "";
    const year = pubEl.dataset.year || "";
    const title = (pubEl.dataset.title || "").replace(/\.$/, "");
    const venue = (pubEl.dataset.venue || "").replace(/\.$/, "");
    const type = pubEl.dataset.type || "conference";

    const key = makeBibtexKey(rawAuthors, year, title);
    const bibAuthors = formatBibtexAuthors(rawAuthors);
    const entryType = type === "conference" ? "inproceedings" : "article";
    const venueField = type === "conference" ? "booktitle" : "journal";

    return [
      "@" + entryType + "{" + key + ",",
      "  author    = {" + bibAuthors + "},",
      "  title     = {{" + title + "}},",
      "  " + venueField.padEnd(9, " ") + " = {" + venue + "},",
      "  year      = {" + year + "}",
      "}"
    ].join("\n");
  }

  /**
   * Briefly mark a button as copied.
   */
  function flashCopiedButton(btn, copiedLabel) {
    const labelEl = btn.querySelector(".action-label") || btn;
    const original = btn.dataset.originalLabel || labelEl.textContent;
    btn.dataset.originalLabel = original;
    labelEl.textContent = copiedLabel;
    btn.classList.add("is-copied");

    window.clearTimeout(btn._copyTimer);
    btn._copyTimer = window.setTimeout(function () {
      labelEl.textContent = original;
      btn.classList.remove("is-copied");
    }, 1800);
  }

  /**
   * Initialize publication citation copy and BibTeX drawer interactions.
   */
  function initPublicationActions() {
    document.addEventListener("click", function (event) {
      const copyCiteBtn = event.target.closest(".js-copy-citation");
      if (copyCiteBtn) {
        const pubEl = copyCiteBtn.closest(".pub-item");
        if (!pubEl) return;
        const citation = buildPlainCitation(pubEl);
        copyText(citation).then(function () {
          flashCopiedButton(copyCiteBtn, "Copied");
          showToast("Citation copied to clipboard");
        }).catch(function () {
          showToast("Unable to copy — please select manually");
        });
        return;
      }

      const copyBibBtn = event.target.closest(".js-copy-bibtex");
      if (copyBibBtn) {
        const pubEl = copyBibBtn.closest(".pub-item");
        if (!pubEl) return;
        const bibtex = buildBibtex(pubEl);
        copyText(bibtex).then(function () {
          flashCopiedButton(copyBibBtn, "Copied");
          showToast("BibTeX copied to clipboard");
        }).catch(function () {
          showToast("Unable to copy — please select manually");
        });
        return;
      }

      const toggleBibBtn = event.target.closest(".js-toggle-bibtex");
      if (toggleBibBtn) {
        const pubEl = toggleBibBtn.closest(".pub-item");
        if (!pubEl) return;
        const drawerId = toggleBibBtn.getAttribute("aria-controls");
        const drawer = drawerId ? document.getElementById(drawerId) : null;
        if (!drawer) return;

        const isHidden = drawer.hasAttribute("hidden");
        if (isHidden) {
          const codeEl = drawer.querySelector(".js-bibtex-content");
          if (codeEl && !codeEl.textContent) {
            codeEl.textContent = buildBibtex(pubEl);
          }
          drawer.removeAttribute("hidden");
          toggleBibBtn.setAttribute("aria-expanded", "true");
          toggleBibBtn.classList.add("is-active");
          pubEl.classList.add("has-open-drawer");
        } else {
          drawer.setAttribute("hidden", "");
          toggleBibBtn.setAttribute("aria-expanded", "false");
          toggleBibBtn.classList.remove("is-active");
          pubEl.classList.remove("has-open-drawer");
        }
      }
    });
  }

  /**
   * Initialize click-to-copy obfuscated email buttons.
   */
  function initEmailCopy() {
    const emailButtons = document.querySelectorAll(".contact-email-btn");
    emailButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const user = btn.dataset.emailUser || "";
        const domain = (btn.dataset.emailDomain || "").replace(/\|/g, ".");
        if (!user || !domain) return;
        const address = user + "@" + domain;
        copyText(address).then(function () {
          btn.classList.add("is-copied");
          showToast("Email copied: " + address);
          window.clearTimeout(btn._emailTimer);
          btn._emailTimer = window.setTimeout(function () {
            btn.classList.remove("is-copied");
          }, 1800);
        }).catch(function () {
          showToast(address);
        });
      });
    });
  }

  /**
   * Deterministic viewport-position scroll-spy for sticky sidebar navigation.
   * Handles both short sections (Research Interests, Preprints) and tall
   * sections (Publications), as well as programmatic jumps.
   */
  function initScrollSpy() {
    const navLinks = Array.from(document.querySelectorAll(".section-nav-link"));
    if (!navLinks.length) return;

    const sectionMap = new Map();
    const sections = [];

    navLinks.forEach(function (link) {
      const hash = link.getAttribute("href");
      if (!hash || hash.charAt(0) !== "#") return;
      const target = document.getElementById(hash.slice(1));
      if (target) {
        sectionMap.set(target.id, link);
        sections.push(target);
      }
    });

    if (!sections.length) return;

    let activeId = null;
    let rafId = null;

    function setActive(id) {
      if (id === activeId) return;
      activeId = id;
      navLinks.forEach(function (link) {
        link.classList.toggle("is-active", link === sectionMap.get(id));
      });
    }

    function updateActiveSection() {
      rafId = null;
      const scrollTop = window.scrollY || window.pageYOffset;
      const nearBottom =
        window.innerHeight + scrollTop >= document.documentElement.scrollHeight - 24;

      if (nearBottom) {
        setActive(sections[sections.length - 1].id);
        return;
      }

      // Reference line ~96px from viewport top cleanly separates short sections
      // after anchor navigation (scroll-margin-top is 32px) and tall sections.
      const probeLine = 96;
      let current = sections[0].id;
      for (let i = 0; i < sections.length; i++) {
        const rect = sections[i].getBoundingClientRect();
        if (rect.top <= probeLine) {
          current = sections[i].id;
        } else {
          break;
        }
      }
      setActive(current);
    }

    function scheduleUpdate() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    }

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("hashchange", scheduleUpdate);

    navLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        const hash = link.getAttribute("href");
        if (hash && hash.charAt(0) === "#") {
          setActive(hash.slice(1));
        }
      });
    });

    updateActiveSection();
  }

  /**
   * Expand all / Collapse older publication years toggle + print auto-expand.
   */
  function initYearCollapseToggle() {
    const toggleBtn = document.getElementById("btn-toggle-all-years");
    const yearGroups = Array.from(document.querySelectorAll("details.year-group"));
    if (!yearGroups.length) return;

    function syncButtonState() {
      if (!toggleBtn) return;
      const allOpen = yearGroups.every(function (el) { return el.open; });
      const labelEl = toggleBtn.querySelector(".pub-years-toggle-label") || toggleBtn;
      labelEl.textContent = allOpen ? "Collapse older" : "Expand all";
      toggleBtn.setAttribute("aria-expanded", String(allOpen));
    }

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        const allOpen = yearGroups.every(function (el) { return el.open; });
        yearGroups.forEach(function (el) {
          el.open = allOpen ? el.dataset.defaultOpen === "true" : true;
        });
        syncButtonState();
      });
    }

    yearGroups.forEach(function (el) {
      el.addEventListener("toggle", syncButtonState);
    });

    // Automatically expand all years when printing / exporting CV to PDF
    let prePrintStates = null;
    window.addEventListener("beforeprint", function () {
      prePrintStates = yearGroups.map(function (el) { return el.open; });
      yearGroups.forEach(function (el) { el.open = true; });
    });
    window.addEventListener("afterprint", function () {
      if (!prePrintStates) return;
      yearGroups.forEach(function (el, idx) { el.open = prePrintStates[idx]; });
      prePrintStates = null;
      syncButtonState();
    });

    syncButtonState();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initPublicationActions();
    initYearCollapseToggle();
    initEmailCopy();
    initScrollSpy();
  });
})();
