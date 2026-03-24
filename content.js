// ---- helpers ----

function sanitizeFilename(name) {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "") // remove illegal chars
    .replace(/\s+/g, " ")                    // collapse whitespace
    .trim()
    .substring(0, 200);                      // cap length
}

function getPaperTitle() {
  // abs page: <h1 class="title mathjax"> contains a <span>Title:</span> label first
  const titleEl = document.querySelector("h1.title.mathjax, h1.title");
  if (titleEl) {
    const clone = titleEl.cloneNode(true);
    // remove the "Title:" descriptor span if present
    const descriptor = clone.querySelector(".descriptor");
    if (descriptor) descriptor.remove();
    return clone.textContent.trim();
  }

  // html full-text page: <title> tag is usually "Title | arXiv"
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

// ---- button injection ----

function createButton(title) {
  const btn = document.createElement("button");
  btn.id = "arxiv-title-dl-btn";
  btn.textContent = "Download PDF";
  btn.title = `Save as: ${sanitizeFilename(title)}.pdf`;

  Object.assign(btn.style, {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    marginTop: "10px",
    padding: "7px 14px",
    background: "#b31b1b",   // arXiv red
    color: "#fff",
    border: "none",
    borderRadius: "5px",
    fontSize: "13px",
    fontWeight: "600",
    cursor: "pointer",
    fontFamily: "inherit",
    lineHeight: "1.4",
    transition: "background 0.15s",
  });

  btn.addEventListener("mouseenter", () => { btn.style.background = "#8a1414"; });
  btn.addEventListener("mouseleave", () => { btn.style.background = "#b31b1b"; });

  btn.addEventListener("click", () => {
    const pdfUrl = getPdfUrl();
    if (!pdfUrl) {
      alert("Could not determine the PDF URL for this paper.");
      return;
    }
    const filename = sanitizeFilename(title) + ".pdf";
    chrome.runtime.sendMessage({ type: "DOWNLOAD_PDF", url: pdfUrl, filename });

    // brief visual feedback
    btn.textContent = "Downloading...";
    btn.style.background = "#444";
    setTimeout(() => {
      btn.textContent = "Download PDF";
      btn.style.background = "#b31b1b";
    }, 2000);
  });

  return btn;
}

function injectButton() {
  if (document.getElementById("arxiv-title-dl-btn")) return; // already injected

  const title = getPaperTitle();
  if (!title) return;

  const btn = createButton(title);

  // --- find a good insertion point ---

  // abs page: insert near the existing PDF link row
  const submissionInfo = document.querySelector(".submission-history, #abs-outer .extra-services, .abs-buttons");
  if (submissionInfo) {
    submissionInfo.prepend(btn);
    return;
  }

  // abs page fallback: after the abstract block
  const abstractBlock = document.querySelector("blockquote.abstract, #abstract");
  if (abstractBlock) {
    abstractBlock.insertAdjacentElement("afterend", btn);
    btn.style.marginTop = "12px";
    return;
  }

  // pdf/html viewer: top of body
  document.body.prepend(btn);
  Object.assign(btn.style, {
    position: "fixed",
    top: "12px",
    right: "12px",
    zIndex: "99999",
    marginTop: "0",
  });
}

// ---- also add a helper link next to the existing [PDF] anchor ----

function enhancePdfLink() {
  // Find the standard "PDF" link arXiv always shows
  const pdfLinks = Array.from(document.querySelectorAll("a")).filter(a =>
    /^https?:\/\/arxiv\.org\/pdf\//.test(a.href) || a.textContent.trim().toUpperCase() === "PDF"
  );

  const title = getPaperTitle();
  if (!title) return;

  pdfLinks.forEach(a => {
    if (a.dataset.arxivEnhanced) return;
    a.dataset.arxivEnhanced = "true";

    a.addEventListener("click", (e) => {
      e.preventDefault();
      const pdfUrl = getPdfUrl() || a.href;
      const filename = sanitizeFilename(title) + ".pdf";
      chrome.runtime.sendMessage({ type: "DOWNLOAD_PDF", url: pdfUrl, filename });
    });

    a.title = `Save as: ${sanitizeFilename(title)}.pdf`;
  });
}

// ---- run ----
injectButton();
enhancePdfLink();
