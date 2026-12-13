let samitis = [];
let milkEntries = [];
let bmcDailyRecords = {};
let rateSettings = { fatRate: 925, bonus: 2.00 };

function getTodayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().split("T")[0];
}

function getYesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().split("T")[0];
}

function formatDateIndian(dateStr) {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
}

function getDensityFromClr(clr) {
  const val = parseFloat(clr);
  if (isNaN(val) || val <= 0) return 1.03;
  return 1 + val / 1000;
}

function calculateRatePerLitre(fatPercent) {
  const f = parseFloat(fatPercent) || 0;
  return ((f * rateSettings.fatRate) / 100) + rateSettings.bonus;
}

async function fetchRatesFromDB() {
  const res = await fetch("/api/rates");
  rateSettings = await res.json();
  document.getElementById("settingFatRate").value = rateSettings.fatRate;
  document.getElementById("settingBonus").value = rateSettings.bonus;
}

async function saveRateSettings() {
  const fatRate = parseFloat(document.getElementById("settingFatRate").value);
  const bonus = parseFloat(document.getElementById("settingBonus").value);

  if (isNaN(fatRate) || isNaN(bonus)) {
    alert("कृपया सही फैट रेट और बोनस भरें।");
    return;
  }

  const res = await fetch("/api/rates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fatRate, bonus })
  });
  rateSettings = await res.json();
  if (typeof calculateClusterPreview === "function") calculateClusterPreview();
  if (typeof calculateBmcTankAndPnL === "function") calculateBmcTankAndPnL();
  alert("✅ रेट और बोनस MongoDB में सेव हो गए!");
}

async function fetchSamitisFromDB() {
  const res = await fetch("/api/samitis");
  samitis = await res.json();
  renderSamitiMaster();
}

function renderSamitiMaster() {
  const tbody = document.getElementById("samitiListBody");
  const datalist = document.getElementById("samitiCodeList");
  if (!tbody || !datalist) return;

  tbody.innerHTML = "";
  datalist.innerHTML = "";

  samitis.forEach((s) => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${s.code}</strong></td>
        <td>${s.name}</td>
        <td>${s.phone}</td>
        <td><button class="btn-danger" onclick="deleteSamiti('${s.code}')">हटाएं</button></td>
      </tr>
    `;
    datalist.innerHTML += `<option value="${s.code}">${s.name}</option>`;
  });
}

async function addSamiti() {
  const code = document.getElementById("newSamitiCode").value.trim();
  const name = document.getElementById("newSamitiName").value.trim();
  const phone = document.getElementById("newSamitiPhone").value.trim();

  if (!code || !name || phone.length < 10) {
    alert("कृपया समिति कोड, नाम और 10 अंकों का सही WhatsApp नंबर भरें।");
    return;
  }

  await fetch("/api/samitis", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, name, phone })
  });

  document.getElementById("newSamitiCode").value = "";
  document.getElementById("newSamitiName").value = "";
  document.getElementById("newSamitiPhone").value = "";

  await fetchSamitisFromDB();
  alert("✅ समिति MongoDB में स्थायी रूप से सेव हो गई!");
}

async function deleteSamiti(code) {
  if (confirm("क्या आप वाकई इस समिति को MongoDB से हटाना चाहते हैं?")) {
    await fetch(`/api/samitis/${encodeURIComponent(code)}`, { method: "DELETE" });
    await fetchSamitisFromDB();
  }
}

function openTab(tabId, btnElement) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.remove("active"));

  document.getElementById(tabId).classList.add("active");
  btnElement.classList.add("active");

  if (tabId === "bmc-tab" && typeof loadBmcFullData === "function") loadBmcFullData();
  if (tabId === "report-tab" && typeof renderReport === "function") renderReport();
  if (tabId === "settings-tab") fetchSamitisFromDB();
}

window.onload = async function () {
  const today = getTodayISO();
  const yesterday = getYesterdayISO();

  document.getElementById("headerTodayDate").innerText = formatDateIndian(today);
  document.getElementById("lblTodayDate").innerText = formatDateIndian(today);
  document.getElementById("lblYesterdayDate").innerText = formatDateIndian(yesterday);
  document.getElementById("bmcSheetDateLabel").innerText = formatDateIndian(today);
  document.getElementById("reportDate").value = today;

  if (typeof updateClusterShiftDate === "function") updateClusterShiftDate();

  await fetchRatesFromDB();
  await fetchSamitisFromDB();
  if (typeof loadBmcFullData === "function") await loadBmcFullData();
  if (typeof renderReport === "function") await renderReport();
};
