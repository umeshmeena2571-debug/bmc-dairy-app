let currentBmcRecord = null;

function computeBmcOwnTotals(rec) {
  const eveLtr = parseFloat(rec.ownEveLtr) || 0;
  const eveFat = parseFloat(rec.ownEveFat) || 0;
  const eveSnf = parseFloat(rec.ownEveSnf) || 0;
  const eveClr = parseFloat(rec.ownEveClr) || 28.5;
  const eveDensity = getDensityFromClr(eveClr);
  const eveKg = eveLtr * eveDensity;
  const eveKiloFat = (eveKg * eveFat) / 100;
  const eveKiloSnf = (eveKg * eveSnf) / 100;
  const eveRate = eveFat > 0 ? calculateRatePerLitre(eveFat) : 0;
  const eveAmt = eveLtr * eveRate;

  const mornLtr = parseFloat(rec.ownMornLtr) || 0;
  const mornFat = parseFloat(rec.ownMornFat) || 0;
  const mornSnf = parseFloat(rec.ownMornSnf) || 0;
  const mornClr = parseFloat(rec.ownMornClr) || 28.5;
  const mornDensity = getDensityFromClr(mornClr);
  const mornKg = mornLtr * mornDensity;
  const mornKiloFat = (mornKg * mornFat) / 100;
  const mornKiloSnf = (mornKg * mornSnf) / 100;
  const mornRate = mornFat > 0 ? calculateRatePerLitre(mornFat) : 0;
  const mornAmt = mornLtr * mornRate;

  const totOwnLtr = eveLtr + mornLtr;
  const totOwnKg = eveKg + mornKg;
  const totOwnKiloFat = eveKiloFat + mornKiloFat;
  const totOwnKiloSnf = eveKiloSnf + mornKiloSnf;
  const totOwnAmt = eveAmt + mornAmt;
  const avgOwnFat = totOwnKg > 0 ? (totOwnKiloFat / totOwnKg) * 100 : 0;
  const avgOwnSnf = totOwnKg > 0 ? (totOwnKiloSnf / totOwnKg) * 100 : 0;

  return {
    eveLtr, eveKg, eveFat, eveSnf, eveClr, eveKiloFat, eveKiloSnf, eveAmt,
    mornLtr, mornKg, mornFat, mornSnf, mornClr, mornKiloFat, mornKiloSnf, mornAmt,
    totOwnLtr, totOwnKg, avgOwnFat, avgOwnSnf, totOwnKiloFat, totOwnKiloSnf, totOwnAmt
  };
}

async function loadBmcFullData() {
  const sheetDate = getTodayISO();
  document.getElementById("bmcSheetDateLabel").innerText = formatDateIndian(sheetDate);

  const [entriesRes, bmcRes] = await Promise.all([
    fetch(`/api/entries?sheetDate=${sheetDate}`),
    fetch(`/api/bmc-daily/${sheetDate}`)
  ]);

  milkEntries = await entriesRes.json();
  currentBmcRecord = await bmcRes.json();

  if (currentBmcRecord) {
    document.getElementById("ownEveLtr").value = currentBmcRecord.ownEveLtr || "";
    document.getElementById("ownEveFat").value = currentBmcRecord.ownEveFat || "";
    document.getElementById("ownEveSnf").value = currentBmcRecord.ownEveSnf || "";
    document.getElementById("ownEveClr").value = currentBmcRecord.ownEveClr || 28.5;

    document.getElementById("ownMornLtr").value = currentBmcRecord.ownMornLtr || "";
    document.getElementById("ownMornFat").value = currentBmcRecord.ownMornFat || "";
    document.getElementById("ownMornSnf").value = currentBmcRecord.ownMornSnf || "";
    document.getElementById("ownMornClr").value = currentBmcRecord.ownMornClr || 28.5;

    document.getElementById("tankLtr").value = currentBmcRecord.tankLtr || "";
    document.getElementById("tankClr").value = currentBmcRecord.tankClr || 28.48;
    document.getElementById("tankFat").value = currentBmcRecord.tankFat || "";
    document.getElementById("tankSnf").value = currentBmcRecord.tankSnf || "";
  }

  calculateBmcTankAndPnL();
}

