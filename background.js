chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== "DOWNLOAD_PDF") return;

  const { url, filename } = message;

  chrome.downloads.download(
    { url, filename, saveAs: false },
    (downloadId) => {
      if (chrome.runtime.lastError) {
        console.error("[arXiv Downloader]", chrome.runtime.lastError.message);
        sendResponse({ ok: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ ok: true, downloadId });
      }
    }
  );

  return true; // keep message channel open for async sendResponse
});
