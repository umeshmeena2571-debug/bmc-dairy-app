// ==========================================
// INITIALIZATION & STORAGE
// ==========================================
const defaultSamitis = [
  { code: "289", name: "श्यामपुरा राहूवास", phone: "9876543210" }
];

let samitis = JSON.parse(localStorage.getItem("bmc_samitis")) || defaultSamitis;
let milkEntries = JSON.parse(localStorage.getItem("bmc_entries")) || [];
let bmcTankRecords = JSON.parse(localStorage.getItem("bmc_tank_records")) || {};
let rateSettings = JSON.parse(localStorage.getItem("bmc_rate_settings")) || {
  fatRate: 925,
  bonus: 2.00
};

window.onload = function () {
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("sheetDate").value = today;
  document.getElementById("bmcCalcDate").value = today;
  document.getElementById("reportDate").value = today;

  document.getElementById("settingFatRate").value = rateSettings.fatRate;
  document.getElementById("settingBonus").value = rateSettings.bonus;

  renderSamitiMaster();
  loadBmcTankData();
  renderReport();
};

function openTab(tabId, btnElement) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.remove("active"));

  document.getElementById(tabId).classList.add("active");
  btnElement.classList.add("active");

  if (tabId === "bmc-tab") loadBmcTankData();
  if (tabId === "report-tab") renderReport();
}

function formatDateIndian(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
}

// ==========================================
// DAIRY CONVERSION & RATE FORMULAS
// ==========================================
// Density = 1 + (CLR / 1000) -> e.g. CLR 28.48 => 1.02848
function getDensityFromClr(clr) {
  const validClr = parseFloat(clr);
  if (isNaN(validClr) || validClr <= 0) return 1.03; // Default dairy density
  return 1 + validClr / 1000;
}

// Rate per Litre = ((Fat% * FatRate) / 100) + Bonus
function calculateRatePerLitre(fatPercent) {
  const fatVal = parseFloat(fatPercent) || 0;
  const baseRate = (fatVal * rateSettings.fatRate) / 100;
  return baseRate + rateSettings.bonus;
}

// ==========================================
// 1. RATE SETTINGS & SAMITI MASTER
// ==========================================
function saveRateSettings() {
  const fatRate = parseFloat(document.getElementById("settingFatRate").value);
  const bonus = parseFloat(document.getElementById("settingBonus").value);

  if (isNaN(fatRate) || isNaN(bonus)) {
    alert("कृपया सही फैट रेट और बोनस भरें।");
    return;
  }

  rateSettings = { fatRate, bonus };
  localStorage.setItem("bmc_rate_settings", JSON.stringify(rateSettings));
  calculateEntryPreview();
  alert("फैट रेट और बोनस सेटिंग सेव हो गई!");
}

