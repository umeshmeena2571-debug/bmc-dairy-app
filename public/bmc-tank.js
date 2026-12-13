let todayClusterCache = [];

function computeBmcOwnTotals(rec) {
  const eveLtr = parseFloat(rec.ownEveLtr) || 0;
  const eveFat = parseFloat(rec.ownEveFat) || 0;
  const eveSnf = parseFloat(rec.ownEveSnf) || 0;
  const eveClr = parseFloat(rec.ownEveClr) || 28.5;

  const eveKg = eveLtr * getDensityFromClr(eveClr);
  const eveKiloFat = (eveKg * eveFat) / 100;
  const eveKiloSnf = (eveKg * eveSnf) / 100;
  const eveRate = eveFat > 0 ? calculateRatePerLitre(eveFat) : 0;
  const eveAmt = eveLtr * eveRate;

  const mornLtr = parseFloat(rec.ownMornLtr) || 0;
  const mornFat = parseFloat(rec.ownMornFat) || 0;
  const mornSnf = parseFloat(rec.ownMornSnf) || 0;
  const mornClr = parseFloat(rec.ownMornClr) || 28.5;

  const mornKg = mornLtr * getDensityFromClr(mornClr);
  const mornKiloFat = (mornKg * mornFat) / 100;
  const mornKiloSnf = (mornKg * mornSnf) / 100;
  const mornRate = mornFat > 0 ? calculateRatePerLitre(mornFat) : 0;
  const mornAmt = mornLtr * mornRate;

  return {
    eve: { ltr: eveLtr, kg: eveKg, fat: eveFat, snf: eveSnf, clr: eveClr, kiloFat: eveKiloFat, kiloSnf: eveKiloSnf, rate: eveRate, amt: eveAmt },
    morn: { ltr: mornLtr, kg: mornKg, fat: mornFat, snf: mornSnf, clr: mornClr, kiloFat: mornKiloFat, kiloSnf: mornKiloSnf, rate: mornRate, amt: mornAmt },
    total: {
      ltr: eveLtr + mornLtr,
      kg: eveKg + mornKg,
      kiloFat: eveKiloFat + mornKiloFat,
      kiloSnf: eveKiloSnf + mornKiloSnf,
      amt: eveAmt + mornAmt
    }
  };
}

async function loadBmcFullData() {
  const today = getTodayISO();

  const [entriesRes, bmcRes] = await Promise.all([
    fetch(`/api/entries?sheetDate=${today}`),
    fetch(`/api/bmc-daily/${today}`)
  ]);

  todayClusterCache = await entriesRes.json();
  const saved = (await bmcRes.json()) || {
    ownEveLtr: "", ownEveFat: "", ownEveSnf: "", ownEveClr: "28.5",
    ownMornLtr: "", ownMornFat: "", ownMornSnf: "", ownMornClr: "28.5",
    tankLtr: "", tankClr: "28.48", tankFat: "", tankSnf: ""
  };

  document.getElementById("bmcOwnEveLtr").value = saved.ownEveLtr || "";
  document.getElementById("bmcOwnEveFat").value = saved.ownEveFat || "";
  document.getElementById("bmcOwnEveSnf").value = saved.ownEveSnf || "";
  document.getElementById("bmcOwnEveClr").value = saved.ownEveClr || "28.5";

  document.getElementById("bmcOwnMornLtr").value = saved.ownMornLtr || "";
  document.getElementById("bmcOwnMornFat").value = saved.ownMornFat || "";
  document.getElementById("bmcOwnMornSnf").value = saved.ownMornSnf || "";
  document.getElementById("bmcOwnMornClr").value = saved.ownMornClr || "28.5";

  document.getElementById("bmcTankLtr").value = saved.tankLtr || "";
  document.getElementById("bmcTankClr").value = saved.tankClr || "28.48";
  document.getElementById("bmcTankFat").value = saved.tankFat || "";
  document.getElementById("bmcTankSnf").value = saved.tankSnf || "";

  calculateBmcTankAndPnL();
}

