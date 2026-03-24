// =============================================================
//  TEXTURE CONFIG — change BUTTON_TEXTURE to whatever you like.
//  It is just a CSS `background` value layered on top of the
//  base colour, so anything valid there works.
//
//  A few ready-to-use presets (uncomment one, comment the rest):
// =============================================================

// Subtle diagonal hatching (default)
const BUTTON_TEXTURE =
  "repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 2px, transparent 2px, transparent 8px)";

// Fine cross-hatch
// const BUTTON_TEXTURE =
//   "repeating-linear-gradient(0deg,  rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 6px)," +
//   "repeating-linear-gradient(90deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 6px)";

// Horizontal scan-lines
// const BUTTON_TEXTURE =
//   "repeating-linear-gradient(180deg, rgba(0,0,0,0.08) 0px, rgba(0,0,0,0.08) 1px, transparent 1px, transparent 4px)";

// Pixel / checkerboard
// const BUTTON_TEXTURE =
//   "repeating-conic-gradient(rgba(255,255,255,0.08) 0% 25%, transparent 0% 50%) 0 0 / 8px 8px";

// No texture at all
// const BUTTON_TEXTURE = "none";

// =============================================================
//  BASE COLOURS
// =============================================================
const BUTTON_COLOR        = "#b31b1b";
const BUTTON_COLOR_HOVER  = "#8a1414";
const BUTTON_COLOR_ACTIVE = "#444";

// =============================================================
//  HELPERS
// =============================================================

function sanitizeFilename(name) {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .substring(0, 200);
}

function getPaperTitle() {
  const titleEl = document.querySelector("h1.title.mathjax, h1.title");
  if (titleEl) {
    const clone = titleEl.cloneNode(true);
    const descriptor = clone.querySelector(".descriptor");
    if (descriptor) descriptor.remove();
    return clone.textContent.trim();
  }
  const pageTitle = document.title;
  if (pageTitle) {
    const stripped = pageTitle.replace(/\s*[\|\-]\s*arXiv.*$/i, "").trim();
    if (stripped) return stripped;
  }
  return null;
}

function getArxivId() {
  const match = window.location.pathname.match(/(?:abs|pdf|html)\/([0-9]{4}\.[0-9]+(?:v\d+)?)/);
  return match ? match[1] : null;
}

function getPdfUrl() {
  const id = getArxivId();
  if (!id) return null;
  return `https://arxiv.org/pdf/${id}`;
}

// =============================================================
//  BUTTON
// =============================================================

function applyTexture(btn, baseColor) {
  btn.style.background =
    BUTTON_TEXTURE && BUTTON_TEXTURE !== "none"
      ? `${BUTTON_TEXTURE}, ${baseColor}`
      : baseColor;
}

function createButton(title) {
  const btn = document.createElement("button");
  btn.id = "arxiv-title-dl-btn";

  btn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"
         viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
         style="flex-shrink:0;vertical-align:middle;">
      <path d="M12 3v13M6 11l6 6 6-6"/>
      <path d="M5 20h14"/>
    </svg>
    <span>Download PDF</span>
  `;

  btn.title = `Save as: ${sanitizeFilename(title)}.pdf`;

  Object.assign(btn.style, {
    display:       "inline-flex",
    alignItems:    "center",
    gap:           "8px",
    marginTop:     "14px",
    marginBottom:  "4px",
    padding:       "11px 22px",
    color:         "#fff",
    border:        "none",
    borderRadius:  "6px",
    fontSize:      "15px",
    fontWeight:    "700",
    cursor:        "pointer",
    fontFamily:    "inherit",
    lineHeight:    "1.4",
    letterSpacing: "0.01em",
    boxShadow:     "0 2px 6px rgba(0,0,0,0.25)",
    transition:    "box-shadow 0.15s",
  });

  applyTexture(btn, BUTTON_COLOR);

  btn.addEventListener("mouseenter", () => {
    applyTexture(btn, BUTTON_COLOR_HOVER);
    btn.style.boxShadow = "0 3px 10px rgba(0,0,0,0.35)";
  });
  btn.addEventListener("mouseleave", () => {
    applyTexture(btn, BUTTON_COLOR);
    btn.style.boxShadow = "0 2px 6px rgba(0,0,0,0.25)";
  });

  btn.addEventListener("click", () => {
    const pdfUrl = getPdfUrl();
    if (!pdfUrl) {
      alert("Could not determine the PDF URL for this paper.");
      return;
    }
    chrome.runtime.sendMessage({
      type: "DOWNLOAD_PDF",
      url: pdfUrl,
      filename: sanitizeFilename(title) + ".pdf",
    });

    const span = btn.querySelector("span");
    if (span) span.textContent = "Downloading...";
    applyTexture(btn, BUTTON_COLOR_ACTIVE);

    setTimeout(() => {
      if (span) span.textContent = "Download PDF";
      applyTexture(btn, BUTTON_COLOR);
    }, 2000);
  });

  return btn;
}

// =============================================================
//  INJECTION: places button directly after the paper title
// =============================================================

function injectButton() {
  if (document.getElementById("arxiv-title-dl-btn")) return;

  const title = getPaperTitle();
  if (!title) return;

  const btn = createButton(title);

  // Primary: right after the title on the abs page
  const titleEl = document.querySelector("h1.title.mathjax, h1.title");
  if (titleEl) {
    titleEl.insertAdjacentElement("afterend", btn);
    return;
  }

  // Fallback: after the abstract
  const abstractBlock = document.querySelector("blockquote.abstract, #abstract");
  if (abstractBlock) {
    abstractBlock.insertAdjacentElement("afterend", btn);
    return;
  }

  // Last resort for PDF/HTML viewer: fixed corner button
  document.body.prepend(btn);
  Object.assign(btn.style, {
    position:  "fixed",
    top:       "12px",
    right:     "12px",
    zIndex:    "99999",
    marginTop: "0",
  });
}

// =============================================================
//  INTERCEPT existing [PDF] links
// =============================================================

function enhancePdfLink() {
  const title = getPaperTitle();
  if (!title) return;

  Array.from(document.querySelectorAll("a"))
    .filter(a => /^https?:\/\/arxiv\.org\/pdf\//.test(a.href) || a.textContent.trim().toUpperCase() === "PDF")
    .forEach(a => {
      if (a.dataset.arxivEnhanced) return;
      a.dataset.arxivEnhanced = "true";
      a.addEventListener("click", e => {
        e.preventDefault();
        chrome.runtime.sendMessage({
          type: "DOWNLOAD_PDF",
          url: getPdfUrl() || a.href,
          filename: sanitizeFilename(title) + ".pdf",
        });
      });
      a.title = `Save as: ${sanitizeFilename(title)}.pdf`;
    });
}

// =============================================================
//  RUN
// =============================================================
injectButton();
enhancePdfLink();
