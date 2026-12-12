// One Chance demo for banks. Everything runs in this browser.
// No real money moves and nothing is sent until the person presses send.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "oc_contacts", NAME = "oc_name", MAX = 3;
  var state = { balance: 485200, tx: [
    { who: "Groceries", amt: -18450 }, { who: "Salary", amt: 350000 }, { who: "Airtime", amt: -2000 }
  ], pin: "", pending: null };

  // ---------- helpers ----------
  function naira(n) { return "₦" + Number(n).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function now() { return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  function intl(phone) {
    var d = String(phone).replace(/[^\d+]/g, "");
    if (d.charAt(0) === "+") return d.slice(1);
    if (d.indexOf("234") === 0) return d;
    if (d.charAt(0) === "0") return "234" + d.slice(1);
    return d;
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(l) { localStorage.setItem(KEY, JSON.stringify(l)); }
  function show(id) {
    var v = document.querySelectorAll(".view");
    for (var i = 0; i < v.length; i++) v[i].classList.toggle("on", v[i].id === id);
  }
  function log(text, quiet) {
    var ul = $("log");
    if (ul.firstElementChild && ul.firstElementChild.className === "quiet" && !ul.dataset.used) { ul.innerHTML = ""; ul.dataset.used = "1"; }
    var li = document.createElement("li");
    if (quiet) li.className = "quiet";
    li.innerHTML = "<time>" + now() + "</time>" + text;
    ul.insertBefore(li, ul.firstChild);
  }

  // ---------- phone: home ----------
  function renderHome() {
    $("bal").textContent = naira(state.balance);
    $("txList").innerHTML = state.tx.slice(0, 4).map(function (t) {
      return "<div><span>" + esc(t.who) + "</span><span>" + (t.amt < 0 ? "-" : "+") + naira(Math.abs(t.amt)) + "</span></div>";
    }).join("");
  }
  setInterval(function () { $("clock").textContent = now(); }, 15000);
  $("clock").textContent = now();

  document.addEventListener("click", function (e) {
    var go = e.target.getAttribute && e.target.getAttribute("data-go");
    if (go) { show(go); if (go === "v-home") renderHome(); }
  });
  $("goSend").addEventListener("click", function () { $("sendErr").textContent = ""; show("v-send"); });

  // ---------- phone: send ----------
  $("toPin").addEventListener("click", function () {
    var acct = $("toAcct").value.replace(/\D/g, ""), amt = Number($("amt").value.replace(/[^\d.]/g, ""));
    var name = $("toName").value.trim() || "Account holder";
    if (acct.length !== 10) { $("sendErr").textContent = "Enter a 10-digit account number."; return; }
    if (!amt || amt <= 0) { $("sendErr").textContent = "Enter an amount."; return; }
    if (amt > state.balance) { $("sendErr").textContent = "Insufficient balance."; return; }
    state.pending = { acct: acct, bank: $("toBank").value, name: name, amt: amt };
    $("sum").innerHTML = "<div><span>To</span><b>" + esc(name) + "</b></div><div><span>Account</span><span>" + acct + " &middot; " + esc(state.pending.bank) +
      "</span></div><div><span>Amount</span><b>" + naira(amt) + "</b></div><div><span>Fee</span><span>" + naira(10) + "</span></div>";
    state.pin = ""; drawDots(); $("pinErr").textContent = "";
    show("v-pin");
  });

  // ---------- phone: PIN pad ----------
  var keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];
  $("pad").innerHTML = keys.map(function (k) {
    if (!k) return "<span></span>";
    return '<button type="button" data-k="' + k + '">' + (k === "del" ? "&#9003;" : k) + "</button>";
  }).join("");
  function drawDots() {
    var d = $("dots").children;
    for (var i = 0; i < 4; i++) d[i].className = i < state.pin.length ? "f" : "";
  }
  $("pad").addEventListener("click", function (e) {
    var k = e.target.getAttribute("data-k");
    if (!k) return;
    if (k === "del") state.pin = state.pin.slice(0, -1);
    else if (state.pin.length < 4) state.pin += k;
    drawDots();
    if (state.pin.length === 4) setTimeout(checkPin, 150);
  });

  function checkPin() {
    var normal = $("pinNormal").value, robbery = $("pinRobbery").value, p = state.pending;
    if (state.pin === robbery && robbery !== normal) { complete(true); }
    else if (state.pin === normal) { complete(false); }
    else {
      $("pinErr").textContent = "Incorrect PIN. Try again.";
      state.pin = ""; drawDots();
    }
  }

  // Both PINs lead to the same screens. Only the panel outside the phone differs.
  function complete(robbery) {
    var p = state.pending, ref = "IRK" + Date.now().toString().slice(-10);
    show("v-wait");
    if (robbery) startAlert(p, ref);
    else log("Normal PIN used. " + naira(p.amt) + " sent to " + esc(p.name) + " as usual.", true);
    setTimeout(function () {
      state.balance -= p.amt + 10;
      state.tx.unshift({ who: p.name, amt: -p.amt });
      $("okAmt").textContent = naira(p.amt);
      $("okSum").innerHTML = "<div><span>To</span><b>" + esc(p.name) + "</b></div><div><span>Account</span><span>" + p.acct + "</span></div>" +
        "<div><span>Bank</span><span>" + esc(p.bank) + "</span></div><div><span>Reference</span><span>" + ref + "</span></div>" +
        "<div><span>Date</span><span>" + new Date().toLocaleDateString("en-NG") + " " + now() + "</span></div>";
      show("v-ok");
      ["toAcct", "toName", "amt"].forEach(function (id) { $(id).value = ""; });
    }, 1800);
  }

  // ---------- behind the scenes: robbery alert ----------
  function startAlert(p, ref) {
    log("<b>Robbery PIN used.</b> The phone shows a normal success receipt.");
    log("Transfer of " + naira(p.amt) + " to account " + p.acct + " (" + esc(p.bank) + ") flagged. A bank would hold this money and trace the account. Reference " + ref + ".");
    $("alertBox").innerHTML = '<p class="small">Getting your location...</p>';
    var done = function (where) {
      log(where.indexOf("http") > -1 ? "Location recorded." : "Location not available, alert prepared without it.");
      showSend(p, where);
    };
    if (!navigator.geolocation) { done("Location not available."); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      done("Location: https://maps.google.com/?q=" + pos.coords.latitude.toFixed(5) + "," + pos.coords.longitude.toFixed(5));
    }, function () { done("Location not available."); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  }

  function showSend(p, where) {
    var list = load(), me = ($("myName").value || "").trim() || "Someone you know";
    var text = "One Chance TEST alert: " + me + " entered their robbery PIN at " + now() + ". A fake transfer of " + naira(p.amt) +
      " was shown to account " + p.acct + " (" + p.bank + "). " + where + " Please call them and their bank.";
    if (!list.length) {
      $("alertBox").innerHTML = '<div class="note">Alert ready, but no trusted contacts are saved. Add one in step 1 to see the send buttons.</div>';
      log("Alert ready, no contacts saved.");
      return;
    }
    log("Alert ready for " + list.length + " trusted contact" + (list.length > 1 ? "s" : "") + ".");
    var body = encodeURIComponent(text);
    $("alertBox").innerHTML = '<div class="note">In an Android app this alert would go out silently. On the web, press send once you are safe.</div>' +
      list.map(function (c) {
        var n = intl(c.phone);
        return '<div class="contact"><strong>' + esc(c.name) + '</strong><div class="go">' +
          '<a href="https://wa.me/' + n + "?text=" + body + '" rel="noopener">WhatsApp</a>' +
          '<a href="sms:+' + n + "?&body=" + body + '">Text</a></div></div>';
      }).join("");
  }

  // ---------- setup ----------
  function renderContacts() {
    var list = load();
    $("list").innerHTML = list.map(function (c, i) {
      return '<div class="contact"><div><strong>' + esc(c.name) + '</strong><br><span class="small">' + esc(c.phone) +
        '</span></div><div class="go"><button class="btn-line" data-del="' + i + '" type="button">Remove</button></div></div>';
    }).join("");
    $("addBtn").disabled = list.length >= MAX;
    $("addBtn").textContent = list.length >= MAX ? "Three contacts saved" : "Save contact";
  }
  $("addBtn").addEventListener("click", function () {
    var name = $("cName").value.trim(), phone = $("cPhone").value.trim(), list = load();
    if (!name || intl(phone).length < 10) { alert("Add a name and a full phone number."); return; }
    if (list.length >= MAX) return;
    list.push({ name: name, phone: phone }); save(list);
    $("cName").value = ""; $("cPhone").value = "";
    renderContacts();
  });
  $("list").addEventListener("click", function (e) {
    var i = e.target.getAttribute("data-del");
    if (i === null) return;
    var list = load(); list.splice(+i, 1); save(list); renderContacts();
  });
  $("locBtn").addEventListener("click", function () {
    if (!navigator.geolocation) { $("locNote").textContent = "This browser cannot share location."; return; }
    navigator.geolocation.getCurrentPosition(function () {
      $("locNote").textContent = "Location allowed. The phone will not ask again during the demo.";
    }, function () {
      $("locNote").textContent = "Location was not allowed. The alert will still work, without your location.";
    });
  });
  ["pinNormal", "pinRobbery"].forEach(function (id) {
    $(id).addEventListener("input", function () {
      this.value = this.value.replace(/\D/g, "").slice(0, 4);
      if ($("pinNormal").value && $("pinNormal").value === $("pinRobbery").value) $("locNote").textContent = "Your two PINs must be different.";
    });
  });
  $("myName").value = localStorage.getItem(NAME) || "";
  $("myName").addEventListener("change", function () { localStorage.setItem(NAME, this.value.trim()); });

  renderHome();
  renderContacts();
})();