async function saveBmcFullData() {
  const today = getTodayISO();
  const payload = {
    sheetDate: today,
    ownEveLtr: parseFloat(document.getElementById("bmcOwnEveLtr").value) || 0,
    ownEveFat: parseFloat(document.getElementById("bmcOwnEveFat").value) || 0,
    ownEveSnf: parseFloat(document.getElementById("bmcOwnEveSnf").value) || 0,
    ownEveClr: parseFloat(document.getElementById("bmcOwnEveClr").value) || 28.5,

    ownMornLtr: parseFloat(document.getElementById("bmcOwnMornLtr").value) || 0,
    ownMornFat: parseFloat(document.getElementById("bmcOwnMornFat").value) || 0,
    ownMornSnf: parseFloat(document.getElementById("bmcOwnMornSnf").value) || 0,
    ownMornClr: parseFloat(document.getElementById("bmcOwnMornClr").value) || 28.5,

    tankLtr: parseFloat(document.getElementById("bmcTankLtr").value) || 0,
    tankClr: parseFloat(document.getElementById("bmcTankClr").value) || 28.48,
    tankFat: parseFloat(document.getElementById("bmcTankFat").value) || 0,
    tankSnf: parseFloat(document.getElementById("bmcTankSnf").value) || 0
  };

  await fetch("/api/bmc-daily", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  calculateBmcTankAndPnL();
  alert("✅ BMC स्वयं खरीद और टैंक हिसाब MongoDB में सेव हो गया!");
}

function calculateBmcTankAndPnL() {
  const clusterSum = todayClusterCache.reduce((acc, item) => {
    acc.ltr += item.ltr;
    acc.kg += item.kg;
    acc.kiloFat += item.kiloFat;
    acc.kiloSnf += item.kiloSnf;
    acc.amount += item.amount;
    return acc;
  }, { ltr: 0, kg: 0, kiloFat: 0, kiloSnf: 0, amount: 0 });

  const currentFormRec = {
    ownEveLtr: document.getElementById("bmcOwnEveLtr").value,
    ownEveFat: document.getElementById("bmcOwnEveFat").value,
    ownEveSnf: document.getElementById("bmcOwnEveSnf").value,
    ownEveClr: document.getElementById("bmcOwnEveClr").value,
    ownMornLtr: document.getElementById("bmcOwnMornLtr").value,
    ownMornFat: document.getElementById("bmcOwnMornFat").value,
    ownMornSnf: document.getElementById("bmcOwnMornSnf").value,
    ownMornClr: document.getElementById("bmcOwnMornClr").value
  };

  const own = computeBmcOwnTotals(currentFormRec);

  document.getElementById("bmcOwnSummaryText").innerText = `${own.total.ltr.toFixed(2)} Ltr = ${own.total.kg.toFixed(2)} Kg`;
  document.getElementById("bmcOwnAmtText").innerText = `₹${own.total.amt.toFixed(2)}`;

  const tankLtr = parseFloat(document.getElementById("bmcTankLtr").value) || 0;
  const tankClr = parseFloat(document.getElementById("bmcTankClr").value) || 28.48;
  const tankFat = parseFloat(document.getElementById("bmcTankFat").value) || 0;
  const tankSnf = parseFloat(document.getElementById("bmcTankSnf").value) || 0;

  const tankKg = tankLtr * getDensityFromClr(tankClr);
  const tankKiloFat = (tankKg * tankFat) / 100;
  const tankKiloSnf = (tankKg * tankSnf) / 100;
  const tankRate = tankFat > 0 ? calculateRatePerLitre(tankFat) : 0;
  const tankAmount = tankLtr * tankRate;

  const bmcNetLtr = tankLtr - clusterSum.ltr;
  const bmcNetKg = tankKg - clusterSum.kg;
  const bmcNetKiloFat = tankKiloFat - clusterSum.kiloFat;
  const bmcNetKiloSnf = tankKiloSnf - clusterSum.kiloSnf;
  const bmcNetAmount = tankAmount - clusterSum.amount;

  const pnlLtr = bmcNetLtr - own.total.ltr;
  const pnlKg = bmcNetKg - own.total.kg;
  const pnlKiloFat = bmcNetKiloFat - own.total.kiloFat;
  const pnlKiloSnf = bmcNetKiloSnf - own.total.kiloSnf;
  const pnlAmount = bmcNetAmount - own.total.amt;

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
      <td style="text-align:left;">B1. BMC स्वयं (कल शाम - Fat ${own.eve.fat}%)</td>
      <td>${own.eve.ltr.toFixed(2)}</td>
      <td>${own.eve.kg.toFixed(2)}</td>
      <td>${own.eve.kiloFat.toFixed(2)}</td>
      <td>${own.eve.kiloSnf.toFixed(2)}</td>
      <td>₹${own.eve.amt.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;">B2. BMC स्वयं (आज सुबह - Fat ${own.morn.fat}%)</td>
      <td>${own.morn.ltr.toFixed(2)}</td>
      <td>${own.morn.kg.toFixed(2)}</td>
      <td>${own.morn.kiloFat.toFixed(2)}</td>
      <td>${own.morn.kiloSnf.toFixed(2)}</td>
      <td>₹${own.morn.amt.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;"><strong>B. कुल BMC स्वयं खरीद (B1 + B2)</strong></td>
      <td><strong>${own.total.ltr.toFixed(2)}</strong></td>
      <td><strong>${own.total.kg.toFixed(2)}</strong></td>
      <td><strong>${own.total.kiloFat.toFixed(2)}</strong></td>
      <td><strong>${own.total.kiloSnf.toFixed(2)}</strong></td>
      <td><strong>₹${own.total.amt.toFixed(2)}</strong></td>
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
      <td><strong>${pnlKg >= 0 ? "+" : ""}${pnlKg.toFixed(2)} Kg</strong></td>
      <td>${pnlKiloFat >= 0 ? "+" : ""}${pnlKiloFat.toFixed(2)}</td>
      <td>${pnlKiloSnf >= 0 ? "+" : ""}${pnlKiloSnf.toFixed(2)}</td>
      <td><strong>${pnlAmount >= 0 ? "+" : ""}₹${pnlAmount.toFixed(2)}</strong></td>
    </tr>
  `;

  const banner = document.getElementById("netProfitBanner");
  if (pnlAmount >= 0 && pnlKg >= 0) {
    banner.classList.remove("loss");
    banner.innerText = `✅ आज BMC समिति को शुद्ध लाभ (Profit): +${pnlKg.toFixed(2)} Kg | +₹${pnlAmount.toFixed(2)}`;
  } else {
    banner.classList.add("loss");
    banner.innerText = `⚠️ आज BMC समिति का अंतर (Loss/Gain): ${pnlKg >= 0 ? "+" : ""}${pnlKg.toFixed(2)} Kg | ${pnlAmount >= 0 ? "+" : "-"}₹${Math.abs(pnlAmount).toFixed(2)}`;
  }
}