function renderSamitiMaster() {
  const tbody = document.getElementById("samitiListBody");
  const datalist = document.getElementById("samitiCodeList");
  tbody.innerHTML = "";
  datalist.innerHTML = "";

  samitis.forEach((s, index) => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${s.code}</strong></td>
        <td>${s.name}</td>
        <td>${s.phone}</td>
        <td><button class="btn-danger" onclick="deleteSamiti(${index})">हटाएं</button></td>
      </tr>
    `;
    datalist.innerHTML += `<option value="${s.code}">${s.name}</option>`;
  });

  localStorage.setItem("bmc_samitis", JSON.stringify(samitis));
}

function addSamiti() {
  const code = document.getElementById("newSamitiCode").value.trim();
  const name = document.getElementById("newSamitiName").value.trim();
  const phone = document.getElementById("newSamitiPhone").value.trim();

  if (!code || !name || phone.length < 10) {
    alert("कृपया समिति कोड, नाम और 10 अंकों का सही WhatsApp नंबर भरें।");
    return;
  }

  const existingIndex = samitis.findIndex(s => s.code === code);
  if (existingIndex > -1) {
    samitis[existingIndex] = { code, name, phone };
  } else {
    samitis.push({ code, name, phone });
  }

  document.getElementById("newSamitiCode").value = "";
  document.getElementById("newSamitiName").value = "";
  document.getElementById("newSamitiPhone").value = "";

  renderSamitiMaster();
  alert("समिति सफलतापूर्वक सेव हो गई!");
}

function deleteSamiti(index) {
  if (confirm("क्या आप वाकई इस समिति को हटाना चाहते हैं?")) {
    samitis.splice(index, 1);
    renderSamitiMaster();
  }
}

// ==========================================
// 2. MILK ENTRY (CLUSTER & BMC SWAYAM KHARID)
// ==========================================
function toggleEntrySource() {
  const entryType = document.querySelector('input[name="entryType"]:checked').value;
  const codeGroup = document.getElementById("clusterCodeGroup");
  const infoBox = document.getElementById("samitiInfoBox");
  const waBtn = document.getElementById("btnSaveWhatsapp");

  if (entryType === "bmc_own") {
    codeGroup.classList.add("hidden");
    infoBox.classList.add("hidden");
    waBtn.classList.add("hidden");
  } else {
    codeGroup.classList.remove("hidden");
    waBtn.classList.remove("hidden");
    autoFillSamiti();
  }
}

function autoFillSamiti() {
  const code = document.getElementById("entrySamitiCode").value.trim();
  const infoBox = document.getElementById("samitiInfoBox");
  const found = samitis.find(s => s.code === code);

  if (found) {
    document.getElementById("displaySamitiName").innerText = found.name;
    document.getElementById("displaySamitiPhone").innerText = found.phone;
    infoBox.classList.remove("hidden");
  } else {
    infoBox.classList.add("hidden");
  }
}

function calculateEntryPreview() {
  const unit = document.getElementById("milkUnit").value;
  const rawQty = parseFloat(document.getElementById("milkQtyInput").value) || 0;
  const clr = parseFloat(document.getElementById("milkClr").value) || 28.5;
  const fat = parseFloat(document.getElementById("milkFat").value) || 0;
  const snf = parseFloat(document.getElementById("milkSnf").value) || 0;

  const density = getDensityFromClr(clr);
  let ltr = 0;
  let kg = 0;

  if (unit === "ltr") {
    ltr = rawQty;
    kg = rawQty * density;
  } else {
    kg = rawQty;
    ltr = rawQty / density;
  }

  const kiloFat = (kg * fat) / 100;
  const kiloSnf = (kg * snf) / 100;
  const ratePerLtr = fat > 0 ? calculateRatePerLitre(fat) : 0;
  const amount = ltr * ratePerLtr;

  document.getElementById("prevLtrKg").innerText = `${ltr.toFixed(2)} L / ${kg.toFixed(2)} Kg`;
  document.getElementById("prevRate").innerText = `₹${ratePerLtr.toFixed(2)}`;
  document.getElementById("prevKiloFatSnf").innerText = `${kiloFat.toFixed(2)} / ${kiloSnf.toFixed(2)}`;
  document.getElementById("prevAmount").innerText = `₹${amount.toFixed(2)}`;
}

function saveEntry(sendWhatsApp) {
  const sheetDate = document.getElementById("sheetDate").value;
  const shift = document.querySelector('input[name="shift"]:checked').value;
  const entryType = document.querySelector('input[name="entryType"]:checked').value;
  const unit = document.getElementById("milkUnit").value;
  const rawQty = parseFloat(document.getElementById("milkQtyInput").value);
  const clr = parseFloat(document.getElementById("milkClr").value) || 28.5;
  const fat = parseFloat(document.getElementById("milkFat").value);
  const snf = parseFloat(document.getElementById("milkSnf").value);

  let samiti = { code: "BMC", name: "BMC स्वयं खरीद", phone: "" };

  if (entryType === "cluster") {
    const code = document.getElementById("entrySamitiCode").value.trim();
    const found = samitis.find(s => s.code === code);
    if (!found) {
      alert("कृपया सही क्लस्टर समिति कोड डालें!");
      return;
    }
    samiti = found;
  }

  if (!sheetDate || isNaN(rawQty) || isNaN(fat) || isNaN(snf)) {
    alert("कृपया मात्रा, फैट और SNF सही से भरें!");
    return;
  }

  const density = getDensityFromClr(clr);
  const ltr = unit === "ltr" ? rawQty : rawQty / density;
  const kg = unit === "kg" ? rawQty : rawQty * density;

  const kiloFat = (kg * fat) / 100;
  const kiloSnf = (kg * snf) / 100;
  const ratePerLtr = calculateRatePerLitre(fat);
  const amount = ltr * ratePerLtr;

  const newRecord = {
    id: Date.now(),
    sheetDate,
    shift,
    entryType, // 'cluster' or 'bmc_own'
    samitiCode: samiti.code,
    samitiName: samiti.name,
    phone: samiti.phone,
    ltr: parseFloat(ltr.toFixed(2)),
    kg: parseFloat(kg.toFixed(2)),
    clr,
    fat,
    snf,
    kiloFat: parseFloat(kiloFat.toFixed(2)),
    kiloSnf: parseFloat(kiloSnf.toFixed(2)),
    ratePerLtr: parseFloat(ratePerLtr.toFixed(2)),
    amount: parseFloat(amount.toFixed(2))
  };

  milkEntries.push(newRecord);
  localStorage.setItem("bmc_entries", JSON.stringify(milkEntries));

  // Reset fields
  document.getElementById("entrySamitiCode").value = "";
  document.getElementById("milkQtyInput").value = "";
  document.getElementById("milkFat").value = "";
  document.getElementById("milkSnf").value = "";
  document.getElementById("samitiInfoBox").classList.add("hidden");
  calculateEntryPreview();

  if (sendWhatsApp && entryType === "cluster") {
    const indianDate = formatDateIndian(sheetDate);
    const msg = `*🥛 BMC दुग्ध प्राप्ति पर्ची*\n` +
                `📅 *दिनांक:* ${indianDate} (${shift})\n` +
                `🏢 *समिति:* ${samiti.name} (कोड: ${samiti.code})\n` +
                `------------------------\n` +
                `⚖️ *मात्रा:* ${newRecord.ltr.toFixed(2)} Ltr (${newRecord.kg.toFixed(2)} Kg)\n` +
                `🧈 *फैट:* ${fat.toFixed(1)}% | *SNF:* ${snf.toFixed(1)}% (CLR: ${clr})\n` +
                `📊 *किलो फैट:* ${newRecord.kiloFat.toFixed(2)} | *किलो SNF:* ${newRecord.kiloSnf.toFixed(2)}\n` +
                `💰 *रेट:* ₹${newRecord.ratePerLtr.toFixed(2)}/Ltr\n` +
                `💵 *कुल राशि:* ₹${newRecord.amount.toFixed(2)}\n` +
                `------------------------\n` +
                `धन्यवाद!`;

    window.open(`https://wa.me/91${samiti.phone}?text=${encodeURIComponent(msg)}`, "_blank");
  } else {
    alert("एंट्री सफलतापूर्वक सेव हो गई!");
  }
}

