// One Chance Safety Kit: trusted contact alert.
// Contacts are kept only in this browser (localStorage). Nothing is sent anywhere
// until the person presses send in WhatsApp or their messages app.
(function () {
  var KEY = "oc_contacts", BANK = "oc_bank", MAX = 3;
  var $ = function (id) { return document.getElementById(id); };

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function save(list) { localStorage.setItem(KEY, JSON.stringify(list)); }

  // Turn a Nigerian number like 0803 000 0000 into 2348030000000.
  function intl(phone) {
    var d = String(phone).replace(/[^\d+]/g, "");
    if (d.charAt(0) === "+") return d.slice(1);
    if (d.indexOf("234") === 0) return d;
    if (d.charAt(0) === "0") return "234" + d.slice(1);
    return d;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function render() {
    var list = load(), box = $("list");
    box.innerHTML = list.map(function (c, i) {
      return '<div class="contact"><div><strong>' + esc(c.name) + '</strong><br><span class="small">' +
        esc(c.phone) + '</span></div><div class="acts"><button class="btn-line" data-del="' + i +
        '" type="button">Remove</button></div></div>';
    }).join("");
    $("addBtn").disabled = list.length >= MAX;
    $("addBtn").textContent = list.length >= MAX ? "Three contacts saved" : "Save contact";
  }

  $("myBank").value = localStorage.getItem(BANK) || "";
  $("myBank").addEventListener("change", function () {
    localStorage.setItem(BANK, this.value.trim());
  });

  $("addBtn").addEventListener("click", function () {
    var name = $("cName").value.trim(), phone = $("cPhone").value.trim();
    if (!name || intl(phone).length < 10) { alert("Add a name and a full phone number."); return; }
    var list = load();
    if (list.length >= MAX) return;
    list.push({ name: name, phone: phone });
    save(list);
    $("cName").value = ""; $("cPhone").value = "";
    render();
  });

  $("list").addEventListener("click", function (e) {
    var i = e.target.getAttribute("data-del");
    if (i === null) return;
    var list = load(); list.splice(+i, 1); save(list); render();
  });

  function message(where) {
    var bank = ($("myBank").value || "").trim();
    var t = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    var m = "I need help. I may be in a one chance vehicle. " + where + " (" + t + "). ";
    m += bank ? "Please call " + bank + " now and ask them to block my account, then call me." :
      "Please call my bank now and ask them to block my account, then call me.";
    return m;
  }

  function showSend(text) {
    var list = load(), out = $("alertOut");
    if (!list.length) {
      out.innerHTML = '<p class="small">Save at least one contact above first.</p>';
      return;
    }
    var body = encodeURIComponent(text);
    out.innerHTML = '<p class="small">Your message is ready. Tap to open it, then press send.</p>' +
      list.map(function (c) {
        var n = intl(c.phone);
        return '<div class="contact"><strong>' + esc(c.name) + '</strong><div class="acts">' +
          '<a href="https://wa.me/' + n + '?text=' + body + '" rel="noopener">WhatsApp</a>' +
          '<a href="sms:+' + n + '?&body=' + body + '">Text</a></div></div>';
      }).join("");
  }

  $("alertBtn").addEventListener("click", function () {
    $("alertOut").innerHTML = '<p class="small">Finding your location...</p>';
    if (!navigator.geolocation) { showSend(message("I could not share my location.")); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      var lat = p.coords.latitude.toFixed(5), lng = p.coords.longitude.toFixed(5);
      showSend(message("My location: https://maps.google.com/?q=" + lat + "," + lng));
    }, function () {
      showSend(message("My phone could not get my location."));
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  });

  render();
})();
