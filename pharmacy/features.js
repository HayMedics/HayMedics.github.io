(function() {
  const { useState, useEffect, useMemo, useRef } = React;
  const HMX = window.HMX = window.HMX || {};
  const call = (me, fn, ...a) => serverCall(fn, ...a, me.id, me.role);
  const isAdm = (me) => me.role === "Admin";
  const canStock = (me) => ["Admin", "Pharmacist", "Store Manager"].includes(me.role);
  const canCat = (me) => ["Admin", "Pharmacist"].includes(me.role);
  const canSell = (me) => ["Admin", "Pharmacist", "Dispenser"].includes(me.role);
  const RO = () => !!window.FM_CLOUD;
  const E = (s) => escH(s == null ? "" : String(s));
  const cfgNow = () => window.__CFG || {};
  const waNum = (p) => {
    let d = String(p || "").replace(/[^0-9]/g, "");
    if (d.length === 11 && d[0] === "0") d = "234" + d.slice(1);
    return d;
  };
  const openWa = (phone, text) => {
    const n = waNum(phone);
    window.open("https://wa.me/" + (n ? n : "") + "?text=" + encodeURIComponent(text), "_blank", "noopener");
  };
  const csvDownload = (name, rows) => {
    const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  };
  HMX.waNum = waNum;
  HMX.openWa = openWa;
  HMX.csvDownload = csvDownload;
  const unitOf = (m) => {
    const u = String(m && m.unit || "").trim();
    return !u || u.toLowerCase() === "unit" ? "unit" : u;
  };
  HMX.unitOf = unitOf;
  const EAN_L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const EAN_G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
  const EAN_R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
  const EAN_P = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
  const eanCheckOk = (c) => {
    let s = 0;
    for (let i = 0; i < 12; i++) s += Number(c[i]) * (i % 2 ? 3 : 1);
    return (10 - s % 10) % 10 === Number(c[12]);
  };
  function ean13Bits(code) {
    const p = EAN_P[Number(code[0])];
    let bits = "101";
    for (let i = 1; i <= 6; i++) bits += (p[i - 1] === "L" ? EAN_L : EAN_G)[Number(code[i])];
    bits += "01010";
    for (let i = 7; i <= 12; i++) bits += EAN_R[Number(code[i])];
    return bits + "101";
  }
  const C128 = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
  function code128Bits(text) {
    const vals = [104];
    for (const ch of String(text)) {
      const c = ch.charCodeAt(0);
      if (c < 32 || c > 126) throw new Error("Unsupported character in barcode");
      vals.push(c - 32);
    }
    let sum = vals[0];
    for (let i = 1; i < vals.length; i++) sum += vals[i] * i;
    vals.push(sum % 103);
    vals.push(106);
    let bits = "";
    vals.forEach((v) => {
      const w = C128[v];
      for (let i = 0; i < w.length; i++) bits += (i % 2 === 0 ? "1" : "0").repeat(Number(w[i]));
    });
    return bits;
  }
  function barcodeSvg(code, opt) {
    opt = opt || {};
    code = String(code || "").trim();
    let bits, kind, human = code;
    let c13 = /^\d{12}$/.test(code) ? "0" + code : code;
    if (/^\d{13}$/.test(c13) && eanCheckOk(c13)) {
      bits = ean13Bits(c13);
      kind = "EAN-13";
      human = c13;
    } else {
      bits = code128Bits(code);
      kind = "Code 128";
    }
    const quiet = kind === "EAN-13" ? 11 : 10;
    const total = bits.length + quiet * 2;
    const h = opt.height || 40;
    let rects = "";
    let i = 0;
    while (i < bits.length) {
      if (bits[i] === "1") {
        let j = i;
        while (j < bits.length && bits[j] === "1") j++;
        rects += '<rect x="' + (i + quiet) + '" y="0" width="' + (j - i) + '" height="' + h + '"/>';
        i = j;
      } else i++;
    }
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + " " + (h + (opt.noText ? 0 : 11)) + '" preserveAspectRatio="none" style="width:100%;height:100%;display:block" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">' + rects + "</g>" + (opt.noText ? "" : '<text x="' + total / 2 + '" y="' + (h + 9.5) + '" font-family="Arial,sans-serif" font-size="9" text-anchor="middle" fill="#000">' + E(human) + "</text>") + "</svg>";
    return { svg, kind, bits };
  }
  HMX.barcodeSvg = barcodeSvg;
  HMX._ean13Bits = ean13Bits;
  HMX._code128Bits = code128Bits;
  function printRaw(html, pageCss) {
    let area = document.getElementById("hm-print");
    if (!area) {
      area = document.createElement("div");
      area.id = "hm-print";
      document.body.appendChild(area);
    }
    area.innerHTML = html;
    setPageSize(pageCss);
    setTimeout(() => {
      try {
        window.print();
      } catch (e) {
        err("Printing was blocked by the browser");
      }
    }, 120);
  }
  HMX.printRaw = printRaw;
  const LABEL_SIZES = { "50x25": [50, 25], "38x25": [38, 25], "60x40": [60, 40] };
  function printBarcodeLabels(items, size, opts) {
    opts = opts || {};
    const c = cfgNow();
    const one = (it) => '<div class="hmx-lbl"><div class="hmx-lbl-shop">' + E(c.facilityName || c.appName || "") + '</div><div class="hmx-lbl-name">' + E(it.name) + "</div>" + (opts.price !== false && it.price ? '<div class="hmx-lbl-price">' + E(money(it.price)) + (it.per ? " <small>/" + E(it.per) + "</small>" : "") + "</div>" : "") + '<div class="hmx-lbl-bc">' + barcodeSvg(it.code).svg + "</div></div>";
    let html = "";
    items.forEach((it) => {
      for (let i = 0; i < Math.max(1, Math.min(500, Math.round(num(it.copies) || 1))); i++) html += one(it);
    });
    if (size === "A4") {
      printRaw('<div class="hmx-a4">' + html + "</div>", "@page{size:A4;margin:10mm 7mm}");
    } else {
      const wh = LABEL_SIZES[size] || LABEL_SIZES["50x25"];
      printRaw('<div class="hmx-roll hmx-s' + size + '">' + html + "</div>", "@page{size:" + wh[0] + "mm " + wh[1] + "mm;margin:0}");
    }
  }
  HMX.printBarcodeLabels = printBarcodeLabels;
  function dosageLabelsHtml(sale) {
    const c = cfgNow();
    const lines = (sale.items || []).filter((it) => it.directions);
    const use = lines.length ? lines : sale.items || [];
    return use.map((it) => {
      const qty = it.packs ? it.packs + " pack" + (it.packs > 1 ? "s" : "") : it.qty;
      return '<div class="hmx-dl"><div class="hmx-dl-h"><b>' + E(c.facilityName || "") + "</b><span>" + E(c.phone || "") + '</span></div><div class="hmx-dl-p">' + E(sale.customer_name || "Patient: ______________") + "<span>" + E(sale.date ? fmtDate(sale.date) : "") + '</span></div><div class="hmx-dl-d">' + E(it.name) + " \xD7 " + E(qty) + '</div><div class="hmx-dl-x">' + (it.directions ? E(it.directions) : "Directions: ____________________________") + '</div><div class="hmx-dl-f"><span>Keep out of reach of children</span><span>' + E(sale.receipt_no || "") + "</span></div></div>";
    }).join("");
  }
  HMX.printDosageLabels = function(sale) {
    if (!(sale.items || []).length) return;
    printRaw('<div class="hmx-dls">' + dosageLabelsHtml(sale) + "</div>", "@page{size:60mm 40mm;margin:0}");
  };
  HMX.hasDirections = (sale) => (sale.items || []).some((it) => it.directions);
  function MedPicker({ meds, onPick, placeholder, showStock }) {
    const [q, setQ] = useState("");
    const ql = q.trim().toLowerCase();
    const hits = ql ? (meds || []).filter((m) => (m.name + " " + (m.generic_name || "") + " " + (m.barcode || "") + " " + (m.code || "")).toLowerCase().includes(ql)).slice(0, 8) : [];
    const pickExact = () => {
      const code = q.trim();
      const m = (meds || []).find((x) => String(x.barcode || "").split(",").indexOf(code) > -1 || x.code === code) || (hits.length === 1 ? hits[0] : null);
      if (m) {
        onPick(m);
        setQ("");
      }
    };
    return /* @__PURE__ */ React.createElement("div", { className: "hmx-picker" }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "search",
        style: { maxWidth: "none" },
        placeholder: placeholder || "Search or scan a product\u2026",
        value: q,
        onChange: (e) => setQ(e.target.value),
        onKeyDown: (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            pickExact();
          }
        }
      }
    ), hits.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "hmx-hits" }, hits.map((m) => /* @__PURE__ */ React.createElement("button", { type: "button", key: m.id, onClick: () => {
      onPick(m);
      setQ("");
    } }, /* @__PURE__ */ React.createElement("b", null, m.name), /* @__PURE__ */ React.createElement("span", null, showStock !== false ? m.stock + " " + unitOf(m) + (m.stock === 1 ? "" : "s") + " in stock" : "")))));
  }
  HMX.MedPicker = MedPicker;
  const Empty = ({ children }) => /* @__PURE__ */ React.createElement("div", { className: "empty" }, children);
  const Spin = () => /* @__PURE__ */ React.createElement("div", { className: "spin" });
  const StoreSel = ({ stores, value, onChange, all }) => /* @__PURE__ */ React.createElement("select", { value, onChange: (e) => onChange(e.target.value) }, all && /* @__PURE__ */ React.createElement("option", { value: "All" }, "All stores"), stores.map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id }, s.name)));
  function LabelsPage({ me, store }) {
    const c = cfgNow();
    const [meds, setMeds] = useState(null);
    const [list, setList] = useState([]);
    const [size, setSize] = useState(c.labelWidth || "50x25");
    const [showPrice, setShowPrice] = useState(true);
    const load = () => call(me, "getMedicines", store).then((r) => r.success && setMeds(r.data));
    useEffect(() => {
      load();
    }, [store]);
    const add = (m, asPack) => {
      const ps = Math.max(1, Math.round(num(m.pack_size)) || 1);
      const code = String(m.barcode || "").split(",")[0];
      if (!code) {
        err(m.name + " has no barcode yet. Use \u201CGive barcodes\u201D first.");
        return;
      }
      setList((l) => l.concat([{ key: m.id + "-" + Date.now(), id: m.id, name: m.name, code, copies: 1, price: asPack && ps > 1 ? num(m.pack_price) || num(m.price) * ps : num(m.price), per: asPack && ps > 1 ? "pack" : unitOf(m) }]));
    };
    const giveCodes = async () => {
      const without2 = (meds || []).filter((m) => !m.barcode).map((m) => m.id);
      if (!without2.length) {
        ok("Every product already has a barcode");
        return;
      }
      const r0 = await Swal.fire({ title: "Give barcodes?", text: without2.length + " product(s) have no barcode. Each will get its own in-shop barcode (starting with 20) that any scanner can read.", icon: "question", showCancelButton: true, confirmButtonColor: "#1E2761", confirmButtonText: "Give barcodes" });
      if (!r0.isConfirmed) return;
      const r = await call(me, "assignBarcodes", without2);
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    const setL = (i, k, v) => setList((l) => l.map((x, j) => j === i ? Object.assign({}, x, { [k]: v }) : x));
    if (!meds) return /* @__PURE__ */ React.createElement(Spin, null);
    const without = meds.filter((m) => !m.barcode).length;
    return /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("p", { className: "hmx-help" }, "Print barcode stickers for shelves and for products that come without a barcode. A USB barcode scanner then adds them to the till in one beep."), without > 0 && canCat(me) && !RO() && /* @__PURE__ */ React.createElement("div", { className: "hmx-note" }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-barcode" }), " ", without, " product", without > 1 ? "s have" : " has", " no barcode. ", /* @__PURE__ */ React.createElement("button", { className: "btn btn-light btn-sm", onClick: giveCodes }, "Give barcodes")), /* @__PURE__ */ React.createElement("div", { className: "form-grid" }, /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Add products"), /* @__PURE__ */ React.createElement(MedPicker, { meds, onPick: (m) => add(m, false) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Label size"), /* @__PURE__ */ React.createElement("select", { value: size, onChange: (e) => setSize(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "50x25" }, "50 \xD7 25 mm roll"), /* @__PURE__ */ React.createElement("option", { value: "38x25" }, "38 \xD7 25 mm roll"), /* @__PURE__ */ React.createElement("option", { value: "60x40" }, "60 \xD7 40 mm roll"), /* @__PURE__ */ React.createElement("option", { value: "A4" }, "A4 sticker sheet (3 \xD7 8)"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "\xA0"), /* @__PURE__ */ React.createElement("label", { className: "chk" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: showPrice, onChange: (e) => setShowPrice(e.target.checked) }), " Show price on the label"))), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Barcode"), /* @__PURE__ */ React.createElement("th", null, "Price shown"), /* @__PURE__ */ React.createElement("th", null, "Labels"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, list.length ? list.map((x, i) => /* @__PURE__ */ React.createElement("tr", { key: x.key }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, x.name)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("div", { className: "hmx-bc-prev", dangerouslySetInnerHTML: { __html: barcodeSvg(x.code, { height: 26 }).svg } })), /* @__PURE__ */ React.createElement("td", null, money(x.price), " / ", x.per), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", max: "500", value: x.copies, onChange: (e) => setL(i, "copies", e.target.value), style: { width: 70 } })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "ico-btn del", onClick: () => setList((l) => l.filter((_, j) => j !== i)) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-xmark" }))))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "5", className: "empty" }, "Search above (or scan) to add products"))))), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", onClick: () => setList([]), disabled: !list.length }, "Clear"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", disabled: !list.length, onClick: () => printBarcodeLabels(list, size, { price: showPrice }) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-print" }), " Print ", list.reduce((t, x) => t + Math.max(1, Math.round(num(x.copies) || 1)), 0), " labels")));
  }
  HMX.LabelsPage = LabelsPage;
  function TransfersPage({ me, stores, store }) {
    const [from, setFrom] = useState(stores[0] ? stores[0].name : "");
    const [to, setTo] = useState(stores[1] ? stores[1].name : "");
    const [meds, setMeds] = useState(null);
    const [lines, setLines] = useState([]);
    const [note, setNote] = useState("");
    const [hist, setHist] = useState(null);
    const [busy, setBusy] = useState(false);
    const loadHist = () => call(me, "getTransfers", store).then((r) => r.success && setHist(r.data));
    useEffect(() => {
      loadHist();
    }, [store]);
    useEffect(() => {
      if (from) {
        setMeds(null);
        call(me, "getMedicines", from).then((r) => r.success && setMeds(r.data));
        setLines([]);
      }
    }, [from]);
    if (stores.length < 2)
      return /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("p", { className: "hmx-help" }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-store" }), " You have one store. To move stock between branches, first add the other branch in ", /* @__PURE__ */ React.createElement("b", null, "Settings \u203A Stores"), "."));
    const add = (m) => {
      if (m.stock <= 0) {
        err(m.name + " has no stock in " + from);
        return;
      }
      setLines((l) => l.find((x) => x.medicine_id === m.id) ? l : l.concat([{ medicine_id: m.id, name: m.name, stock: m.stock, unit: unitOf(m), qty: "" }]));
    };
    const send = async () => {
      const items = lines.filter((l) => num(l.qty) > 0).map((l) => ({ medicine_id: l.medicine_id, qty: Math.round(num(l.qty)) }));
      if (!items.length) {
        err("Enter how many to send");
        return;
      }
      const bad = lines.find((l) => num(l.qty) > l.stock);
      if (bad) {
        err(bad.name + ": only " + bad.stock + " in " + from);
        return;
      }
      const c0 = await Swal.fire({ title: "Send stock?", html: "Move <b>" + items.length + "</b> product(s) from <b>" + E(from) + "</b> to <b>" + E(to) + "</b>. The first-expiring batches go first; batch numbers, expiry dates and prices go with them.", icon: "question", showCancelButton: true, confirmButtonColor: "#1E2761", confirmButtonText: "Send" });
      if (!c0.isConfirmed) return;
      setBusy(true);
      const r = await call(me, "transferStock", { from_store: from, to_store: to, items, note });
      setBusy(false);
      if (r.success) {
        ok(r.message);
        setLines([]);
        setNote("");
        loadHist();
        call(me, "getMedicines", from).then((x) => x.success && setMeds(x.data));
        printTransfer(r.data);
      } else err(r.message);
    };
    const printTransfer = (t) => {
      printDoc(
        "Stock transfer " + t.transfer_no,
        "<p>From <b>" + E(t.from_store) + "</b> to <b>" + E(t.to_store) + "</b> \xB7 " + fmtDate(t.date) + " \xB7 by " + E(t.by) + (t.note ? " \xB7 " + E(t.note) : "") + '</p><table class="doc-t"><tr><th>Product</th><th>Batch</th><th>Expiry</th><th style="text-align:right">Qty</th><th>Received (tick)</th></tr>' + t.items.map((it) => it.moves.map((mv, k) => "<tr><td>" + (k ? "" : "<b>" + E(it.name) + "</b>") + "</td><td>" + E(mv.batch_no) + "</td><td>" + fmtDate(mv.expiry_date) + '</td><td style="text-align:right">' + mv.qty + '</td><td class="blank"></td></tr>').join("")).join("") + '</table><p style="margin-top:30px">Sent by: ____________________ &nbsp; Received by: ____________________</p>'
      );
    };
    return /* @__PURE__ */ React.createElement(React.Fragment, null, canStock(me) && !RO() && /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 16 } }, /* @__PURE__ */ React.createElement("div", { className: "form-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "From store"), /* @__PURE__ */ React.createElement(StoreSel, { stores, value: from, onChange: setFrom })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "To store"), /* @__PURE__ */ React.createElement(StoreSel, { stores, value: to, onChange: setTo })), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Add products to send"), meds ? /* @__PURE__ */ React.createElement(MedPicker, { meds, onPick: add }) : /* @__PURE__ */ React.createElement(Spin, null))), lines.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "In ", from), /* @__PURE__ */ React.createElement("th", null, "Send"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, lines.map((l, i) => /* @__PURE__ */ React.createElement("tr", { key: l.medicine_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, l.name)), /* @__PURE__ */ React.createElement("td", null, l.stock, " ", l.unit, "s"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", max: l.stock, value: l.qty, onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { qty: e.target.value }) : y)), style: { width: 90 } })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "ico-btn del", onClick: () => setLines((x) => x.filter((_, j) => j !== i)) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-xmark" })))))))), /* @__PURE__ */ React.createElement("div", { className: "form-grid", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Note (optional)"), /* @__PURE__ */ React.createElement("input", { value: note, onChange: (e) => setNote(e.target.value), placeholder: "e.g. for the weekend rush" }))), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: send, disabled: busy || !lines.length || from === to }, from === to ? "Choose two different stores" : busy ? "Sending\u2026" : "Send stock"))), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("div", { className: "tbl-top" }, /* @__PURE__ */ React.createElement("b", null, "Transfers")), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "No."), /* @__PURE__ */ React.createElement("th", null, "Date"), /* @__PURE__ */ React.createElement("th", null, "From \u2192 To"), /* @__PURE__ */ React.createElement("th", null, "Products"), /* @__PURE__ */ React.createElement("th", null, "By"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, hist === null ? /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "6" }, /* @__PURE__ */ React.createElement(Spin, null))) : hist.length ? hist.map((t) => /* @__PURE__ */ React.createElement("tr", { key: t.id }, /* @__PURE__ */ React.createElement("td", null, t.transfer_no), /* @__PURE__ */ React.createElement("td", null, fmtDate(t.date)), /* @__PURE__ */ React.createElement("td", null, t.from_store, " \u2192 ", t.to_store), /* @__PURE__ */ React.createElement("td", null, t.items.map((x) => x.name + " \xD7 " + x.qty).join(", ")), /* @__PURE__ */ React.createElement("td", null, t.by), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "ico-btn", title: "Print transfer note", onClick: () => printTransfer(t) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-print" }))))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "6", className: "empty" }, "No transfers yet"))))));
  }
  HMX.TransfersPage = TransfersPage;
  function StockCountPage({ me, stores, store }) {
    const [list, setList] = useState(null);
    const [open, setOpen] = useState(null);
    const [newOpen, setNewOpen] = useState(false);
    const load = () => call(me, "getStockCounts", store).then((r) => r.success ? setList(r.data) : err(r.message));
    useEffect(() => {
      load();
    }, [store]);
    if (open) return /* @__PURE__ */ React.createElement(CountSheet, { me, id: open, onBack: () => {
      setOpen(null);
      load();
    } });
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 16 } }, /* @__PURE__ */ React.createElement("p", { className: "hmx-help" }, RO() ? "Stock counts done at the shop. Open one to see what was counted and what was missing." : "Count what is really on the shelves. Staff type (or scan) what they count; when the owner applies the count, each batch is corrected by the difference, and the report shows what was missing and its value."), !RO() && /* @__PURE__ */ React.createElement("div", { className: "modal-foot", style: { justifyContent: "flex-start" } }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: () => setNewOpen(true) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-clipboard-check" }), " Start a stock count"))), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Count"), /* @__PURE__ */ React.createElement("th", null, "Store"), /* @__PURE__ */ React.createElement("th", null, "Started"), /* @__PURE__ */ React.createElement("th", null, "Progress"), /* @__PURE__ */ React.createElement("th", null, "Status"), isAdm(me) && /* @__PURE__ */ React.createElement("th", null, "Missing value"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, list === null ? /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7" }, /* @__PURE__ */ React.createElement(Spin, null))) : list.length ? list.map((c) => /* @__PURE__ */ React.createElement("tr", { key: c.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, c.count_no)), /* @__PURE__ */ React.createElement("td", null, c.store), /* @__PURE__ */ React.createElement("td", null, fmtDT(c.started_at), /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, c.started_by)), /* @__PURE__ */ React.createElement("td", null, c.counted_lines, " / ", c.total_lines), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { className: "badge " + (c.status === "Open" ? "b-amber" : c.status === "Posted" ? "b-green" : "b-red") }, c.status === "Posted" ? "Applied" : c.status)), isAdm(me) && /* @__PURE__ */ React.createElement("td", null, c.status === "Posted" ? money(c.missing_value) : "\u2014"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "btn btn-light btn-sm", onClick: () => setOpen(c.id) }, c.status === "Open" && !RO() ? "Continue" : "View")))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7", className: "empty" }, "No stock counts yet"))))), newOpen && /* @__PURE__ */ React.createElement(NewCountModal, { me, stores, onClose: () => setNewOpen(false), onStarted: (id) => {
      setNewOpen(false);
      setOpen(id);
    } }));
  }
  function NewCountModal({ me, stores, onClose, onStarted }) {
    const [st, setSt] = useState(stores[0] ? stores[0].name : "");
    const [cats, setCats] = useState([]);
    const [cat, setCat] = useState("");
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    useEffect(() => {
      call(me, "getCategories").then((r) => r.success && setCats(r.data));
    }, []);
    const go = async () => {
      setBusy(true);
      const r = await call(me, "startStockCount", { store: st, category_id: cat, note });
      setBusy(false);
      if (r.success) {
        ok(r.message);
        onStarted(r.data.id);
      } else if (r.data && r.data.id) {
        err(r.message);
        onStarted(r.data.id);
      } else err(r.message);
    };
    return /* @__PURE__ */ React.createElement(Modal, { title: "Start a stock count", onClose }, /* @__PURE__ */ React.createElement("div", { className: "form-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Store to count"), /* @__PURE__ */ React.createElement(StoreSel, { stores, value: st, onChange: setSt })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Only one category (optional)"), /* @__PURE__ */ React.createElement("select", { value: cat, onChange: (e) => setCat(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "All products"), cats.map((c) => /* @__PURE__ */ React.createElement("option", { key: c.id, value: c.id }, c.name)))), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Note (optional)"), /* @__PURE__ */ React.createElement("input", { value: note, onChange: (e) => setNote(e.target.value), placeholder: "e.g. end of month count" }))), /* @__PURE__ */ React.createElement("p", { className: "hmx-help" }, "Tip: count when the shop is quiet. Sales made while counting are kept; only the difference you find is applied."), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: go, disabled: busy }, busy ? "Starting\u2026" : "Start count")));
  }
  function CountSheet({ me, id, onBack }) {
    const [c, setC] = useState(null);
    const [vals, setVals] = useState({});
    const [dirty, setDirty] = useState({});
    const [q, setQ] = useState("");
    const [filt, setFilt] = useState("all");
    const [busy, setBusy] = useState(false);
    const refs = useRef({});
    const load = () => call(me, "getStockCount", id).then((r) => {
      if (!r.success) {
        err(r.message);
        return;
      }
      setC(r.data);
      const v = {};
      r.data.lines.forEach((l) => v[l.batch_id] = l.counted === null || l.counted === void 0 ? "" : String(l.counted));
      setVals(v);
      setDirty({});
    });
    useEffect(() => {
      load();
    }, [id]);
    if (!c) return /* @__PURE__ */ React.createElement(Spin, null);
    const isOpenS = c.status === "Open";
    const isOpen = isOpenS && !RO();
    const save = async (silent) => {
      const lines = Object.keys(dirty).map((b) => ({ batch_id: b, counted: vals[b] === "" ? null : vals[b] }));
      if (!lines.length) {
        if (!silent) ok("Nothing new to save");
        return true;
      }
      setBusy(true);
      const r = await call(me, "saveStockCount", { id: c.id, lines });
      setBusy(false);
      if (r.success) {
        if (!silent) ok(r.message);
        setDirty({});
        return true;
      }
      err(r.message);
      return false;
    };
    const apply = async () => {
      if (!await save(true)) return;
      const fresh = await call(me, "getStockCount", c.id);
      if (!fresh.success) {
        err(fresh.message);
        return;
      }
      const L = fresh.data.lines;
      const done = L.filter((l) => l.counted !== null && l.counted !== void 0);
      const miss = done.filter((l) => l.counted < l.expected), extra = done.filter((l) => l.counted > l.expected);
      const mv = done.reduce((t, l) => t + Math.min(0, num(l.value_diff)), 0), ev = done.reduce((t, l) => t + Math.max(0, num(l.value_diff)), 0);
      const r0 = await Swal.fire({
        title: "Apply this count?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#1E2761",
        confirmButtonText: "Apply count",
        html: "<div style='text-align:left'>" + done.length + " of " + L.length + " batches counted.<br>Missing on " + miss.length + " batch(es): <b>" + money(-mv) + "</b> at cost.<br>Extra on " + extra.length + " batch(es): " + money(ev) + ".<br>" + (L.length - done.length ? "<b>" + (L.length - done.length) + " batches not counted will be left as they are.</b><br>" : "") + "<br>Stock will be corrected now. This cannot be undone.</div>"
      });
      if (!r0.isConfirmed) return;
      setBusy(true);
      const r = await call(me, "postStockCount", { id: c.id });
      setBusy(false);
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    const cancel = async () => {
      if (!(await Swal.fire({ title: "Cancel this count?", text: "Nothing will change in stock.", icon: "warning", showCancelButton: true, confirmButtonColor: "#c62828", confirmButtonText: "Cancel count" })).isConfirmed) return;
      const r = await call(me, "cancelStockCount", c.id);
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    const scan = (e) => {
      if (e.key !== "Enter") return;
      const code = q.trim();
      const hit = c.lines.find((l) => String(l.barcode || "").split(",").indexOf(code) > -1);
      if (hit && refs.current[hit.batch_id]) {
        refs.current[hit.batch_id].focus();
        refs.current[hit.batch_id].select();
        setQ("");
      }
    };
    const diffOf = (l) => vals[l.batch_id] === "" ? null : num(vals[l.batch_id]) - num(l.expected);
    const rows = c.lines.filter((l) => {
      if (q && !(l.name + " " + l.batch_no + " " + (l.barcode || "")).toLowerCase().includes(q.toLowerCase())) return false;
      if (filt === "todo") return vals[l.batch_id] === "";
      if (filt === "diff") {
        const d = diffOf(l);
        return d !== null && d !== 0;
      }
      return true;
    });
    const counted = c.lines.filter((l) => vals[l.batch_id] !== "").length;
    const print = () => {
      printDoc(
        "Stock count " + c.count_no + " \xB7 " + c.store,
        "<p>Status: <b>" + E(c.status === "Posted" ? "Applied" : c.status) + "</b> \xB7 started " + fmtDT(c.started_at) + " by " + E(c.started_by) + (c.posted_by ? " \xB7 applied by " + E(c.posted_by) + " " + fmtDT(c.posted_at) : "") + "</p>" + (isAdm(me) && c.status === "Posted" ? "<p>Missing value: <b>" + money(c.missing_value) + "</b> \xB7 Extra value: " + money(c.extra_value) + " \xB7 Net: " + money(c.net_value) + "</p>" : "") + '<table class="doc-t"><tr><th>Product</th><th>Batch</th><th>Expiry</th><th style="text-align:right">System</th><th style="text-align:right">Counted</th><th style="text-align:right">Difference</th>' + (isAdm(me) ? '<th style="text-align:right">Value</th>' : "") + "</tr>" + c.lines.map((l) => {
          const d = diffOf(l);
          return "<tr><td>" + E(l.name) + "</td><td>" + E(l.batch_no) + "</td><td>" + fmtDate(l.expiry_date) + '</td><td style="text-align:right">' + l.expected + '</td><td style="text-align:right">' + (vals[l.batch_id] === "" ? "" : vals[l.batch_id]) + '</td><td style="text-align:right">' + (d === null ? "" : (d > 0 ? "+" : "") + d) + "</td>" + (isAdm(me) ? '<td style="text-align:right">' + (l.value_diff !== void 0 ? money(l.value_diff) : "") + "</td>" : "") + "</tr>";
        }).join("") + "</table>"
      );
    };
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 12, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" } }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: async () => {
      if (isOpen && Object.keys(dirty).length) await save(true);
      onBack();
    } }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-arrow-left" }), " All counts"), /* @__PURE__ */ React.createElement("b", null, c.count_no), /* @__PURE__ */ React.createElement("span", null, c.store), /* @__PURE__ */ React.createElement("span", { className: "badge " + (isOpenS ? "b-amber" : c.status === "Posted" ? "b-green" : "b-red") }, c.status === "Posted" ? "Applied" : c.status), /* @__PURE__ */ React.createElement("span", { className: "hmx-sub" }, counted, " of ", c.lines.length, " counted"), /* @__PURE__ */ React.createElement("div", { style: { marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: print }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-print" }), " ", isOpenS ? "Print count sheet" : "Print report"), isOpen && /* @__PURE__ */ React.createElement("button", { className: "btn btn-light btn-sm", onClick: () => save(false), disabled: busy }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-floppy-disk" }), " Save progress"), isOpen && isAdm(me) && /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary btn-sm", onClick: apply, disabled: busy }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-check" }), " Apply count"), isOpen && isAdm(me) && /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: cancel }, "Cancel count"))), isAdm(me) && c.status === "Posted" && /* @__PURE__ */ React.createElement("div", { className: "stats" }, /* @__PURE__ */ React.createElement(Stat, { v: c.missing_units, l: "Units missing", c: "d" }), /* @__PURE__ */ React.createElement(Stat, { v: money(c.missing_value), l: "Missing value (cost)", c: "d" }), /* @__PURE__ */ React.createElement(Stat, { v: c.extra_units, l: "Units extra", c: "s" }), /* @__PURE__ */ React.createElement(Stat, { v: money(c.net_value), l: "Net difference", c: num(c.net_value) < 0 ? "d" : "s" })), isOpen && !isAdm(me) && /* @__PURE__ */ React.createElement("div", { className: "hmx-note" }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-circle-info" }), " Save your progress often. The owner (Admin) applies the count when it is finished."), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("div", { className: "tbl-top" }, /* @__PURE__ */ React.createElement("input", { className: "search", placeholder: "Search or scan a barcode, then type the count\\u2026", value: q, onChange: (e) => setQ(e.target.value), onKeyDown: scan }), /* @__PURE__ */ React.createElement("select", { value: filt, onChange: (e) => setFilt(e.target.value), style: { maxWidth: 200 } }, /* @__PURE__ */ React.createElement("option", { value: "all" }, "All lines"), /* @__PURE__ */ React.createElement("option", { value: "todo" }, "Not counted yet"), /* @__PURE__ */ React.createElement("option", { value: "diff" }, "With a difference"))), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Batch"), /* @__PURE__ */ React.createElement("th", null, "Expiry"), /* @__PURE__ */ React.createElement("th", null, "System qty"), /* @__PURE__ */ React.createElement("th", null, "Counted"), /* @__PURE__ */ React.createElement("th", null, "Difference"), isAdm(me) && /* @__PURE__ */ React.createElement("th", null, "Value"))), /* @__PURE__ */ React.createElement("tbody", null, rows.slice(0, 400).map((l) => {
      const d = diffOf(l);
      return /* @__PURE__ */ React.createElement("tr", { key: l.batch_id, className: d ? "hmx-diff" : "" }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, l.name), l.by ? /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, "counted by ", l.by) : null), /* @__PURE__ */ React.createElement("td", null, l.batch_no), /* @__PURE__ */ React.createElement("td", null, fmtDate(l.expiry_date)), /* @__PURE__ */ React.createElement("td", null, l.expected), /* @__PURE__ */ React.createElement("td", null, isOpen ? /* @__PURE__ */ React.createElement(
        "input",
        {
          ref: (el) => refs.current[l.batch_id] = el,
          type: "number",
          min: "0",
          step: "1",
          inputMode: "numeric",
          value: vals[l.batch_id],
          style: { width: 90 },
          onChange: (e) => {
            const v = e.target.value;
            setVals((x) => Object.assign({}, x, { [l.batch_id]: v }));
            setDirty((x) => Object.assign({}, x, { [l.batch_id]: 1 }));
          }
        }
      ) : vals[l.batch_id] === "" ? "\u2014" : vals[l.batch_id]), /* @__PURE__ */ React.createElement("td", null, d === null ? "" : /* @__PURE__ */ React.createElement("b", { style: { color: d < 0 ? "var(--danger)" : d > 0 ? "var(--success,#2e7d32)" : "inherit" } }, d > 0 ? "+" : "", d)), isAdm(me) && /* @__PURE__ */ React.createElement("td", null, d ? money(d * num(l.cost)) : ""));
    }), rows.length > 400 && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7", className: "empty" }, "Showing 400 of ", rows.length, ". Search to find the rest.")), !rows.length && /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7", className: "empty" }, "Nothing here"))))));
  }
  HMX.StockCountPage = StockCountPage;
  const poBadge = (s) => s === "Received" ? "b-green" : s === "Part received" ? "b-blue" : s === "Open" ? "b-amber" : "b-red";
  function PurchaseOrdersPage({ me, stores, store }) {
    const [tab, setTab] = useState("orders");
    const [list, setList] = useState(null);
    const [rets, setRets] = useState(null);
    const [sups, setSups] = useState([]);
    const [view, setView] = useState(null);
    const [newOpen, setNewOpen] = useState(false);
    const [retOpen, setRetOpen] = useState(false);
    const load = () => {
      call(me, "getPurchaseOrders", store).then((r) => r.success ? setList(r.data) : err(r.message));
      call(me, "getSupplierReturns").then((r) => r.success && setRets(r.data));
    };
    useEffect(() => {
      load();
      call(me, "getSuppliers").then((r) => r.success && setSups(r.data.filter((s) => !s.is_deleted)));
    }, [store]);
    if (view) return /* @__PURE__ */ React.createElement(POView, { me, id: view, onBack: () => {
      setView(null);
      load();
    } });
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "hmx-tabs" }, /* @__PURE__ */ React.createElement("button", { className: tab === "orders" ? "on" : "", onClick: () => setTab("orders") }, "Purchase orders"), /* @__PURE__ */ React.createElement("button", { className: tab === "returns" ? "on" : "", onClick: () => setTab("returns") }, "Returns to suppliers")), tab === "orders" ? /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("div", { className: "tbl-top" }, /* @__PURE__ */ React.createElement("span", { className: "hmx-sub" }, RO() ? "Orders made on the shop computer. Open one to see what has arrived." : "Make orders here or from the Purchase List. When goods arrive, open the order and press Receive."), /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }), !RO() && /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary btn-sm", onClick: () => setNewOpen(true) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-plus" }), " New order")), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Order"), /* @__PURE__ */ React.createElement("th", null, "Date"), /* @__PURE__ */ React.createElement("th", null, "Supplier"), /* @__PURE__ */ React.createElement("th", null, "Store"), /* @__PURE__ */ React.createElement("th", null, "Products"), isAdm(me) && /* @__PURE__ */ React.createElement("th", null, "Value"), /* @__PURE__ */ React.createElement("th", null, "Status"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, list === null ? /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "8" }, /* @__PURE__ */ React.createElement(Spin, null))) : list.length ? list.map((p) => /* @__PURE__ */ React.createElement("tr", { key: p.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, p.po_no)), /* @__PURE__ */ React.createElement("td", null, fmtDate(p.date)), /* @__PURE__ */ React.createElement("td", null, p.supplier_name), /* @__PURE__ */ React.createElement("td", null, p.store), /* @__PURE__ */ React.createElement("td", null, p.lines.length), isAdm(me) && /* @__PURE__ */ React.createElement("td", null, money(p.est_total)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { className: "badge " + poBadge(p.status) }, p.status)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "btn btn-light btn-sm", onClick: () => setView(p.id) }, "Open")))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "8", className: "empty" }, "No purchase orders yet"))))) : /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("div", { className: "tbl-top" }, /* @__PURE__ */ React.createElement("span", { className: "hmx-sub" }, 'Send back expired, damaged or recalled stock. With "credit", the value comes off what you owe the supplier.'), /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }), !RO() && /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary btn-sm", onClick: () => setRetOpen(true) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-rotate-left" }), " New return")), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Return"), /* @__PURE__ */ React.createElement("th", null, "Date"), /* @__PURE__ */ React.createElement("th", null, "Supplier"), /* @__PURE__ */ React.createElement("th", null, "Products"), isAdm(me) && /* @__PURE__ */ React.createElement("th", null, "Value"), /* @__PURE__ */ React.createElement("th", null, "Credit"), /* @__PURE__ */ React.createElement("th", null, "By"))), /* @__PURE__ */ React.createElement("tbody", null, rets === null ? /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7" }, /* @__PURE__ */ React.createElement(Spin, null))) : rets.length ? rets.map((r) => /* @__PURE__ */ React.createElement("tr", { key: r.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, r.return_no)), /* @__PURE__ */ React.createElement("td", null, fmtDate(r.date)), /* @__PURE__ */ React.createElement("td", null, r.supplier_name), /* @__PURE__ */ React.createElement("td", null, r.lines.map((l) => l.name + " (" + l.batch_no + ") \xD7 " + l.qty).join(", ")), isAdm(me) && /* @__PURE__ */ React.createElement("td", null, money(r.value)), /* @__PURE__ */ React.createElement("td", null, r.credit ? /* @__PURE__ */ React.createElement("span", { className: "badge b-green" }, "credited") : "\u2014"), /* @__PURE__ */ React.createElement("td", null, r.by))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7", className: "empty" }, "No returns yet"))))), newOpen && /* @__PURE__ */ React.createElement(NewPOModal, { me, stores, sups, onClose: () => setNewOpen(false), onDone: () => {
      setNewOpen(false);
      load();
    } }), retOpen && /* @__PURE__ */ React.createElement(ReturnModal, { me, stores, sups, onClose: () => setRetOpen(false), onDone: () => {
      setRetOpen(false);
      load();
    } }));
  }
  HMX.PurchaseOrdersPage = PurchaseOrdersPage;
  function NewPOModal({ me, stores, sups, onClose, onDone, preset }) {
    const [sup, setSup] = useState(preset && preset.supplier_id ? String(preset.supplier_id) : "");
    const [st, setSt] = useState(preset && preset.store || (stores[0] ? stores[0].name : ""));
    const [meds, setMeds] = useState(null);
    const [lines, setLines] = useState(preset && preset.lines || []);
    const [note, setNote] = useState("");
    const [exp, setExp] = useState("");
    const [busy, setBusy] = useState(false);
    useEffect(() => {
      call(me, "getMedicines", "All").then((r) => r.success && setMeds(r.data));
    }, []);
    const add = (m) => setLines((l) => l.find((x) => x.medicine_id === m.id) ? l : l.concat([{ medicine_id: m.id, name: m.name, pack_size: Math.max(1, num(m.pack_size) || 1), unit: unitOf(m), qty: "", cost: isAdm(me) ? String(m.avg_cost || "") : "" }]));
    const go = async () => {
      if (!sup) {
        err("Choose the supplier");
        return;
      }
      const ls = lines.filter((l) => num(l.qty) > 0).map((l) => ({ medicine_id: l.medicine_id, qty: Math.round(num(l.qty)), cost: num(l.cost) }));
      if (!ls.length) {
        err("Enter quantities");
        return;
      }
      setBusy(true);
      const r = await call(me, "createPurchaseOrders", { orders: [{ supplier_id: sup, store: st, lines: ls, note, expected_date: exp }] });
      setBusy(false);
      r.success ? (ok(r.message), onDone(r.data)) : err(r.message);
    };
    return /* @__PURE__ */ React.createElement(Modal, { title: "New purchase order", onClose, wide: true }, /* @__PURE__ */ React.createElement("div", { className: "form-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Supplier *"), /* @__PURE__ */ React.createElement("select", { value: sup, onChange: (e) => setSup(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "Choose\u2026"), sups.map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: s.id }, s.name)))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Deliver to store"), /* @__PURE__ */ React.createElement(StoreSel, { stores, value: st, onChange: setSt })), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Add products"), meds ? /* @__PURE__ */ React.createElement(MedPicker, { meds, onPick: add }) : /* @__PURE__ */ React.createElement(Spin, null))), lines.length > 0 && /* @__PURE__ */ React.createElement("table", { style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Qty (units)"), isAdm(me) && /* @__PURE__ */ React.createElement("th", null, "Cost per unit"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, lines.map((l, i) => /* @__PURE__ */ React.createElement("tr", { key: l.medicine_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, l.name), l.pack_size > 1 && /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, "pack of ", l.pack_size, num(l.qty) > 0 ? " \xB7 " + Math.round(num(l.qty) / l.pack_size * 100) / 100 + " packs" : "")), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", value: l.qty, onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { qty: e.target.value }) : y)), style: { width: 90 } })), isAdm(me) && /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: l.cost, onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { cost: e.target.value }) : y)), style: { width: 100 } })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "ico-btn del", onClick: () => setLines((x) => x.filter((_, j) => j !== i)) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-xmark" }))))))), /* @__PURE__ */ React.createElement("div", { className: "form-grid", style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Expected delivery (optional)"), /* @__PURE__ */ React.createElement("input", { type: "date", value: exp, min: todayStr(), onChange: (e) => setExp(e.target.value) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Note to supplier (optional)"), /* @__PURE__ */ React.createElement("input", { value: note, onChange: (e) => setNote(e.target.value) }))), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: go, disabled: busy }, busy ? "Saving\u2026" : "Create order")));
  }
  function MakePOsModal({ me, stores, items, onClose, onDone }) {
    const [sups, setSups] = useState(null);
    const [map, setMap] = useState({});
    const [st, setSt] = useState(stores[0] ? stores[0].name : "");
    const [busy, setBusy] = useState(false);
    useEffect(() => {
      call(me, "getSuppliers").then((r) => {
        if (!r.success) return;
        const s = r.data.filter((x) => !x.is_deleted);
        setSups(s);
        const m = {};
        items.forEach((it) => {
          const hit = s.find((x) => x.name === it.supplier);
          m[it.medicine_id] = hit ? String(hit.id) : "";
        });
        setMap(m);
      });
    }, []);
    if (!sups) return /* @__PURE__ */ React.createElement(Modal, { title: "Make purchase orders", onClose }, /* @__PURE__ */ React.createElement(Spin, null));
    const groups = {};
    items.forEach((it) => {
      const k = map[it.medicine_id] || "";
      (groups[k] = groups[k] || []).push(it);
    });
    const go = async () => {
      if (groups[""]) {
        err("Choose a supplier for every product");
        return;
      }
      const orders = Object.keys(groups).map((k) => ({ supplier_id: k, store: st, lines: groups[k].map((it) => ({ medicine_id: it.medicine_id, qty: it.qty, cost: it.unit_cost || 0 })) }));
      setBusy(true);
      const r = await call(me, "createPurchaseOrders", { orders });
      setBusy(false);
      r.success ? (ok(r.message), onDone(r.data)) : err(r.message);
    };
    return /* @__PURE__ */ React.createElement(Modal, { title: "Make purchase orders", onClose, wide: true }, /* @__PURE__ */ React.createElement("p", { className: "hmx-help" }, "One order is made for each supplier. Products without a supplier need one chosen."), /* @__PURE__ */ React.createElement("div", { className: "form-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Deliver to store"), /* @__PURE__ */ React.createElement(StoreSel, { stores, value: st, onChange: setSt }))), /* @__PURE__ */ React.createElement("table", { style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Qty"), /* @__PURE__ */ React.createElement("th", null, "Supplier"))), /* @__PURE__ */ React.createElement("tbody", null, items.map((it) => /* @__PURE__ */ React.createElement("tr", { key: it.medicine_id }, /* @__PURE__ */ React.createElement("td", null, it.name), /* @__PURE__ */ React.createElement("td", null, it.qty), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("select", { value: map[it.medicine_id] || "", onChange: (e) => setMap((m) => Object.assign({}, m, { [it.medicine_id]: e.target.value })) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "Choose\u2026"), sups.map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: s.id }, s.name)))))))), /* @__PURE__ */ React.createElement("p", { className: "hmx-sub" }, Object.keys(groups).filter(Boolean).length, " order(s) will be made."), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: go, disabled: busy }, busy ? "Making\u2026" : "Make orders")));
  }
  HMX.MakePOsModal = MakePOsModal;
  function POView({ me, id, onBack }) {
    const [p, setP] = useState(null);
    const [recv, setRecv] = useState(false);
    const load = () => call(me, "getPurchaseOrder", id).then((r) => r.success ? setP(r.data) : err(r.message));
    useEffect(() => {
      load();
    }, [id]);
    if (!p) return /* @__PURE__ */ React.createElement(Spin, null);
    const open = (p.status === "Open" || p.status === "Part received") && !RO();
    const c = cfgNow();
    const text = () => "Purchase order " + p.po_no + " from " + (c.facilityName || "") + "\n" + p.lines.filter((l) => num(l.qty) > 0).map((l) => "\u2022 " + l.name + ": " + l.qty + (l.pack_size > 1 ? " (" + Math.round(l.qty / l.pack_size * 100) / 100 + " packs of " + l.pack_size + ")" : "")).join("\n") + "\nDeliver to: " + p.store + (p.expected_date ? "\nBy: " + fmtDate(p.expected_date) : "") + (p.note ? "\nNote: " + p.note : "") + "\nThank you.";
    const print = () => printDoc(
      "Purchase order " + p.po_no,
      "<p><b>To:</b> " + E(p.supplier_name) + (p.supplier_phone ? " \xB7 " + E(p.supplier_phone) : "") + (p.supplier_address ? "<br>" + E(p.supplier_address) : "") + "</p><p><b>Deliver to:</b> " + E(p.store) + " \xB7 <b>Date:</b> " + fmtDate(p.date) + (p.expected_date ? " \xB7 <b>Needed by:</b> " + fmtDate(p.expected_date) : "") + '</p><table class="doc-t"><tr><th>#</th><th>Product</th><th style="text-align:right">Quantity</th><th>Packs</th>' + (isAdm(me) ? '<th style="text-align:right">Unit cost</th><th style="text-align:right">Amount</th>' : "") + "</tr>" + p.lines.filter((l) => num(l.qty) > 0).map((l, i) => "<tr><td>" + (i + 1) + "</td><td>" + E(l.name) + '</td><td style="text-align:right">' + l.qty + "</td><td>" + (l.pack_size > 1 ? Math.round(l.qty / l.pack_size * 100) / 100 + " \xD7 " + l.pack_size : "") + "</td>" + (isAdm(me) ? '<td style="text-align:right">' + money(l.cost) + '</td><td style="text-align:right">' + money(l.qty * l.cost) + "</td>" : "") + "</tr>").join("") + (isAdm(me) ? '<tr><td colspan="5" style="text-align:right"><b>Estimated total</b></td><td style="text-align:right"><b>' + money(p.est_total) + "</b></td></tr>" : "") + "</table>" + (p.note ? "<p>Note: " + E(p.note) + "</p>" : "") + '<p style="margin-top:30px">Ordered by: ' + E(p.created_by) + " &nbsp; Signature: ____________________</p>"
    );
    const close = async () => {
      const any = p.lines.some((l) => num(l.received) > 0);
      if (!(await Swal.fire({ title: any ? "Close this order?" : "Cancel this order?", text: any ? "The rest will be marked as not coming." : "Nothing has been received yet.", icon: "warning", showCancelButton: true, confirmButtonColor: "#c62828" })).isConfirmed) return;
      const r = await call(me, "closePurchaseOrder", p.id);
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: onBack }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-arrow-left" }), " All orders"), /* @__PURE__ */ React.createElement("b", null, p.po_no), /* @__PURE__ */ React.createElement("span", null, p.supplier_name), /* @__PURE__ */ React.createElement("span", { className: "badge " + poBadge(p.status) }, p.status), /* @__PURE__ */ React.createElement("div", { style: { marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: print }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-print" }), " Print"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: () => openWa(p.supplier_phone, text()) }, /* @__PURE__ */ React.createElement("i", { className: "fab fa-whatsapp" }), " Send on WhatsApp"), open && /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary btn-sm", onClick: () => setRecv(true) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-truck-ramp-box" }), " Receive goods"), open && /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: close }, p.lines.some((l) => num(l.received) > 0) ? "Close order" : "Cancel order"))), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Ordered"), /* @__PURE__ */ React.createElement("th", null, "Received"), /* @__PURE__ */ React.createElement("th", null, "Still to come"), isAdm(me) && /* @__PURE__ */ React.createElement("th", null, "Cost"))), /* @__PURE__ */ React.createElement("tbody", null, p.lines.map((l) => /* @__PURE__ */ React.createElement("tr", { key: l.medicine_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, l.name), l.extra ? /* @__PURE__ */ React.createElement("span", { className: "badge b-blue", style: { marginLeft: 6 } }, "not on order") : null), /* @__PURE__ */ React.createElement("td", null, l.qty), /* @__PURE__ */ React.createElement("td", null, l.received || 0), /* @__PURE__ */ React.createElement("td", null, Math.max(0, num(l.qty) - num(l.received))), isAdm(me) && /* @__PURE__ */ React.createElement("td", null, money(l.cost)))))), (p.receipts || []).length > 0 && /* @__PURE__ */ React.createElement("div", { className: "hmx-sub", style: { padding: 10 } }, "Deliveries: ", p.receipts.map((x) => fmtDate(x.date) + " (" + x.units + " units" + (x.invoice_no ? ", invoice " + x.invoice_no : "") + ", " + x.by + ")").join(" \xB7 "))), recv && /* @__PURE__ */ React.createElement(ReceivePOModal, { me, po: p, onClose: () => setRecv(false), onDone: () => {
      setRecv(false);
      load();
    } }));
  }
  function ReceivePOModal({ me, po, onClose, onDone }) {
    const [meds, setMeds] = useState({});
    const [rows, setRows] = useState(() => po.lines.filter((l) => num(l.qty) - num(l.received) > 0).map((l) => ({ medicine_id: l.medicine_id, name: l.name, qty: String(Math.max(0, num(l.qty) - num(l.received))), batch_no: "", expiry_date: "", cost_price: isAdm(me) && l.cost ? String(l.cost) : "", selling_price: "" })));
    const [inv, setInv] = useState({ invoice_no: "", invoice_date: todayStr(), due_date: "", invoice_amount: "", record_bill: isAdm(me) });
    const [busy, setBusy] = useState(false);
    useEffect(() => {
      call(me, "getMedicines", "All").then((r) => {
        if (!r.success) return;
        const m = {};
        r.data.forEach((x) => m[x.id] = x);
        setMeds(m);
        setRows((rs) => rs.map((x) => x.selling_price === "" && m[x.medicine_id] && m[x.medicine_id].price ? Object.assign({}, x, { selling_price: String(m[x.medicine_id].price) }) : x));
      });
    }, []);
    const set = (i, k, v) => setRows((rs) => rs.map((x, j) => j === i ? Object.assign({}, x, { [k]: v }) : x));
    const total = rows.reduce((t, x) => t + num(x.qty) * num(x.cost_price), 0);
    const go = async () => {
      const lines = rows.filter((x) => num(x.qty) > 0);
      if (!lines.length) {
        err("Enter what arrived");
        return;
      }
      const bad = lines.find((x) => !(num(x.selling_price) > 0));
      if (bad) {
        err(bad.name + ": enter the selling price");
        return;
      }
      setBusy(true);
      const r = await call(me, "receivePurchaseOrder", Object.assign({ id: po.id, lines }, inv));
      setBusy(false);
      r.success ? (ok(r.message), onDone()) : err(r.message);
    };
    return /* @__PURE__ */ React.createElement(Modal, { title: "Receive goods \xB7 " + po.po_no, onClose, wide: true }, /* @__PURE__ */ React.createElement("p", { className: "hmx-help" }, "Change the quantity to what actually arrived (0 for items not delivered). Each line becomes a new batch. Prices are per single unit (tablet, bottle\u2026)."), /* @__PURE__ */ React.createElement("div", { style: { overflowX: "auto" } }, /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Qty"), /* @__PURE__ */ React.createElement("th", null, "Batch no."), /* @__PURE__ */ React.createElement("th", null, "Expiry"), /* @__PURE__ */ React.createElement("th", null, "Cost/unit"), /* @__PURE__ */ React.createElement("th", null, "Sell/unit"))), /* @__PURE__ */ React.createElement("tbody", null, rows.map((x, i) => /* @__PURE__ */ React.createElement("tr", { key: x.medicine_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, x.name), meds[x.medicine_id] && meds[x.medicine_id].pack_size > 1 ? /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, "pack of ", meds[x.medicine_id].pack_size) : null), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: x.qty, onChange: (e) => set(i, "qty", e.target.value), style: { width: 80 } })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { value: x.batch_no, onChange: (e) => set(i, "batch_no", e.target.value), style: { width: 110 } })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "date", value: x.expiry_date, onChange: (e) => set(i, "expiry_date", e.target.value) })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: x.cost_price, onChange: (e) => set(i, "cost_price", e.target.value), style: { width: 90 } })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: x.selling_price, onChange: (e) => set(i, "selling_price", e.target.value), style: { width: 90 } }))))))), /* @__PURE__ */ React.createElement("div", { className: "form-grid", style: { marginTop: 10 } }, isAdm(me) && /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", { className: "chk" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: inv.record_bill, onChange: (e) => setInv((v) => Object.assign({}, v, { record_bill: e.target.checked })) }), " Record the supplier's invoice (adds to what you owe ", po.supplier_name, ")")), isAdm(me) && inv.record_bill && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Invoice no."), /* @__PURE__ */ React.createElement("input", { value: inv.invoice_no, onChange: (e) => setInv((v) => Object.assign({}, v, { invoice_no: e.target.value })) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Invoice date"), /* @__PURE__ */ React.createElement("input", { type: "date", value: inv.invoice_date, onChange: (e) => setInv((v) => Object.assign({}, v, { invoice_date: e.target.value })) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Pay by (due date)"), /* @__PURE__ */ React.createElement("input", { type: "date", value: inv.due_date, onChange: (e) => setInv((v) => Object.assign({}, v, { due_date: e.target.value })) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Invoice total (blank = ", money(total), ")"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: inv.invoice_amount, onChange: (e) => setInv((v) => Object.assign({}, v, { invoice_amount: e.target.value })) })))), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: go, disabled: busy }, busy ? "Receiving\u2026" : "Receive into stock")));
  }
  function ReturnModal({ me, stores, sups, onClose, onDone, preset }) {
    const [sup, setSup] = useState(preset && preset.supplier_id ? String(preset.supplier_id) : "");
    const [batches, setBatches] = useState(null);
    const [q, setQ] = useState("");
    const [lines, setLines] = useState(preset && preset.lines || []);
    const [credit, setCredit] = useState(true);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    useEffect(() => {
      call(me, "getBatches", "", "All").then((r) => r.success && setBatches(r.data.filter((b) => num(b.qty_available) > 0)));
    }, []);
    const hits = q.trim() && batches ? batches.filter((b) => (b.medicine_name + " " + b.batch_no).toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
    const add = (b) => {
      setLines((l) => l.find((x) => x.batch_id === b.id) ? l : l.concat([{ batch_id: b.id, name: b.medicine_name, batch_no: b.batch_no, store: b.store, expiry_date: b.expiry_date, have: num(b.qty_available), qty: String(b.qty_available), reason: b.recalled ? "Recalled" : b.expired ? "Expired" : "" }]));
      setQ("");
      if (!sup && b.supplier_id) setSup(String(b.supplier_id));
    };
    const go = async () => {
      if (!sup) {
        err("Choose the supplier");
        return;
      }
      const ls = lines.filter((l) => num(l.qty) > 0);
      if (!ls.length) {
        err("Add the batches to return");
        return;
      }
      const over = ls.find((l) => num(l.qty) > l.have);
      if (over) {
        err(over.name + ": only " + over.have + " left in that batch");
        return;
      }
      setBusy(true);
      const r = await call(me, "returnToSupplier", { supplier_id: sup, credit, note, lines: ls.map((l) => ({ batch_id: l.batch_id, qty: Math.round(num(l.qty)), reason: l.reason })) });
      setBusy(false);
      r.success ? (ok(r.message), onDone()) : err(r.message);
    };
    return /* @__PURE__ */ React.createElement(Modal, { title: "Return stock to a supplier", onClose, wide: true }, /* @__PURE__ */ React.createElement("div", { className: "form-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Supplier *"), /* @__PURE__ */ React.createElement("select", { value: sup, onChange: (e) => setSup(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "Choose\u2026"), sups.map((s) => /* @__PURE__ */ React.createElement("option", { key: s.id, value: s.id }, s.name)))), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Find the batch"), /* @__PURE__ */ React.createElement("div", { className: "hmx-picker" }, /* @__PURE__ */ React.createElement("input", { className: "search", style: { maxWidth: "none" }, value: q, onChange: (e) => setQ(e.target.value), placeholder: "Product or batch number\u2026" }), hits.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "hmx-hits" }, hits.map((b) => /* @__PURE__ */ React.createElement("button", { type: "button", key: b.id, onClick: () => add(b) }, /* @__PURE__ */ React.createElement("b", null, b.medicine_name), /* @__PURE__ */ React.createElement("span", null, "batch ", b.batch_no, " \xB7 ", b.store, " \xB7 ", b.qty_available, " left \xB7 exp ", fmtDate(b.expiry_date), b.recalled ? " \xB7 RECALLED" : b.expired ? " \xB7 EXPIRED" : ""))))))), lines.length > 0 && /* @__PURE__ */ React.createElement("table", { style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product / batch"), /* @__PURE__ */ React.createElement("th", null, "Qty"), /* @__PURE__ */ React.createElement("th", null, "Reason"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, lines.map((l, i) => /* @__PURE__ */ React.createElement("tr", { key: l.batch_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, l.name), /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, "batch ", l.batch_no, " \xB7 ", l.store, " \xB7 ", l.have, " left")), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", max: l.have, value: l.qty, onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { qty: e.target.value }) : y)), style: { width: 80 } })), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("select", { value: l.reason, onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { reason: e.target.value }) : y)) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "\u2014"), /* @__PURE__ */ React.createElement("option", null, "Expired"), /* @__PURE__ */ React.createElement("option", null, "Near expiry"), /* @__PURE__ */ React.createElement("option", null, "Damaged"), /* @__PURE__ */ React.createElement("option", null, "Recalled"), /* @__PURE__ */ React.createElement("option", null, "Wrong item"), /* @__PURE__ */ React.createElement("option", null, "Excess"))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "ico-btn del", onClick: () => setLines((x) => x.filter((_, j) => j !== i)) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-xmark" }))))))), /* @__PURE__ */ React.createElement("div", { className: "form-grid", style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", { className: "chk" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: credit, onChange: (e) => setCredit(e.target.checked) }), " The supplier will credit us (the value comes off what we owe them)")), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Note"), /* @__PURE__ */ React.createElement("input", { value: note, onChange: (e) => setNote(e.target.value), placeholder: "e.g. collected by their rep" }))), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: go, disabled: busy }, busy ? "Saving\u2026" : "Return stock")));
  }
  HMX.ReturnModal = ReturnModal;
  function SupplierAccountsPage({ me }) {
    const [d, setD] = useState(null);
    const [sups, setSups] = useState([]);
    const [stmt, setStmt] = useState(null);
    const load = () => call(me, "getSupplierAccounts").then((r) => r.success ? setD(r.data) : err(r.message));
    useEffect(() => {
      load();
      call(me, "getSuppliers").then((r) => r.success && setSups(r.data.filter((s) => !s.is_deleted)));
    }, []);
    const pay = async (row) => {
      const r0 = await Swal.fire({
        title: "Pay " + row.name,
        confirmButtonText: "Record payment",
        showCancelButton: true,
        confirmButtonColor: "#1E2761",
        focusConfirm: false,
        html: "<div style='text-align:left;font-size:14px'>You owe <b>" + money(row.balance) + '</b></div><input id="sp-a" class="swal2-input" type="number" min="0" placeholder="Amount" value="' + Math.max(0, row.balance) + '" style="width:85%;margin:6px auto"><select id="sp-m" class="swal2-select" style="width:85%;margin:6px auto;display:block"><option>Transfer</option><option>Cash</option><option>Card</option><option>Cheque</option></select><input id="sp-r" class="swal2-input" placeholder="Reference (optional)" style="width:85%;margin:6px auto"><input id="sp-d" class="swal2-input" type="date" value="' + todayStr() + '" style="width:85%;margin:6px auto">',
        preConfirm: () => {
          const a = num(document.getElementById("sp-a").value);
          if (a <= 0) {
            Swal.showValidationMessage("Enter the amount");
            return false;
          }
          return { amount: a, method: document.getElementById("sp-m").value, reference: document.getElementById("sp-r").value, date: document.getElementById("sp-d").value };
        }
      });
      if (!r0.isConfirmed) return;
      const r = await call(me, "paySupplier", Object.assign({ supplier_id: row.id }, r0.value));
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    const addBill = async () => {
      const r0 = await Swal.fire({
        title: "Record a supplier invoice",
        confirmButtonText: "Save",
        showCancelButton: true,
        confirmButtonColor: "#1E2761",
        focusConfirm: false,
        html: '<select id="sb-s" class="swal2-select" style="width:85%;margin:6px auto;display:block"><option value="">Supplier\u2026</option>' + sups.map((s) => '<option value="' + s.id + '">' + E(s.name) + "</option>").join("") + '</select><input id="sb-n" class="swal2-input" placeholder="Invoice no." style="width:85%;margin:6px auto"><input id="sb-a" class="swal2-input" type="number" min="0" placeholder="Amount" style="width:85%;margin:6px auto"><label style="display:block;font-size:13px;margin-top:6px">Invoice date</label><input id="sb-d" class="swal2-input" type="date" value="' + todayStr() + '" style="width:85%;margin:2px auto"><label style="display:block;font-size:13px;margin-top:6px">Pay by</label><input id="sb-due" class="swal2-input" type="date" style="width:85%;margin:2px auto">',
        preConfirm: () => {
          const s = document.getElementById("sb-s").value, a = num(document.getElementById("sb-a").value);
          if (!s || a <= 0) {
            Swal.showValidationMessage("Choose the supplier and enter the amount");
            return false;
          }
          return { supplier_id: s, bill_no: document.getElementById("sb-n").value, amount: a, date: document.getElementById("sb-d").value, due_date: document.getElementById("sb-due").value };
        }
      });
      if (!r0.isConfirmed) return;
      const r = await call(me, "addSupplierBill", r0.value);
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    if (stmt) return /* @__PURE__ */ React.createElement(Statement, { me, id: stmt, onBack: () => {
      setStmt(null);
      load();
    } });
    if (!d) return /* @__PURE__ */ React.createElement(Spin, null);
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "stats" }, /* @__PURE__ */ React.createElement(Stat, { v: money(d.total_owed), l: "You owe suppliers", c: "d" }), /* @__PURE__ */ React.createElement(Stat, { v: money(d.total_overdue), l: "Overdue", c: d.total_overdue > 0 ? "d" : "s" }), /* @__PURE__ */ React.createElement(Stat, { v: d.rows.length, l: "Suppliers with accounts", c: "i" })), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("div", { className: "tbl-top" }, /* @__PURE__ */ React.createElement("span", { className: "hmx-sub" }, "Invoices are added when goods are received on a purchase order (or by hand). Payments clear the oldest invoices first."), /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }), !RO() && /* @__PURE__ */ React.createElement("button", { className: "btn btn-light btn-sm", onClick: addBill }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-file-invoice" }), " Add invoice")), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Supplier"), /* @__PURE__ */ React.createElement("th", null, "Invoiced"), /* @__PURE__ */ React.createElement("th", null, "Paid"), /* @__PURE__ */ React.createElement("th", null, "Credits"), /* @__PURE__ */ React.createElement("th", null, "Balance"), /* @__PURE__ */ React.createElement("th", null, "Overdue"), /* @__PURE__ */ React.createElement("th", null, "Next due"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, d.rows.length ? d.rows.map((x) => /* @__PURE__ */ React.createElement("tr", { key: x.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, x.name), /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, x.phone)), /* @__PURE__ */ React.createElement("td", null, money(x.billed)), /* @__PURE__ */ React.createElement("td", null, money(x.paid)), /* @__PURE__ */ React.createElement("td", null, money(x.credit)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", { style: { color: x.balance > 0 ? "var(--danger)" : "inherit" } }, money(x.balance))), /* @__PURE__ */ React.createElement("td", null, x.overdue > 0 ? /* @__PURE__ */ React.createElement("span", { className: "badge b-red" }, money(x.overdue)) : "\u2014"), /* @__PURE__ */ React.createElement("td", null, x.next_due ? fmtDate(x.next_due) : "\u2014"), /* @__PURE__ */ React.createElement("td", { style: { whiteSpace: "nowrap" } }, x.balance > 0 && !RO() && /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary btn-sm", onClick: () => pay(x) }, "Pay"), " ", /* @__PURE__ */ React.createElement("button", { className: "btn btn-light btn-sm", onClick: () => setStmt(x.id) }, "Statement")))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "8", className: "empty" }, "No supplier invoices yet"))))));
  }
  function Statement({ me, id, onBack }) {
    const [d, setD] = useState(null);
    useEffect(() => {
      call(me, "getSupplierStatement", id).then((r) => r.success ? setD(r.data) : err(r.message));
    }, [id]);
    if (!d) return /* @__PURE__ */ React.createElement(Spin, null);
    const print = () => printDoc(
      "Supplier statement \xB7 " + d.supplier.name,
      "<p>Balance: <b>" + money(d.balance.balance) + "</b> (invoiced " + money(d.balance.billed) + ", paid " + money(d.balance.paid) + ", credits " + money(d.balance.credit) + ')</p><table class="doc-t"><tr><th>Date</th><th>Type</th><th>Reference</th><th>Details</th><th style="text-align:right">Invoice</th><th style="text-align:right">Paid / credit</th><th style="text-align:right">Balance</th></tr>' + d.entries.map((e) => "<tr><td>" + fmtDate(e.date) + "</td><td>" + E(e.kind) + "</td><td>" + E(e.ref) + "</td><td>" + E(e.detail) + '</td><td style="text-align:right">' + (e.debit ? money(e.debit) : "") + '</td><td style="text-align:right">' + (e.credit ? money(e.credit) : "") + '</td><td style="text-align:right">' + money(e.balance) + "</td></tr>").join("") + "</table>"
    );
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", onClick: onBack }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-arrow-left" }), " All suppliers"), /* @__PURE__ */ React.createElement("b", null, d.supplier.name), /* @__PURE__ */ React.createElement("span", null, "Balance ", /* @__PURE__ */ React.createElement("b", null, money(d.balance.balance))), /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost btn-sm", style: { marginLeft: "auto" }, onClick: print }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-print" }), " Print")), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Date"), /* @__PURE__ */ React.createElement("th", null, "Type"), /* @__PURE__ */ React.createElement("th", null, "Reference"), /* @__PURE__ */ React.createElement("th", null, "Details"), /* @__PURE__ */ React.createElement("th", null, "Invoice"), /* @__PURE__ */ React.createElement("th", null, "Paid / credit"), /* @__PURE__ */ React.createElement("th", null, "Balance"))), /* @__PURE__ */ React.createElement("tbody", null, d.entries.length ? d.entries.map((e) => /* @__PURE__ */ React.createElement("tr", { key: e.id }, /* @__PURE__ */ React.createElement("td", null, fmtDate(e.date)), /* @__PURE__ */ React.createElement("td", null, e.kind, e.kind === "Invoice" && e.unpaid > 0 && e.due_date && e.due_date < todayStr() ? /* @__PURE__ */ React.createElement("span", { className: "badge b-red", style: { marginLeft: 6 } }, "overdue") : null), /* @__PURE__ */ React.createElement("td", null, e.ref), /* @__PURE__ */ React.createElement("td", null, e.detail), /* @__PURE__ */ React.createElement("td", null, e.debit ? money(e.debit) : ""), /* @__PURE__ */ React.createElement("td", null, e.credit ? money(e.credit) : e.value ? "(" + money(e.value) + ")" : ""), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, money(e.balance))))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7", className: "empty" }, "Nothing yet"))))));
  }
  HMX.SupplierAccountsPage = SupplierAccountsPage;
  function QuotationsPage({ me, stores, store }) {
    const [list, setList] = useState(null);
    const [newOpen, setNewOpen] = useState(false);
    const load = () => call(me, "getQuotations").then((r) => r.success ? setList(r.data) : err(r.message));
    useEffect(() => {
      load();
    }, []);
    const toSale = (q) => {
      window.__posLoad = { quote_id: q.state === "Open" ? q.id : "", items: q.items.map((it) => ({ medicine_id: it.medicine_id, qty: it.qty, sell_as: it.sell_as, price: it.price })), customer_name: q.customer_name, customer_phone: q.customer_phone, customer_id: q.customer_id || "", store: q.store };
      window.__go && window.__go("pos");
    };
    const cancel = async (q) => {
      if (!(await Swal.fire({ title: "Cancel " + q.quote_no + "?", icon: "warning", showCancelButton: true, confirmButtonColor: "#c62828" })).isConfirmed) return;
      const r = await call(me, "cancelQuotation", q.id);
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    const st = (s) => s === "Open" ? "b-amber" : s === "Converted" ? "b-green" : "b-red";
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, /* @__PURE__ */ React.createElement("div", { className: "tbl-top" }, /* @__PURE__ */ React.createElement("span", { className: "hmx-sub" }, "Price quotes and proforma invoices for clinics, companies and HMOs. Prices are fixed on the quote; stock is not reserved."), /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }), !RO() && /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary btn-sm", onClick: () => setNewOpen(true) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-plus" }), " New quotation")), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "No."), /* @__PURE__ */ React.createElement("th", null, "Date"), /* @__PURE__ */ React.createElement("th", null, "For"), /* @__PURE__ */ React.createElement("th", null, "Total"), /* @__PURE__ */ React.createElement("th", null, "Valid until"), /* @__PURE__ */ React.createElement("th", null, "Status"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, list === null ? /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7" }, /* @__PURE__ */ React.createElement(Spin, null))) : list.length ? list.map((q) => /* @__PURE__ */ React.createElement("tr", { key: q.id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, q.quote_no), /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, q.kind === "proforma" ? "Proforma invoice" : "Quotation")), /* @__PURE__ */ React.createElement("td", null, fmtDate(q.date)), /* @__PURE__ */ React.createElement("td", null, q.company || q.customer_name, /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, q.company ? q.customer_name : "", " ", q.customer_phone)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, money(q.total))), /* @__PURE__ */ React.createElement("td", null, fmtDate(q.valid_until)), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("span", { className: "badge " + st(q.state) }, q.state), q.receipt_no ? /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, q.receipt_no) : null), /* @__PURE__ */ React.createElement("td", { style: { whiteSpace: "nowrap" } }, /* @__PURE__ */ React.createElement("button", { className: "ico-btn", title: "Print", onClick: () => printQuote(q) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-print" })), /* @__PURE__ */ React.createElement("button", { className: "ico-btn", title: "Send on WhatsApp", onClick: () => openWa(q.customer_phone, quoteText(q)) }, /* @__PURE__ */ React.createElement("i", { className: "fab fa-whatsapp" })), (q.state === "Open" || q.state === "Expired") && !RO() && /* @__PURE__ */ React.createElement("button", { className: "btn btn-light btn-sm", onClick: () => toSale(q) }, "Sell"), q.state === "Open" && !RO() && /* @__PURE__ */ React.createElement("button", { className: "ico-btn del", title: "Cancel", onClick: () => cancel(q) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-ban" }))))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "7", className: "empty" }, "No quotations yet"))))), newOpen && /* @__PURE__ */ React.createElement(QuoteModal, { me, stores, onClose: () => setNewOpen(false), onDone: (q) => {
      setNewOpen(false);
      load();
      printQuote(q);
    } }));
  }
  const qtyWord = (it) => it.sell_as === "pack" ? it.qty === 1 ? "pack" : "packs" : it.unit_word ? it.unit_word + (it.qty === 1 ? "" : "s") : "";
  function quoteText(q) {
    const c = cfgNow();
    return (q.kind === "proforma" ? "PROFORMA INVOICE " : "QUOTATION ") + q.quote_no + "\n" + (c.facilityName || "") + "\n\n" + q.items.map((it) => "\u2022 " + it.name + " \xD7 " + it.qty + " " + qtyWord(it) + " @ " + money(it.price) + " = " + money(it.line_total)).join("\n") + "\n\nSubtotal: " + money(q.subtotal) + (q.discount > 0 ? "\nDiscount: \u2212" + money(q.discount) : "") + (q.tax > 0 ? "\nTax: " + money(q.tax) : "") + "\n*Total: " + money(q.total) + "*\nValid until " + fmtDate(q.valid_until) + (c.phone ? "\nCall: " + c.phone : "");
  }
  function printQuote(q) {
    const c = cfgNow();
    printDoc(
      (q.kind === "proforma" ? "Proforma invoice " : "Quotation ") + q.quote_no,
      "<p><b>For:</b> " + E(q.company || q.customer_name) + (q.company && q.customer_name ? " \xB7 Attn: " + E(q.customer_name) : "") + (q.customer_phone ? " \xB7 " + E(q.customer_phone) : "") + (q.customer_address ? "<br>" + E(q.customer_address) : "") + "</p><p><b>Date:</b> " + fmtDate(q.date) + " \xB7 <b>Valid until:</b> " + fmtDate(q.valid_until) + (c.regNo ? " \xB7 " + E(c.regNo) : "") + '</p><table class="doc-t"><tr><th>#</th><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Amount</th></tr>' + q.items.map((it, i) => "<tr><td>" + (i + 1) + "</td><td>" + E(it.name) + (it.sell_as === "pack" ? " (pack of " + it.pack_size + ")" : "") + (it.in_stock ? "" : " <i>(to be ordered)</i>") + '</td><td style="text-align:right">' + it.qty + " " + E(qtyWord(it)) + '</td><td style="text-align:right">' + money(it.price) + '</td><td style="text-align:right">' + money(it.line_total) + "</td></tr>").join("") + '<tr><td colspan="4" style="text-align:right">Subtotal</td><td style="text-align:right">' + money(q.subtotal) + "</td></tr>" + (q.discount > 0 ? '<tr><td colspan="4" style="text-align:right">Discount</td><td style="text-align:right">\u2212' + money(q.discount) + "</td></tr>" : "") + (q.tax > 0 ? '<tr><td colspan="4" style="text-align:right">Tax (' + q.tax_percent + '%)</td><td style="text-align:right">' + money(q.tax) + "</td></tr>" : "") + '<tr><td colspan="4" style="text-align:right"><b>Total</b></td><td style="text-align:right"><b>' + money(q.total) + "</b></td></tr></table>" + (q.note ? "<p>" + E(q.note) + "</p>" : "") + `<p class='doc-sub'>Prices are valid until the date shown. Stock is not reserved until payment.</p><p style="margin-top:30px">Prepared by: ` + E(q.created_by) + " &nbsp; Signature & stamp: ____________________</p>"
    );
  }
  HMX.printQuote = printQuote;
  function QuoteModal({ me, stores, onClose, onDone, preset }) {
    const canPrice = me.role === "Admin" || me.role === "Pharmacist";
    const [f, setF] = useState(Object.assign({ customer_name: "", customer_phone: "", company: "", customer_address: "", kind: "quotation", valid_days: 7, note: "", discount_type: "percent", discount_value: "", store: stores[0] ? stores[0].name : "" }, preset || {}));
    const [meds, setMeds] = useState(null);
    const [lines, setLines] = useState(preset && preset.items || []);
    const [busy, setBusy] = useState(false);
    const set = (k, v) => setF((p) => Object.assign({}, p, { [k]: v }));
    useEffect(() => {
      call(me, "getMedicines", f.store || "All").then((r) => r.success && setMeds(r.data));
    }, [f.store]);
    const add = (m) => setLines((l) => l.concat([{ medicine_id: m.id, name: m.name, pack_size: Math.max(1, num(m.pack_size) || 1), sell_as: m.sell_pack_default && num(m.pack_size) > 1 ? "pack" : "unit", qty: 1, price: "" }]));
    const est = (l) => {
      const m = (meds || []).find((x) => x.id === l.medicine_id);
      if (!m) return 0;
      const ps = Math.max(1, num(m.pack_size) || 1);
      return l.sell_as === "pack" && ps > 1 ? num(m.pack_price) || num(m.price) * ps : num(m.price);
    };
    const go = async () => {
      if (!lines.length) {
        err("Add products");
        return;
      }
      if (!f.customer_name.trim() && !f.company.trim()) {
        err("Enter who the quotation is for");
        return;
      }
      setBusy(true);
      const r = await call(me, "createQuotation", Object.assign({}, f, { customer_name: f.customer_name.trim() || f.company.trim(), items: lines.map((l) => ({ medicine_id: l.medicine_id, qty: num(l.qty), sell_as: l.sell_as, price: canPrice && l.price !== "" ? num(l.price) : void 0 })) }));
      setBusy(false);
      r.success ? (ok(r.message), onDone(r.data)) : err(r.message);
    };
    return /* @__PURE__ */ React.createElement(Modal, { title: "New quotation", onClose, wide: true }, /* @__PURE__ */ React.createElement("div", { className: "form-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Type"), /* @__PURE__ */ React.createElement("select", { value: f.kind, onChange: (e) => set("kind", e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "quotation" }, "Quotation"), /* @__PURE__ */ React.createElement("option", { value: "proforma" }, "Proforma invoice"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Valid for (days)"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", max: "90", value: f.valid_days, onChange: (e) => set("valid_days", e.target.value) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Company / clinic"), /* @__PURE__ */ React.createElement("input", { value: f.company, onChange: (e) => set("company", e.target.value), placeholder: "optional" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Contact name *"), /* @__PURE__ */ React.createElement("input", { value: f.customer_name, onChange: (e) => set("customer_name", e.target.value) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Phone"), /* @__PURE__ */ React.createElement("input", { value: f.customer_phone, onChange: (e) => set("customer_phone", e.target.value), inputMode: "tel" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Address"), /* @__PURE__ */ React.createElement("input", { value: f.customer_address, onChange: (e) => set("customer_address", e.target.value) })), stores.length > 1 && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Prices from store"), /* @__PURE__ */ React.createElement(StoreSel, { stores, value: f.store, onChange: (v) => set("store", v) })), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Add products"), meds ? /* @__PURE__ */ React.createElement(MedPicker, { meds, onPick: add }) : /* @__PURE__ */ React.createElement(Spin, null))), lines.length > 0 && /* @__PURE__ */ React.createElement("table", { style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Sell as"), /* @__PURE__ */ React.createElement("th", null, "Qty"), /* @__PURE__ */ React.createElement("th", null, canPrice ? "Price (blank = shelf)" : "Price"), /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, lines.map((l, i) => /* @__PURE__ */ React.createElement("tr", { key: i }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, l.name)), /* @__PURE__ */ React.createElement("td", null, l.pack_size > 1 ? /* @__PURE__ */ React.createElement("select", { value: l.sell_as, onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { sell_as: e.target.value, price: "" }) : y)) }, /* @__PURE__ */ React.createElement("option", { value: "unit" }, "Unit"), /* @__PURE__ */ React.createElement("option", { value: "pack" }, "Pack of ", l.pack_size)) : "Unit"), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", value: l.qty, onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { qty: e.target.value }) : y)), style: { width: 70 } })), /* @__PURE__ */ React.createElement("td", null, canPrice ? /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: l.price, placeholder: String(est(l)), onChange: (e) => setLines((x) => x.map((y, j) => j === i ? Object.assign({}, y, { price: e.target.value }) : y)), style: { width: 100 } }) : money(est(l))), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("button", { className: "ico-btn del", onClick: () => setLines((x) => x.filter((_, j) => j !== i)) }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-xmark" }))))))), /* @__PURE__ */ React.createElement("div", { className: "form-grid", style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Discount"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 6 } }, /* @__PURE__ */ React.createElement("select", { value: f.discount_type, onChange: (e) => set("discount_type", e.target.value), style: { width: 80 } }, /* @__PURE__ */ React.createElement("option", { value: "percent" }, "%"), /* @__PURE__ */ React.createElement("option", { value: "amount" }, window.__CUR || "\u20A6")), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: f.discount_value, onChange: (e) => set("discount_value", e.target.value), placeholder: "0" }))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Note on the quotation"), /* @__PURE__ */ React.createElement("input", { value: f.note, onChange: (e) => set("note", e.target.value), placeholder: "e.g. delivery within Ilorin is free" }))), /* @__PURE__ */ React.createElement("p", { className: "hmx-sub" }, "Wholesale prices are used if the contact is saved as a wholesale customer (same phone number)."), /* @__PURE__ */ React.createElement("div", { className: "modal-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", onClick: onClose }, "Cancel"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: go, disabled: busy }, busy ? "Saving\u2026" : "Save and print")));
  }
  HMX.QuotationsPage = QuotationsPage;
  HMX.QuoteModal = QuoteModal;
  function StockHealthPage({ me, store }) {
    const [days, setDays] = useState("90"), [idle, setIdle] = useState("90");
    const [d, setD] = useState(null), [tab, setTab] = useState("near");
    const admin = isAdm(me);
    const load = () => {
      setD(null);
      call(me, "getStockHealth", { store, days: num(days), idleDays: num(idle) }).then((r) => r.success ? setD(r.data) : err(r.message));
    };
    useEffect(() => {
      load();
    }, [store]);
    const exportCsv = () => {
      if (!d) return;
      if (tab === "near") csvDownload("near-expiry.csv", [["Product", "Batch", "Store", "Expiry", "Days left", "Qty", "Sold per week", "Will sell", "At risk", "Value at risk (selling)"].concat(admin ? ["Value at risk (cost)"] : []).concat(["Advice"])].concat(d.near.map((x) => [x.name, x.batch_no, x.store, x.expiry_date, x.days_left, x.qty, x.per_week, x.will_sell, x.at_risk, x.risk_retail].concat(admin ? [x.risk_cost] : []).concat([x.advice]))));
      else if (tab === "expired") csvDownload("expired-on-shelf.csv", [["Product", "Batch", "Store", "Expiry", "Qty", "Selling value"].concat(admin ? ["Cost value"] : [])].concat(d.expired.map((x) => [x.name, x.batch_no, x.store, x.expiry_date, x.qty, x.retail_value].concat(admin ? [x.cost_value] : []))));
      else csvDownload("slow-moving.csv", [["Product", "Stock", "Last sold", "Selling value"].concat(admin ? ["Cost value"] : [])].concat(d.slow.map((x) => [x.name, x.stock, x.last_sold || "never", x.retail_value].concat(admin ? [x.cost_value] : []))));
    };
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 12, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Expiring within (days)"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "7", max: "365", value: days, onChange: (e) => setDays(e.target.value), style: { width: 110 } })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Not sold for (days)"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "14", max: "365", value: idle, onChange: (e) => setIdle(e.target.value), style: { width: 110 } })), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: load }, "Refresh"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", style: { marginLeft: "auto" }, onClick: exportCsv, disabled: !d }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-file-excel" }), " Excel (CSV)")), !d ? /* @__PURE__ */ React.createElement(Spin, null) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "stats" }, /* @__PURE__ */ React.createElement(Stat, { v: d.summary.at_risk_units, l: "Units may expire unsold (" + money(admin ? d.summary.at_risk_cost : d.summary.at_risk_retail) + (admin ? " cost)" : ")"), c: "d" }), /* @__PURE__ */ React.createElement(Stat, { v: d.summary.expired_batches, l: "Expired batches on shelf (" + money(admin ? d.summary.expired_cost : d.summary.expired_retail) + (admin ? " cost)" : ")"), c: "w" }), /* @__PURE__ */ React.createElement(Stat, { v: d.summary.slow_items, l: "Slow-moving products (" + money(admin ? d.summary.slow_cost : d.summary.slow_retail) + (admin ? " cost)" : ")"), c: "i" })), /* @__PURE__ */ React.createElement("div", { className: "hmx-tabs" }, /* @__PURE__ */ React.createElement("button", { className: tab === "near" ? "on" : "", onClick: () => setTab("near") }, "Near expiry (", d.near.length, ")"), /* @__PURE__ */ React.createElement("button", { className: tab === "expired" ? "on" : "", onClick: () => setTab("expired") }, "Expired on shelf (", d.expired.length, ")"), /* @__PURE__ */ React.createElement("button", { className: tab === "slow" ? "on" : "", onClick: () => setTab("slow") }, "Slow moving (", d.slow.length, ")")), /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap" }, tab === "near" && /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Batch"), /* @__PURE__ */ React.createElement("th", null, "Expiry"), /* @__PURE__ */ React.createElement("th", null, "Qty"), /* @__PURE__ */ React.createElement("th", null, "Sold / week"), /* @__PURE__ */ React.createElement("th", null, "Will sell"), /* @__PURE__ */ React.createElement("th", null, "At risk"), /* @__PURE__ */ React.createElement("th", null, "Advice"))), /* @__PURE__ */ React.createElement("tbody", null, d.near.length ? d.near.map((x) => /* @__PURE__ */ React.createElement("tr", { key: x.batch_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, x.name), /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, x.store)), /* @__PURE__ */ React.createElement("td", null, x.batch_no), /* @__PURE__ */ React.createElement("td", null, fmtDate(x.expiry_date), " ", /* @__PURE__ */ React.createElement("span", { className: "badge b-amber" }, x.days_left, "d")), /* @__PURE__ */ React.createElement("td", null, x.qty), /* @__PURE__ */ React.createElement("td", null, x.per_week), /* @__PURE__ */ React.createElement("td", null, x.will_sell), /* @__PURE__ */ React.createElement("td", null, x.at_risk > 0 ? /* @__PURE__ */ React.createElement("b", { style: { color: "var(--danger)" } }, x.at_risk, " (", money(admin ? x.risk_cost : x.risk_retail), ")") : "0"), /* @__PURE__ */ React.createElement("td", null, x.at_risk > 0 ? x.advice : /* @__PURE__ */ React.createElement("span", { className: "badge b-green" }, x.advice)))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "8", className: "empty" }, "Nothing expiring in the next ", d.days, " days")))), tab === "expired" && /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "Batch"), /* @__PURE__ */ React.createElement("th", null, "Store"), /* @__PURE__ */ React.createElement("th", null, "Expired"), /* @__PURE__ */ React.createElement("th", null, "Qty"), /* @__PURE__ */ React.createElement("th", null, "Value"))), /* @__PURE__ */ React.createElement("tbody", null, d.expired.length ? d.expired.map((x) => /* @__PURE__ */ React.createElement("tr", { key: x.batch_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, x.name)), /* @__PURE__ */ React.createElement("td", null, x.batch_no), /* @__PURE__ */ React.createElement("td", null, x.store), /* @__PURE__ */ React.createElement("td", null, fmtDate(x.expiry_date)), /* @__PURE__ */ React.createElement("td", null, x.qty), /* @__PURE__ */ React.createElement("td", null, money(admin ? x.cost_value : x.retail_value)))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "6", className: "empty" }, "No expired stock on the shelves")))), tab === "slow" && /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Product"), /* @__PURE__ */ React.createElement("th", null, "In stock"), /* @__PURE__ */ React.createElement("th", null, "Last sold"), /* @__PURE__ */ React.createElement("th", null, "Value"))), /* @__PURE__ */ React.createElement("tbody", null, d.slow.length ? d.slow.map((x) => /* @__PURE__ */ React.createElement("tr", { key: x.medicine_id }, /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, x.name)), /* @__PURE__ */ React.createElement("td", null, x.stock), /* @__PURE__ */ React.createElement("td", null, x.last_sold ? fmtDate(x.last_sold) + " (" + x.days_idle + " days ago)" : "Never"), /* @__PURE__ */ React.createElement("td", null, money(admin ? x.cost_value : x.retail_value)))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "4", className: "empty" }, "Every product sold in the last ", d.idleDays, " days"))))), /* @__PURE__ */ React.createElement("p", { className: "hmx-sub", style: { marginTop: 8 } }, "\u201CAt risk\u201D uses the last 90 days of sales and sells the first-expiring batch first. Expired and recalled stock can be sent back from Purchase Orders \u203A Returns to suppliers.")));
  }
  HMX.StockHealthPage = StockHealthPage;
  function ControlledRegisterPage({ me, store }) {
    const [meds, setMeds] = useState([]);
    const [mid, setMid] = useState("");
    const [from, setFrom] = useState(() => {
      const d2 = new Date(Date.now() - 29 * 864e5);
      return d2.toISOString().slice(0, 10);
    });
    const [to, setTo] = useState(todayStr());
    const [d, setD] = useState(null);
    useEffect(() => {
      call(me, "getMedicines", "All").then((r) => r.success && setMeds(r.data.filter((m) => m.is_controlled)));
    }, []);
    const load = () => {
      setD(null);
      call(me, "getControlledRegister", { medicine_id: mid, from, to, store }).then((r) => r.success ? setD(r.data) : err(r.message));
    };
    useEffect(() => {
      load();
    }, [store]);
    const print = () => {
      if (!d) return;
      const c = cfgNow();
      printDoc(
        "Controlled drugs register",
        "<p>" + fmtDate(d.from) + " to " + fmtDate(d.to) + " \xB7 " + E(d.store === "All" ? "All stores" : d.store) + (c.premisesNo ? " \xB7 Premises licence: " + E(c.premisesNo) : "") + "</p>" + d.medicines.map((m) => '<h3 class="doc-g">' + E(m.name) + (m.strength ? " " + E(m.strength) : "") + (m.nafdac_no ? " \xB7 NAFDAC " + E(m.nafdac_no) : "") + '</h3><table class="doc-t"><tr><th>Date</th><th>Type</th><th>Batch</th><th>Patient / supplier</th><th>Prescription</th><th style="text-align:right">In</th><th style="text-align:right">Out</th><th style="text-align:right">Balance</th><th>By</th></tr><tr><td colspan="7"><i>Opening balance</i></td><td style="text-align:right"><b>' + m.opening + "</b></td><td></td></tr>" + m.entries.map((e) => "<tr><td>" + fmtDT(e.time) + "</td><td>" + E(e.type) + "</td><td>" + E(e.batch_no) + "</td><td>" + E(e.patient ? e.patient + (e.phone ? " (" + e.phone + ")" : "") : e.note) + "</td><td>" + E(e.prescription || "") + '</td><td style="text-align:right">' + (e.qty_in || "") + '</td><td style="text-align:right">' + (e.qty_out || "") + '</td><td style="text-align:right">' + e.balance + "</td><td>" + E(e.by) + "</td></tr>").join("") + '<tr><td colspan="7"><i>Closing balance</i></td><td style="text-align:right"><b>' + m.closing + "</b></td><td></td></tr></table>").join("") + '<p style="margin-top:30px">Superintendent pharmacist: ____________________ &nbsp; Date: __________</p>'
      );
    };
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 12, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Drug"), /* @__PURE__ */ React.createElement("select", { value: mid, onChange: (e) => setMid(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "All controlled drugs"), meds.map((m) => /* @__PURE__ */ React.createElement("option", { key: m.id, value: m.id }, m.name)))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "From"), /* @__PURE__ */ React.createElement("input", { type: "date", value: from, max: to, onChange: (e) => setFrom(e.target.value) })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "To"), /* @__PURE__ */ React.createElement("input", { type: "date", value: to, max: todayStr(), onChange: (e) => setTo(e.target.value) })), /* @__PURE__ */ React.createElement("button", { className: "btn btn-primary", onClick: load }, "Show"), /* @__PURE__ */ React.createElement("button", { className: "btn btn-ghost", style: { marginLeft: "auto" }, onClick: print, disabled: !d }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-print" }), " Print register")), !meds.length && /* @__PURE__ */ React.createElement("div", { className: "hmx-note" }, /* @__PURE__ */ React.createElement("i", { className: "fas fa-circle-info" }), " No product is marked as a controlled drug yet. Mark them in Medicines \u203A Edit \u203A Controlled drug."), !d ? /* @__PURE__ */ React.createElement(Spin, null) : d.medicines.map((m) => /* @__PURE__ */ React.createElement("div", { className: "tbl-wrap", key: m.medicine_id, style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "tbl-top" }, /* @__PURE__ */ React.createElement("b", null, m.name, " ", m.strength), m.nafdac_no ? /* @__PURE__ */ React.createElement("span", { className: "badge b-blue" }, "NAFDAC ", m.nafdac_no) : null, /* @__PURE__ */ React.createElement("div", { style: { flex: 1 } }), /* @__PURE__ */ React.createElement("span", null, "Opening ", /* @__PURE__ */ React.createElement("b", null, m.opening), " \xB7 In ", m.received, " \xB7 Out ", m.issued, " \xB7 Closing ", /* @__PURE__ */ React.createElement("b", null, m.closing))), /* @__PURE__ */ React.createElement("table", null, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "Date"), /* @__PURE__ */ React.createElement("th", null, "Type"), /* @__PURE__ */ React.createElement("th", null, "Batch"), /* @__PURE__ */ React.createElement("th", null, "Patient / note"), /* @__PURE__ */ React.createElement("th", null, "Prescription"), /* @__PURE__ */ React.createElement("th", null, "In"), /* @__PURE__ */ React.createElement("th", null, "Out"), /* @__PURE__ */ React.createElement("th", null, "Balance"), /* @__PURE__ */ React.createElement("th", null, "By"))), /* @__PURE__ */ React.createElement("tbody", null, m.entries.length ? m.entries.map((e, i) => /* @__PURE__ */ React.createElement("tr", { key: i }, /* @__PURE__ */ React.createElement("td", null, fmtDT(e.time)), /* @__PURE__ */ React.createElement("td", null, e.type), /* @__PURE__ */ React.createElement("td", null, e.batch_no), /* @__PURE__ */ React.createElement("td", null, e.patient ? /* @__PURE__ */ React.createElement(React.Fragment, null, e.patient, /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, e.phone, " ", e.receipt_no)) : e.note), /* @__PURE__ */ React.createElement("td", null, e.prescription || ""), /* @__PURE__ */ React.createElement("td", null, e.qty_in || ""), /* @__PURE__ */ React.createElement("td", null, e.qty_out || ""), /* @__PURE__ */ React.createElement("td", null, /* @__PURE__ */ React.createElement("b", null, e.balance)), /* @__PURE__ */ React.createElement("td", null, e.by))) : /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { colSpan: "9", className: "empty" }, "No movement in this period")))))));
  }
  HMX.ControlledRegisterPage = ControlledRegisterPage;
  HMX.recall = async function(me, b, onDone) {
    if (RO()) {
      err("Recall the batch on the shop computer");
      return;
    }
    if (b.recalled) {
      if (!(await Swal.fire({ title: "Lift the recall on batch " + b.batch_no + "?", text: "It can be sold again.", icon: "question", showCancelButton: true, confirmButtonColor: "#1E2761" })).isConfirmed) return;
      const r2 = await call(me, "setBatchRecall", { batch_id: b.id, recalled: false });
      r2.success ? (ok(r2.message), onDone && onDone()) : err(r2.message);
      return;
    }
    const r0 = await Swal.fire({ title: "Recall batch " + b.batch_no + "?", html: "<b>" + E(b.medicine_name) + "</b>: this batch will be blocked from sale at once.", input: "text", inputPlaceholder: "Reason, e.g. NAFDAC recall notice 12/2026", icon: "warning", showCancelButton: true, confirmButtonColor: "#c62828", confirmButtonText: "Recall batch" });
    if (!r0.isConfirmed) return;
    const r = await call(me, "setBatchRecall", { batch_id: b.id, recalled: true, note: r0.value || "" });
    if (!r.success) {
      err(r.message);
      return;
    }
    ok(r.message);
    onDone && onDone();
    HMX.trace(me, b);
  };
  HMX.trace = async function(me, b) {
    const r = await call(me, "getRecallTrace", b.id);
    if (!r.success) {
      err(r.message);
      return;
    }
    const d = r.data;
    const rows = d.sales.map((s) => "<tr><td>" + fmtDate(s.date) + "</td><td>" + E(s.receipt_no) + "</td><td>" + E(s.customer_name || "Walk-in") + "</td><td>" + (s.customer_phone ? '<a href="tel:' + E(s.customer_phone) + '">' + E(s.customer_phone) + "</a>" : "\u2014") + "</td><td>" + s.qty + (s.status === "Refunded" ? " (refunded)" : "") + "</td></tr>").join("");
    const res = await Swal.fire({
      width: 720,
      title: "Who bought batch " + d.batch.batch_no,
      confirmButtonText: "Print list",
      showCancelButton: true,
      cancelButtonText: "Close",
      confirmButtonColor: "#1E2761",
      html: "<div style='text-align:left;font-size:13.5px'>" + E(d.batch.medicine) + " \xB7 expiry " + fmtDate(d.batch.expiry_date) + " \xB7 " + d.units + " unit(s) sold \xB7 " + d.customers + " customer(s) with a phone number. " + d.batch.qty_available + " still in " + E(d.batch.store) + "." + (d.note ? "<br><span style='color:#6a7690'>" + E(d.note) + "</span>" : "") + '</div><table style="width:100%;margin-top:8px"><thead><tr><th>Date</th><th>Receipt</th><th>Customer</th><th>Phone</th><th>Qty</th></tr></thead><tbody>' + (rows || '<tr><td colspan="5">No sales from this batch</td></tr>') + "</tbody></table>"
    });
    if (res.isConfirmed) printDoc("Recall: who bought batch " + d.batch.batch_no, "<p>" + E(d.batch.medicine) + " \xB7 expiry " + fmtDate(d.batch.expiry_date) + "</p><table class='doc-t'><tr><th>Date</th><th>Receipt</th><th>Customer</th><th>Phone</th><th>Qty</th><th>Contacted (tick)</th></tr>" + d.sales.map((s) => "<tr><td>" + fmtDate(s.date) + "</td><td>" + E(s.receipt_no) + "</td><td>" + E(s.customer_name || "Walk-in") + "</td><td>" + E(s.customer_phone || "") + "</td><td>" + s.qty + "</td><td class='blank'></td></tr>").join("") + "</table>");
  };
  function CustomerPoints({ me, customer }) {
    const [d, setD] = useState(null);
    const load = () => call(me, "getPointsHistory", customer.id).then((r) => r.success && setD(r.data));
    useEffect(() => {
      load();
    }, [customer.id]);
    if (!d || !d.cfg || !d.cfg.on && !d.points) return null;
    const adjust = async () => {
      const r0 = await Swal.fire({
        title: "Change points",
        html: '<input id="ap-c" class="swal2-input" type="number" placeholder="e.g. 50 or -20" style="width:85%"><input id="ap-r" class="swal2-input" placeholder="Reason" style="width:85%">',
        showCancelButton: true,
        confirmButtonColor: "#1E2761",
        focusConfirm: false,
        preConfirm: () => ({ change: num(document.getElementById("ap-c").value), reason: document.getElementById("ap-r").value })
      });
      if (!r0.isConfirmed) return;
      const r = await call(me, "adjustPoints", Object.assign({ customer_id: customer.id }, r0.value));
      r.success ? (ok(r.message), load()) : err(r.message);
    };
    return /* @__PURE__ */ React.createElement("div", { className: "hmx-points" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("i", { className: "fas fa-star" }), " ", /* @__PURE__ */ React.createElement("b", null, d.points), " loyalty points", d.cfg.on ? " \xB7 worth " + money(d.points * d.cfg.pointValue) : " (loyalty is switched off)", isAdm(me) && !RO() && /* @__PURE__ */ React.createElement("button", { className: "link", style: { marginLeft: 10 }, onClick: adjust }, "Change")), d.history.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "hmx-sub" }, d.history.slice(0, 6).map((h) => fmtDate(h.date) + ": " + (h.change > 0 ? "+" : "") + h.change + " (" + h.reason + ")").join(" \xB7 ")));
  }
  HMX.CustomerPoints = CustomerPoints;
  HMX.patientLine = (c) => [c.sex, c.dob ? "born " + fmtDate(c.dob) : "", c.price_level === "Wholesale" ? "wholesale customer" : ""].filter(Boolean).join(" \xB7 ");
  HMX.sendDailySummary = async function(me, date, store) {
    const r = await call(me, "getDailySummary", date, store);
    if (!r.success) {
      err(r.message);
      return;
    }
    const d = r.data;
    const res = await Swal.fire({
      width: 520,
      title: "Daily summary",
      html: '<pre style="text-align:left;white-space:pre-wrap;font-family:inherit;font-size:13.5px;background:#f7f8fc;padding:12px;border-radius:8px">' + E(d.text) + "</pre>" + (d.phone ? "" : "<div style='font-size:12.5px;color:#b45309'>Tip: add the owner's WhatsApp number in Settings so this opens their chat directly.</div>"),
      confirmButtonText: '<i class="fab fa-whatsapp"></i> Send on WhatsApp',
      showDenyButton: true,
      denyButtonText: "Copy",
      denyButtonColor: "#6b7280",
      showCancelButton: true,
      cancelButtonText: "Close",
      confirmButtonColor: "#25D366"
    });
    if (res.isConfirmed) openWa(d.phone, d.text);
    else if (res.isDenied) {
      try {
        await navigator.clipboard.writeText(d.text);
        ok("Copied");
      } catch (e) {
        err("Could not copy");
      }
    }
  };
  HMX.MedExtras = function({ f, set }) {
    if (RO() && !window.FM_MIRROR) return null;
    const ps = Math.max(1, Math.round(num(f.pack_size)) || 1);
    const v = (k) => f[k] === void 0 || f[k] === null || num(f[k]) === 0 ? "" : f[k];
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Barcode (scan the box here; more than one: separate with commas)"), /* @__PURE__ */ React.createElement("input", { value: f.barcode || "", onChange: (e) => set("barcode", e.target.value), onKeyDown: (e) => {
      if (e.key === "Enter") e.preventDefault();
    }, placeholder: "Leave blank if the product has none. You can give it a shop barcode later." })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "NAFDAC reg. no."), /* @__PURE__ */ React.createElement("input", { value: f.nafdac_no || "", onChange: (e) => set("nafdac_no", e.target.value), placeholder: "e.g. A4-1234" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Wholesale price per ", f.unit && String(f.unit).toLowerCase() !== "unit" ? f.unit : "unit"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: v("wholesale_price"), onChange: (e) => set("wholesale_price", e.target.value), placeholder: "blank = normal price" })), ps > 1 && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Price for a full pack of ", ps), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: v("pack_price"), onChange: (e) => set("pack_price", e.target.value), placeholder: "blank = unit price \xD7 " + ps })), ps > 1 && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Wholesale price for a pack"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", value: v("wholesale_pack_price"), onChange: (e) => set("wholesale_pack_price", e.target.value), placeholder: "blank = worked out" })), ps > 1 && /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", { className: "chk" }, /* @__PURE__ */ React.createElement("input", { type: "checkbox", checked: !!f.sell_pack_default, onChange: (e) => set("sell_pack_default", e.target.checked ? 1 : 0) }), " At the till, sell this by the pack unless the cashier changes it")), /* @__PURE__ */ React.createElement("div", { className: "full hmx-sub" }, "Prices for single units come from the batch you receive. Pack and wholesale prices here are optional."));
  };
  HMX.CustomerExtras = function({ me, f, set }) {
    if (RO() && !window.FM_MIRROR) return null;
    const boss = me.role === "Admin" || me.role === "Pharmacist";
    return /* @__PURE__ */ React.createElement(React.Fragment, null, boss && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Price level"), /* @__PURE__ */ React.createElement("select", { value: f.price_level === "Wholesale" ? "Wholesale" : "Retail", onChange: (e) => set("price_level", e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "Retail" }, "Retail (normal prices)"), /* @__PURE__ */ React.createElement("option", { value: "Wholesale" }, "Wholesale prices"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Sex"), /* @__PURE__ */ React.createElement("select", { value: f.sex || "", onChange: (e) => set("sex", e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "\u2014"), /* @__PURE__ */ React.createElement("option", null, "Female"), /* @__PURE__ */ React.createElement("option", null, "Male"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Date of birth"), /* @__PURE__ */ React.createElement("input", { type: "date", value: f.dob || "", max: todayStr(), onChange: (e) => set("dob", e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Allergies (shown at the till)"), /* @__PURE__ */ React.createElement("input", { value: f.allergies || "", onChange: (e) => set("allergies", e.target.value), placeholder: "e.g. penicillin, sulfa drugs" })), /* @__PURE__ */ React.createElement("div", { className: "full" }, /* @__PURE__ */ React.createElement("label", null, "Long-term conditions"), /* @__PURE__ */ React.createElement("input", { value: f.conditions || "", onChange: (e) => set("conditions", e.target.value), placeholder: "e.g. hypertension, diabetes" })));
  };
  HMX.SettingsExtras = function({ f, set }) {
    if (RO()) return null;
    const on = !!f.loyaltyOn;
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "full", style: { marginTop: 6 } }, /* @__PURE__ */ React.createElement("b", { style: { color: "var(--primary-dark)" } }, "Owner updates, labels and loyalty")), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Owner's WhatsApp number (daily summary)"), /* @__PURE__ */ React.createElement("input", { value: f.ownerWhatsApp || "", onChange: (e) => set("ownerWhatsApp", e.target.value), placeholder: "e.g. 0803 000 0000", inputMode: "tel" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Premises licence no. (on the drugs register)"), /* @__PURE__ */ React.createElement("input", { value: f.premisesNo || "", onChange: (e) => set("premisesNo", e.target.value), placeholder: "Leave blank to hide" })), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Barcode label size"), /* @__PURE__ */ React.createElement("select", { value: f.labelWidth || "50x25", onChange: (e) => set("labelWidth", e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "50x25" }, "50 \xD7 25 mm roll"), /* @__PURE__ */ React.createElement("option", { value: "38x25" }, "38 \xD7 25 mm roll"), /* @__PURE__ */ React.createElement("option", { value: "60x40" }, "60 \xD7 40 mm roll"), /* @__PURE__ */ React.createElement("option", { value: "A4" }, "A4 sticker sheet"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Loyalty points"), /* @__PURE__ */ React.createElement("select", { value: on ? "on" : "off", onChange: (e) => set("loyaltyOn", e.target.value === "on") }, /* @__PURE__ */ React.createElement("option", { value: "off" }, "Off"), /* @__PURE__ */ React.createElement("option", { value: "on" }, "On"))), on && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Customer earns 1 point for every"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", value: f.loyaltySpendPerPoint == null ? 100 : f.loyaltySpendPerPoint, onChange: (e) => set("loyaltySpendPerPoint", e.target.value) })), on && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "1 point is worth"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0.01", step: "0.01", value: f.loyaltyPointValue == null ? 1 : f.loyaltyPointValue, onChange: (e) => set("loyaltyPointValue", e.target.value) })), on && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("label", null, "Fewest points used at a time"), /* @__PURE__ */ React.createElement("input", { type: "number", min: "1", value: f.loyaltyMinRedeem == null ? 100 : f.loyaltyMinRedeem, onChange: (e) => set("loyaltyMinRedeem", e.target.value) })), on && /* @__PURE__ */ React.createElement("div", { className: "full hmx-sub" }, "Example: with 1 point per ", money(num(f.loyaltySpendPerPoint) || 100), " and each point worth ", money(num(f.loyaltyPointValue) || 1), ", a customer who spends ", money((num(f.loyaltySpendPerPoint) || 100) * 100), " earns 100 points = ", money(100 * (num(f.loyaltyPointValue) || 1)), " off a later visit. Points are earned only on money paid, not on credit."));
  };
})();