// ==========================================
// 3. BMC TANK & PROFIT/LOSS CALCULATION
// ==========================================
function getAggregatedTotals(dateStr) {
  const dayEntries = milkEntries.filter(e => e.sheetDate === dateStr);
  const clusterList = dayEntries.filter(e => e.entryType === "cluster");
  const bmcOwnList = dayEntries.filter(e => e.entryType === "bmc_own");

  const sumFn = (arr) => arr.reduce((acc, item) => {
    acc.ltr += item.ltr;
    acc.kg += item.kg;
    acc.kiloFat += item.kiloFat;
    acc.kiloSnf += item.kiloSnf;
    acc.amount += item.amount;
    return acc;
  }, { ltr: 0, kg: 0, kiloFat: 0, kiloSnf: 0, amount: 0 });

  return {
    clusterList,
    bmcOwnList,
    clusterSum: sumFn(clusterList),
    bmcOwnSum: sumFn(bmcOwnList)
  };
}

function loadBmcTankData() {
  const dateStr = document.getElementById("bmcCalcDate").value;
  const saved = bmcTankRecords[dateStr] || { ltr: "", clr: "28.48", fat: "", snf: "" };

  document.getElementById("bmcTankLtr").value = saved.ltr;
  document.getElementById("bmcTankClr").value = saved.clr;
  document.getElementById("bmcTankFat").value = saved.fat;
  document.getElementById("bmcTankSnf").value = saved.snf;

  calculateBmcProfitLoss();
}

