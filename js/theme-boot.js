// Kayıtlı temayı sayfa çizilmeden uygular (ekranın yanıp sönmesini önler). Klasik betik, CSP uyumlu (ayrı dosya).
(function () {
  try {
    var ham = localStorage.getItem("rafine.v1");
    var t = ham ? JSON.parse(ham).tema : null;
    if (t === "acik") document.documentElement.setAttribute("data-theme", "light");
    else if (t === "koyu") document.documentElement.setAttribute("data-theme", "dark");
  } catch (e) { /* depolama kapalı: sistem temasıyla devam */ }
})();