function calculateBmcTankAndPnL() {
  const tempRec = {
    ownEveLtr: document.getElementById("ownEveLtr").value,
    ownEveFat: document.getElementById("ownEveFat").value,
    ownEveSnf: document.getElementById("ownEveSnf").value,
    ownEveClr: document.getElementById("ownEveClr").value,
    ownMornLtr: document.getElementById("ownMornLtr").value,
    ownMornFat: document.getElementById("ownMornFat").value,
    ownMornSnf: document.getElementById("ownMornSnf").value,
    ownMornClr: document.getElementById("ownMornClr").value
  };

  const own = computeBmcOwnTotals(tempRec);
  document.getElementById("ownTotalPreview").innerHTML =
    `कुल BMC स्वयं खरीद: <strong>${own.totOwnLtr.toFixed(2)} L</strong> | <strong>${own.totOwnKg.toFixed(2)} Kg</strong> | Fat: <strong>${own.avgOwnFat.toFixed(2)}%</strong> | SNF: <strong>${own.avgOwnSnf.toFixed(2)}%</strong> | राशि: <strong>₹${own.totOwnAmt.toFixed(2)}</strong>`;

  let clustKg = 0, clustKiloFat = 0, clustKiloSnf = 0;
  milkEntries.forEach(e => {
    clustKg += e.kg || 0;
    clustKiloFat += e.kiloFat || 0;
    clustKiloSnf += e.kiloSnf || 0;
  });

  const tankLtr = parseFloat(document.getElementById("tankLtr").value) || 0;
  const tankClr = parseFloat(document.getElementById("tankClr").value) || 28.48;
  const tankFat = parseFloat(document.getElementById("tankFat").value) || 0;
  const tankSnf = parseFloat(document.getElementById("tankSnf").value) || 0;

  const tankDensity = getDensityFromClr(tankClr);
  const tankKg = tankLtr * tankDensity;
  const tankKiloFat = (tankKg * tankFat) / 100;
  const tankKiloSnf = (tankKg * tankSnf) / 100;

  // Shuddh BMC Samiti Dudh = Kul Tank - Kul Cluster
  const pureBmcKg = tankKg - clustKg;
  const pureBmcLtr = tankDensity > 0 ? (pureBmcKg / tankDensity) : 0;
  const pureBmcKiloFat = tankKiloFat - clustKiloFat;
  const pureBmcKiloSnf = tankKiloSnf - clustKiloSnf;
  const pureBmcFatPct = pureBmcKg > 0 ? (pureBmcKiloFat / pureBmcKg) * 100 : 0;
  const pureBmcSnfPct = pureBmcKg > 0 ? (pureBmcKiloSnf / pureBmcKg) * 100 : 0;
  const pureBmcRate = pureBmcFatPct > 0 ? calculateRatePerLitre(pureBmcFatPct) : 0;
  const pureBmcAmt = pureBmcLtr * pureBmcRate;

  // Labh / Hani = Shuddh Bacha BMC Dudh - Kul BMC Swayam Kharid
  const diffKg = pureBmcKg - own.totOwnKg;
  const diffKiloFat = pureBmcKiloFat - own.totOwnKiloFat;
  const diffKiloSnf = pureBmcKiloSnf - own.totOwnKiloSnf;
  const diffAmt = pureBmcAmt - own.totOwnAmt;

  document.getElementById("tankCalcKg").innerText = `${tankKg.toFixed(2)} Kg`;
  document.getElementById("pureBmcKgDisplay").innerText = `${pureBmcKg.toFixed(2)} Kg (${pureBmcLtr.toFixed(2)} L)`;
  document.getElementById("pureBmcFatSnfDisplay").innerText = `${pureBmcFatPct.toFixed(2)}% / ${pureBmcSnfPct.toFixed(2)}%`;

  const pnlBox = document.getElementById("bmcPnlResultBox");
  const pnlTextEl = document.getElementById("bmcPnlKgDisplay");
  const pnlAmtEl = document.getElementById("bmcPnlAmtDisplay");

  if (tankKg === 0 && own.totOwnKg === 0) {
    pnlTextEl.innerText = "0.00 Kg";
    pnlAmtEl.innerText = "₹0.00";
    pnlBox.className = "pnl-box";
  } else if (diffKg >= 0) {
    pnlTextEl.innerText = `+${diffKg.toFixed(2)} Kg (लाभ) | Fat: +${diffKiloFat.toFixed(2)} | SNF: +${diffKiloSnf.toFixed(2)}`;
    pnlAmtEl.innerText = `+₹${diffAmt.toFixed(2)}`;
    pnlBox.className = "pnl-box profit";
  } else {
    pnlTextEl.innerText = `${diffKg.toFixed(2)} Kg (हानि) | Fat: ${diffKiloFat.toFixed(2)} | SNF: ${diffKiloSnf.toFixed(2)}`;
    pnlAmtEl.innerText = `-₹${Math.abs(diffAmt).toFixed(2)}`;
    pnlBox.className = "pnl-box loss";
  }
}

async function saveBmcFullData() {
  const sheetDate = getTodayISO();
  const payload = {
    sheetDate,
    ownEveLtr: parseFloat(document.getElementById("ownEveLtr").value) || 0,
    ownEveFat: parseFloat(document.getElementById("ownEveFat").value) || 0,
    ownEveSnf: parseFloat(document.getElementById("ownEveSnf").value) || 0,
    ownEveClr: parseFloat(document.getElementById("ownEveClr").value) || 28.5,
    ownMornLtr: parseFloat(document.getElementById("ownMornLtr").value) || 0,
    ownMornFat: parseFloat(document.getElementById("ownMornFat").value) || 0,
    ownMornSnf: parseFloat(document.getElementById("ownMornSnf").value) || 0,
    ownMornClr: parseFloat(document.getElementById("ownMornClr").value) || 28.5,
    tankLtr: parseFloat(document.getElementById("tankLtr").value) || 0,
    tankClr: parseFloat(document.getElementById("tankClr").value) || 28.48,
    tankFat: parseFloat(document.getElementById("tankFat").value) || 0,
    tankSnf: parseFloat(document.getElementById("tankSnf").value) || 0
  };

  await fetch("/api/bmc-daily", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  currentBmcRecord = payload;
  calculateBmcTankAndPnL();
  alert("✅ BMC टैंक और स्वयं खरीद का डेटा सेव हो गया!");
}