function saveBmcTankData() {
  const dateStr = document.getElementById("bmcCalcDate").value;
  const ltr = parseFloat(document.getElementById("bmcTankLtr").value) || 0;
  const clr = parseFloat(document.getElementById("bmcTankClr").value) || 28.48;
  const fat = parseFloat(document.getElementById("bmcTankFat").value) || 0;
  const snf = parseFloat(document.getElementById("bmcTankSnf").value) || 0;

  bmcTankRecords[dateStr] = { ltr, clr, fat, snf };
  localStorage.setItem("bmc_tank_records", JSON.stringify(bmcTankRecords));

  calculateBmcProfitLoss();
  alert("BMC टैंक डेटा और लाभ-हानि सेव हो गया!");
}

function calculateBmcProfitLoss() {
  const dateStr = document.getElementById("bmcCalcDate").value;
  const { clusterSum, bmcOwnSum } = getAggregatedTotals(dateStr);

  const tankLtr = parseFloat(document.getElementById("bmcTankLtr").value) || 0;
  const tankClr = parseFloat(document.getElementById("bmcTankClr").value) || 28.48;
  const tankFat = parseFloat(document.getElementById("bmcTankFat").value) || 0;
  const tankSnf = parseFloat(document.getElementById("bmcTankSnf").value) || 0;

  // CLR Conversion: e.g. 2000 Ltr * (1 + 28.48/1000) = 2000 * 1.02848 = 2056.96 Kg
  const tankDensity = getDensityFromClr(tankClr);
  const tankKg = tankLtr * tankDensity;
  const tankKiloFat = (tankKg * tankFat) / 100;
  const tankKiloSnf = (tankKg * tankSnf) / 100;
  const tankRate = tankFat > 0 ? calculateRatePerLitre(tankFat) : 0;
  const tankAmount = tankLtr * tankRate;

  // BMC Samiti Net Share = Kul Tank - Cluster Samitiyan
  const bmcNetLtr = tankLtr - clusterSum.ltr;
  const bmcNetKg = tankKg - clusterSum.kg;
  const bmcNetKiloFat = tankKiloFat - clusterSum.kiloFat;
  const bmcNetKiloSnf = tankKiloSnf - clusterSum.kiloSnf;
  const bmcNetAmount = tankAmount - clusterSum.amount;

  // Profit / Loss on BMC Samiti = (Kul Tank - Cluster) - BMC Swayam Kharid
  const pnlLtr = bmcNetLtr - bmcOwnSum.ltr;
  const pnlKg = bmcNetKg - bmcOwnSum.kg;
  const pnlKiloFat = bmcNetKiloFat - bmcOwnSum.kiloFat;
  const pnlKiloSnf = bmcNetKiloSnf - bmcOwnSum.kiloSnf;
  const pnlAmount = bmcNetAmount - bmcOwnSum.amount;

  const tbody = document.getElementById("pnlTableBody");
  tbody.innerHTML = `
    <tr>
      <td style="text-align:left;"><strong>A. कुल क्लस्टर समितियां</strong></td>
      <td>${clusterSum.ltr.toFixed(2)}</td>
      <td>${clusterSum.kg.toFixed(2)}</td>
      <td>${clusterSum.kiloFat.toFixed(2)}</td>
      <td>${clusterSum.kiloSnf.toFixed(2)}</td>
      <td>₹${clusterSum.amount.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;"><strong>B. BMC स्वयं की खरीद</strong></td>
      <td>${bmcOwnSum.ltr.toFixed(2)}</td>
      <td>${bmcOwnSum.kg.toFixed(2)}</td>
      <td>${bmcOwnSum.kiloFat.toFixed(2)}</td>
      <td>${bmcOwnSum.kiloSnf.toFixed(2)}</td>
      <td>₹${bmcOwnSum.amount.toFixed(2)}</td>
    </tr>
    <tr class="highlight-row">
      <td style="text-align:left;"><strong>C. कुल BMC टैंक (CLR ${tankClr})</strong></td>
      <td>${tankLtr.toFixed(2)}</td>
      <td>${tankKg.toFixed(2)}</td>
      <td>${tankKiloFat.toFixed(2)}</td>
      <td>${tankKiloSnf.toFixed(2)}</td>
      <td>₹${tankAmount.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;"><strong>D. शुद्ध BMC समिति दूध (C - A)</strong></td>
      <td>${bmcNetLtr.toFixed(2)}</td>
      <td>${bmcNetKg.toFixed(2)}</td>
      <td>${bmcNetKiloFat.toFixed(2)}</td>
      <td>${bmcNetKiloSnf.toFixed(2)}</td>
      <td>₹${bmcNetAmount.toFixed(2)}</td>
    </tr>
    <tr class="total-row">
      <td style="text-align:left;"><strong>E. BMC समिति लाभ / हानि (D - B)</strong></td>
      <td>${pnlLtr >= 0 ? "+" : ""}${pnlLtr.toFixed(2)}</td>
      <td>${pnlKg >= 0 ? "+" : ""}${pnlKg.toFixed(2)}</td>
      <td>${pnlKiloFat >= 0 ? "+" : ""}${pnlKiloFat.toFixed(2)}</td>
      <td>${pnlKiloSnf >= 0 ? "+" : ""}${pnlKiloSnf.toFixed(2)}</td>
      <td><strong>${pnlAmount >= 0 ? "+" : ""}₹${pnlAmount.toFixed(2)}</strong></td>
    </tr>
  `;

  const banner = document.getElementById("netProfitBanner");
  if (pnlAmount >= 0) {
    banner.classList.remove("loss");
    banner.innerText = `✅ आज BMC समिति को शुद्ध लाभ (Profit): +₹${pnlAmount.toFixed(2)} (${pnlLtr >= 0 ? "+" : ""}${pnlLtr.toFixed(2)} Ltr)`;
  } else {
    banner.classList.add("loss");
    banner.innerText = `⚠️ आज BMC समिति को शुद्ध हानि (Loss): -₹${Math.abs(pnlAmount).toFixed(2)} (${pnlLtr.toFixed(2)} Ltr)`;
  }
}

