async function renderReport() {
  const selectedDate = document.getElementById("reportDate").value;
  document.getElementById("pdfDateDisplay").innerText = formatDateIndian(selectedDate);
  document.getElementById("pdfFatRate").innerText = rateSettings.fatRate;
  document.getElementById("pdfBonus").innerText = rateSettings.bonus.toFixed(2);

  const [entriesRes, bmcRes] = await Promise.all([
    fetch(`/api/entries?sheetDate=${selectedDate}`),
    fetch(`/api/bmc-daily/${selectedDate}`)
  ]);

  const clusterList = await entriesRes.json();
  clusterList.sort((a, b) => {
    if (a.samitiCode !== b.samitiCode) {
      return a.samitiCode.localeCompare(b.samitiCode, undefined, { numeric: true });
    }
    return a.shift === "सायंकाल" ? -1 : 1;
  });

  const cBody = document.getElementById("reportClusterBody");
  cBody.innerHTML = "";

  let cTotLtr = 0, cTotKg = 0, cTotKiloFat = 0, cTotKiloSnf = 0, cTotAmt = 0;

  if (clusterList.length === 0) {
    cBody.innerHTML = `<tr><td colspan="14">इस शीट दिनांक के लिए कोई क्लस्टर एंट्री नहीं है।</td></tr>`;
  } else {
    clusterList.forEach((item, i) => {
      cTotLtr += item.ltr;
      cTotKg += item.kg;
      cTotKiloFat += item.kiloFat;
      cTotKiloSnf += item.kiloSnf;
      cTotAmt += item.amount;

      const dateTag = item.actualDate ? formatDateIndian(item.actualDate).slice(0, 5) : "";

      cBody.innerHTML += `
        <tr>
          <td>${i + 1}</td>
          <td style="text-align:left;">${item.samitiName}</td>
          <td>${item.samitiCode}</td>
          <td>${item.shift} (${dateTag})</td>
          <td>${item.ltr.toFixed(2)}</td>
          <td>${item.kg.toFixed(2)}</td>
          <td>${item.fat.toFixed(1)}</td>
          <td>${item.clr}</td>
          <td>${item.snf.toFixed(1)}</td>
          <td>${item.kiloFat.toFixed(2)}</td>
          <td>${item.kiloSnf.toFixed(2)}</td>
          <td>${item.ratePerLtr.toFixed(2)}</td>
          <td>${item.amount.toFixed(2)}</td>
          <td class="no-print"><button class="btn-danger" onclick="deleteClusterEntry('${item._id}')">X</button></td>
        </tr>
      `;
    });
  }

  document.getElementById("cTotLtr").innerText = cTotLtr.toFixed(2);
  document.getElementById("cTotKg").innerText = cTotKg.toFixed(2);
  document.getElementById("cAvgFat").innerText = cTotKg > 0 ? ((cTotKiloFat * 100) / cTotKg).toFixed(2) : "-";
  document.getElementById("cAvgSnf").innerText = cTotKg > 0 ? ((cTotKiloSnf * 100) / cTotKg).toFixed(2) : "-";
  document.getElementById("cTotKiloFat").innerText = cTotKiloFat.toFixed(2);
  document.getElementById("cTotKiloSnf").innerText = cTotKiloSnf.toFixed(2);
  document.getElementById("cTotAmt").innerText = `₹${cTotAmt.toFixed(2)}`;

  const rec = (await bmcRes.json()) || {
    ownEveLtr: 0, ownEveFat: 0, ownEveSnf: 0, ownEveClr: 28.5,
    ownMornLtr: 0, ownMornFat: 0, ownMornSnf: 0, ownMornClr: 28.5,
    tankLtr: 0, tankClr: 28.48, tankFat: 0, tankSnf: 0
  };

  const own = computeBmcOwnTotals(rec);

  const tankKg = rec.tankLtr * getDensityFromClr(rec.tankClr);
  const tankKiloFat = (tankKg * rec.tankFat) / 100;
  const tankKiloSnf = (tankKg * rec.tankSnf) / 100;
  const tankAmt = rec.tankFat > 0 ? rec.tankLtr * calculateRatePerLitre(rec.tankFat) : 0;

  const bmcNetLtr = rec.tankLtr - cTotLtr;
  const bmcNetKg = tankKg - cTotKg;
  const bmcNetKiloFat = tankKiloFat - cTotKiloFat;
  const bmcNetKiloSnf = tankKiloSnf - cTotKiloSnf;
  const bmcNetAmt = tankAmt - cTotAmt;

  const pnlLtr = bmcNetLtr - own.total.ltr;
  const pnlKg = bmcNetKg - own.total.kg;
  const pnlKiloFat = bmcNetKiloFat - own.total.kiloFat;
  const pnlKiloSnf = bmcNetKiloSnf - own.total.kiloSnf;
  const pnlAmt = bmcNetAmt - own.total.amt;

  document.getElementById("pdfSummaryBody").innerHTML = `
    <tr>
      <td style="text-align:left;">BMC स्वयं की खरीद - कल शाम (CLR: ${own.eve.clr})</td>
      <td>${own.eve.ltr.toFixed(2)}</td>
      <td>${own.eve.kg.toFixed(2)}</td>
      <td>${own.eve.fat}%</td>
      <td>${own.eve.snf}%</td>
      <td>${own.eve.kiloFat.toFixed(2)}</td>
      <td>${own.eve.kiloSnf.toFixed(2)}</td>
      <td>₹${own.eve.amt.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;">BMC स्वयं की खरीद - आज सुबह (CLR: ${own.morn.clr})</td>
      <td>${own.morn.ltr.toFixed(2)}</td>
      <td>${own.morn.kg.toFixed(2)}</td>
      <td>${own.morn.fat}%</td>
      <td>${own.morn.snf}%</td>
      <td>${own.morn.kiloFat.toFixed(2)}</td>
      <td>${own.morn.kiloSnf.toFixed(2)}</td>
      <td>₹${own.morn.amt.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;"><strong>कुल BMC स्वयं की खरीद (शाम + सुबह)</strong></td>
      <td><strong>${own.total.ltr.toFixed(2)}</strong></td>
      <td><strong>${own.total.kg.toFixed(2)}</strong></td>
      <td><strong>${own.total.kg > 0 ? ((own.total.kiloFat * 100) / own.total.kg).toFixed(2) + "%" : "-"}</strong></td>
      <td><strong>${own.total.kg > 0 ? ((own.total.kiloSnf * 100) / own.total.kg).toFixed(2) + "%" : "-"}</strong></td>
      <td><strong>${own.total.kiloFat.toFixed(2)}</strong></td>
      <td><strong>${own.total.kiloSnf.toFixed(2)}</strong></td>
      <td><strong>₹${own.total.amt.toFixed(2)}</strong></td>
    </tr>
    <tr class="highlight-row">
      <td style="text-align:left;"><strong>कुल BMC टैंक गेज (CLR: ${rec.tankClr})</strong></td>
      <td>${rec.tankLtr.toFixed(2)}</td>
      <td>${tankKg.toFixed(2)}</td>
      <td>${rec.tankFat}%</td>
      <td>${rec.tankSnf}%</td>
      <td>${tankKiloFat.toFixed(2)}</td>
      <td>${tankKiloSnf.toFixed(2)}</td>
      <td>₹${tankAmt.toFixed(2)}</td>
    </tr>
    <tr>
      <td style="text-align:left;"><strong>शुद्ध BMC समिति दूध (कुल टैंक - क्लस्टर)</strong></td>
      <td>${bmcNetLtr.toFixed(2)}</td>
      <td>${bmcNetKg.toFixed(2)}</td>
      <td>${bmcNetKg > 0 ? ((bmcNetKiloFat * 100) / bmcNetKg).toFixed(2) + "%" : "-"}</td>
      <td>${bmcNetKg > 0 ? ((bmcNetKiloSnf * 100) / bmcNetKg).toFixed(2) + "%" : "-"}</td>
      <td>${bmcNetKiloFat.toFixed(2)}</td>
      <td>${bmcNetKiloSnf.toFixed(2)}</td>
      <td>₹${bmcNetAmt.toFixed(2)}</td>
    </tr>
    <tr class="total-row">
      <td style="text-align:left;"><strong>BMC समिति लाभ / हानि (किलो आधारित Profit/Loss)</strong></td>
      <td>${pnlLtr >= 0 ? "+" : ""}${pnlLtr.toFixed(2)}</td>
      <td><strong>${pnlKg >= 0 ? "+" : ""}${pnlKg.toFixed(2)} Kg</strong></td>
      <td>-</td>
      <td>-</td>
      <td>${pnlKiloFat >= 0 ? "+" : ""}${pnlKiloFat.toFixed(2)}</td>
      <td>${pnlKiloSnf >= 0 ? "+" : ""}${pnlKiloSnf.toFixed(2)}</td>
      <td><strong>${pnlAmt >= 0 ? "+" : ""}₹${pnlAmt.toFixed(2)}</strong></td>
    </tr>
  `;
}

async function deleteClusterEntry(id) {
  if (confirm("क्या आप इस क्लस्टर एंट्री को MongoDB से डिलीट करना चाहते हैं?")) {
    await fetch(`/api/entries/${id}`, { method: "DELETE" });
    await renderReport();
  }
}

function downloadPDF() {
  const selectedDate = document.getElementById("reportDate").value;
  const element = document.getElementById("pdf-report-area");

  document.querySelectorAll(".no-print").forEach(el => (el.style.display = "none"));

  const opt = {
    margin: 6,
    filename: `BMC_Report_${formatDateIndian(selectedDate)}.pdf`,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: "mm", format: "a4", orientation: "landscape" }
  };

  html2pdf()
    .set(opt)
    .from(element)
    .save()
    .then(() => {
      document.querySelectorAll(".no-print").forEach(el => (el.style.display = ""));
    });
}
