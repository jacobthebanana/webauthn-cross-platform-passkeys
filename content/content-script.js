// ISOLATED world: inject inject.js into the page's MAIN world via DOM script tag.
// This approach works on all Chrome versions without requiring "world": "MAIN" (Chrome 128+).

(function () {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("content/inject.js");
  script.type = "text/javascript";
  (document.head || document.documentElement).appendChild(script);
})();