// ==========================================
// 4. FULL DATE-WISE REPORT & PDF EXPORT
// ==========================================
function renderReport() {
  const selectedDate = document.getElementById("reportDate").value;
  document.getElementById("pdfDateDisplay").innerText = formatDateIndian(selectedDate);
  document.getElementById("pdfFatRate").innerText = rateSettings.fatRate;
  document.getElementById("pdfBonus").innerText = rateSettings.bonus.toFixed(2);

  const { clusterList, bmcOwnList, clusterSum, bmcOwnSum } = getAggregatedTotals(selectedDate);

  // Sort Cluster entries by Code then Shift
  clusterList.sort((a, b) => {
    if (a.samitiCode !== b.samitiCode) {
      return a.samitiCode.localeCompare(b.samitiCode, undefined, { numeric: true });
    }
    return a.shift === "सायंकाल" ? -1 : 1;
  });

  // Render Cluster Table
  const cBody = document.getElementById("reportClusterBody");
  cBody.innerHTML = "";
  if (clusterList.length === 0) {
    cBody.innerHTML = `<tr><td colspan="14">कोई क्लस्टर एंट्री नहीं है।</td></tr>`;
  } else {
    clusterList.forEach((item, i) => {
      cBody.innerHTML += `
        <tr>
          <td>${i + 1}</td>
          <td style="text-align:left;">${item.samitiName}</td>
          <td>${item.samitiCode}</td>
          <td>${item.shift}</td>
          <td>${item.ltr.toFixed(2)}</td>
          <td>${item.kg.toFixed(2)}</td>
          <td>${item.fat.toFixed(1)}</td>
          <td>${item.clr}</td>
          <td>${item.snf.toFixed(1)}</td>
          <td>${item.kiloFat.toFixed(2)}</td>
          <td>${item.kiloSnf.toFixed(2)}</td>
          <td>${item.ratePerLtr.toFixed(2)}</td>
          <td>${item.amount.toFixed(2)}</td>
          <td class="no-print"><button class="btn-danger" onclick="deleteEntry(${item.id})">X</button></td>
        </tr>
      `;
    });
  }

  document.getElementById("cTotLtr").innerText = clusterSum.ltr.toFixed(2);
  document.getElementById("cTotKg").innerText = clusterSum.kg.toFixed(2);
  document.getElementById("cAvgFat").innerText = clusterSum.kg > 0 ? ((clusterSum.kiloFat * 100) / clusterSum.kg).toFixed(2) : "-";
  document.getElementById("cAvgSnf").innerText = clusterSum.kg > 0 ? ((clusterSum.kiloSnf * 100) / clusterSum.kg).toFixed(2) : "-";
  document.getElementById("cTotKiloFat").innerText = clusterSum.kiloFat.toFixed(2);
  document.getElementById("cTotKiloSnf").innerText = clusterSum.kiloSnf.toFixed(2);
  document.getElementById("cTotAmt").innerText = `₹${clusterSum.amount.toFixed(2)}`;

  // Render BMC Swayam Kharid Table
  const oBody = document.getElementById("reportBmcOwnBody");
  oBody.innerHTML = "";
  if (bmcOwnList.length === 0) {
    oBody.innerHTML = `<tr><td colspan="11">BMC स्वयं खरीद की कोई एंट्री नहीं है।</td></tr>`;
  } else {
    bmcOwnList.forEach(item => {
      oBody.innerHTML += `
        <tr>
          <td>${item.shift}</td>
          <td>${item.ltr.toFixed(2)}</td>
          <td>${item.kg.toFixed(2)}</td>
          <td>${item.fat.toFixed(1)}</td>
          <td>${item.clr}</td>
          <td>${item.snf.toFixed(1)}</td>
          <td>${item.kiloFat.toFixed(2)}</td>
          <td>${item.kiloSnf.toFixed(2)}</td>
          <td>${item.ratePerLtr.toFixed(2)}</td>
          <td>${item.amount.toFixed(2)}</td>
          <td class="no-print"><button class="btn-danger" onclick="deleteEntry(${item.id})">X</button></td>
        </tr>
      `;
    });
  }

  document.getElementById("oTotLtr").innerText = bmcOwnSum.ltr.toFixed(2);
  document.getElementById("oTotKg").innerText = bmcOwnSum.kg.toFixed(2);
  document.getElementById("oAvgFat").innerText = bmcOwnSum.kg > 0 ? ((bmcOwnSum.kiloFat * 100) / bmcOwnSum.kg).toFixed(2) : "-";
  document.getElementById("oAvgSnf").innerText = bmcOwnSum.kg > 0 ? ((bmcOwnSum.kiloSnf * 100) / bmcOwnSum.kg).toFixed(2) : "-";
  document.getElementById("oTotKiloFat").innerText = bmcOwnSum.kiloFat.toFixed(2);
  document.getElementById("oTotKiloSnf").innerText = bmcOwnSum.kiloSnf.toFixed(2);
  document.getElementById("oTotAmt").innerText = `₹${bmcOwnSum.amount.toFixed(2)}`;

  // Render Final BMC Tank & Profit/Loss Summary in PDF
  const tankRec = bmcTankRecords[selectedDate] || { ltr: 0, clr: 28.48, fat: 0, snf: 0 };
  const tankKg = tankRec.ltr * getDensityFromClr(tankRec.clr);
  const tankKiloFat = (tankKg * tankRec.fat) / 100;
  const tankKiloSnf = (tankKg * tankRec.snf) / 100;
  const tankAmt = tankRec.fat > 0 ? tankRec.ltr * calculateRatePerLitre(tankRec.fat) : 0;

  const bmcNetLtr = tankRec.ltr - clusterSum.ltr;
  const bmcNetKg = tankKg - clusterSum.kg;
  const bmcNetKiloFat = tankKiloFat - clusterSum.kiloFat;
  const bmcNetKiloSnf = tankKiloSnf - clusterSum.kiloSnf;
  const bmcNetAmt = tankAmt - clusterSum.amount;

  const pnlLtr = bmcNetLtr - bmcOwnSum.ltr;
  const pnlKg = bmcNetKg - bmcOwnSum.kg;
  const pnlKiloFat = bmcNetKiloFat - bmcOwnSum.kiloFat;
  const pnlKiloSnf = bmcNetKiloSnf - bmcOwnSum.kiloSnf;
  const pnlAmt = bmcNetAmt - bmcOwnSum.amount;

  document.getElementById("pdfSummaryBody").innerHTML = `
    <tr class="highlight-row">
      <td style="text-align:left;"><strong>कुल BMC टैंक (CLR: ${tankRec.clr})</strong></td>
      <td>${tankRec.ltr.toFixed(2)}</td>
      <td>${tankKg.toFixed(2)}</td>
      <td>${tankRec.fat}%</td>
      <td>${tankRec.snf}%</td>
      <td>${tankKiloFat.toFixed(2)}</td>
      <td>${tankKiloSnf.toFixed(2)}</td>
      <td>₹${tankAmt.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;"><strong>BMC समिति दूध (टैंक - क्लस्टर)</strong></td>
      <td>${bmcNetLtr.toFixed(2)}</td>
      <td>${bmcNetKg.toFixed(2)}</td>
      <td>${bmcNetKg > 0 ? ((bmcNetKiloFat * 100) / bmcNetKg).toFixed(2) + "%" : "-"}</td>
      <td>${bmcNetKg > 0 ? ((bmcNetKiloSnf * 100) / bmcNetKg).toFixed(2) + "%" : "-"}</td>
      <td>${bmcNetKiloFat.toFixed(2)}</td>
      <td>${bmcNetKiloSnf.toFixed(2)}</td>
      <td>₹${bmcNetAmt.toFixed(2)}</td>
    </tr>
    <tr class="total-row">
      <td style="text-align:left;"><strong>BMC समिति लाभ / हानि (Profit/Loss)</strong></td>
      <td>${pnlLtr >= 0 ? "+" : ""}${pnlLtr.toFixed(2)}</td>
      <td>${pnlKg >= 0 ? "+" : ""}${pnlKg.toFixed(2)}</td>
      <td>-</td>
      <td>-</td>
      <td>${pnlKiloFat >= 0 ? "+" : ""}${pnlKiloFat.toFixed(2)}</td>
      <td>${pnlKiloSnf >= 0 ? "+" : ""}${pnlKiloSnf.toFixed(2)}</td>
      <td><strong>${pnlAmt >= 0 ? "+" : ""}₹${pnlAmt.toFixed(2)}</strong></td>
    </tr>
  `;
}

function deleteEntry(id) {
  if (confirm("क्या आप इस एंट्री को डिलीट करना चाहते हैं?")) {
    milkEntries = milkEntries.filter(e => e.id !== id);
    localStorage.setItem("bmc_entries", JSON.stringify(milkEntries));
    renderReport();
  }
}

function downloadPDF() {
  const selectedDate = document.getElementById("reportDate").value;
  const element = document.getElementById("pdf-report-area");

  document.querySelectorAll(".no-print").forEach(el => (el.style.display = "none"));

  const opt = {
    margin: 6,
    filename: `BMC_Full_Report_${formatDateIndian(selectedDate)}.pdf`,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: "mm", format: "a4", orientation: "landscape" } // Landscape taaki sabhi columns saaf aayein
  };

  html2pdf()
    .set(opt)
    .from(element)
    .save()
    .then(() => {
      document.querySelectorAll(".no-print").forEach(el => (el.style.display = ""));
    });
}