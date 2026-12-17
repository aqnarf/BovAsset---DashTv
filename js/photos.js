/*
 * FOTOS DOS ASSESSORES (versões institucional e assessores)
 * - Coluna opcional "Foto" na planilha: link direto de imagem ou link de
 *   compartilhamento do Google Drive ("qualquer pessoa com o link").
 * - Sem foto e com config.fotosTeste ligado: um mascote de teste (img/mascotes),
 *   sempre o mesmo para a mesma pessoa.
 * - Sem nada (ou link quebrado): as iniciais, que ficam por baixo da imagem.
 */
window.DASH = window.DASH || {};

DASH.photos = (function () {
  const MASCOTES = 8;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function initials(name) {
    return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join("");
  }

  function sheetUrl(u) {
    u = String(u || "").trim();
    const m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/.exec(u);
    if (m) return "https://lh3.googleusercontent.com/d/" + m[1] + "=w128-h128-c";
    return /^https?:\/\//.test(u) ? u : "";
  }

  // Com a posição na lista, cada linha ganha um mascote diferente; sem ela, sai do nome.
  function mascot(name, index) {
    if (index != null) return "img/mascotes/mascote-" + (index % MASCOTES + 1) + ".svg";
    let n = 0;
    const s = String(name || "");
    for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
    return "img/mascotes/mascote-" + (n % MASCOTES + 1) + ".svg";
  }

  function url(foto, name, index) {
    const u = sheetUrl(foto);
    if (u) return u;
    return DASH.config && DASH.config.fotosTeste ? mascot(name, index) : "";
  }

  // <span class="CLS"> com as iniciais e, por cima, a imagem (some se não carregar)
  function html(name, foto, cls, index) {
    const src = url(foto, name, index);
    return '<span class="' + (cls || "photo") + ' has-photo-slot"><span class="photo-ini">' + esc(initials(name)) + "</span>" +
      (src ? '<img class="photo-img" alt="" src="' + esc(src) + '" onerror="this.parentNode.removeChild(this)">' : "") + "</span>";
  }

  return { url: url, html: html, initials: initials };
})();
