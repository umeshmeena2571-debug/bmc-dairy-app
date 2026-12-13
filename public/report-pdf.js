async function renderReport() {
  try {
    const selectedDate = document.getElementById("reportDate").value || getTodayISO();
    const sheetDateEl = document.getElementById("repSheetDate");
    const fatRateEl = document.getElementById("repFatRate");
    const bonusEl = document.getElementById("repBonus");

    if (sheetDateEl) sheetDateEl.innerText = formatDateIndian(selectedDate);
    if (fatRateEl) fatRateEl.innerText = rateSettings.fatRate;
    if (bonusEl) bonusEl.innerText = Number(rateSettings.bonus || 0).toFixed(2);

    const [entriesRes, bmcRes] = await Promise.all([
      fetch(`/api/entries?sheetDate=${selectedDate}`),
      fetch(`/api/bmc-daily/${selectedDate}`)
    ]);

    const filteredEntries = await entriesRes.json();
    const bmc = await bmcRes.json();

    // --- TABLE 1: Sabhi Cluster Samitiyon ka Dudh ---
    const tbody = document.getElementById("clusterReportBody");
    if (tbody) {
      tbody.innerHTML = "";
      let cKg = 0, cKiloFat = 0, cKiloSnf = 0;

      if (Array.isArray(filteredEntries) && filteredEntries.length > 0) {
        filteredEntries.forEach((e, index) => {
          cKg += Number(e.kg) || 0;
          cKiloFat += Number(e.kiloFat) || 0;
          cKiloSnf += Number(e.kiloSnf) || 0;

          tbody.innerHTML += `
            <tr>
              <td>${index + 1}</td>
              <td><strong>${e.samitiName || "-"}</strong></td>
              <td>${e.samitiCode || "-"}</td>
              <td>${e.shift || ""} (${formatDateIndian(e.actualDate).slice(0, 5)})</td>
              <td>${(Number(e.kg) || 0).toFixed(2)}</td>
              <td>${(Number(e.fat) || 0).toFixed(1)}</td>
              <td></td>
              <td>${(Number(e.snf) || 0).toFixed(1)}</td>
              <td>${(Number(e.kiloFat) || 0).toFixed(2)}</td>
              <td>${(Number(e.kiloSnf) || 0).toFixed(2)}</td>
              <td class="no-print"><button class="btn-danger" onclick="deleteMilkEntry('${e._id}')">X</button></td>
            </tr>
          `;
        });
      } else {
        tbody.innerHTML = `<tr><td colspan="11" style="text-align:center; padding:12px; color:#666;">इस दिनांक (${formatDateIndian(selectedDate)}) की कोई क्लस्टर एंट्री नहीं मिली।</td></tr>`;
      }

      const cAvgFat = cKg > 0 ? (cKiloFat / cKg) * 100 : 0;
      const cAvgSnf = cKg > 0 ? (cKiloSnf / cKg) * 100 : 0;

      document.getElementById("totClustKg").innerText = cKg.toFixed(2);
      document.getElementById("totClustFatPct").innerText = cAvgFat.toFixed(2);
      document.getElementById("totClustSnfPct").innerText = cAvgSnf.toFixed(2);
      document.getElementById("totClustKiloFat").innerText = cKiloFat.toFixed(2);
      document.getElementById("totClustKiloSnf").innerText = cKiloSnf.toFixed(2);

      // --- TABLE 2: Sirf BMC Samiti Ki Swayam Kharid ---
      const ownBody = document.getElementById("bmcOwnReportBody");
      const rec = bmc || {
        ownEveLtr: 0, ownEveFat: 0, ownEveSnf: 0, ownEveClr: 28.5,
        ownMornLtr: 0, ownMornFat: 0, ownMornSnf: 0, ownMornClr: 28.5,
        tankLtr: 0, tankClr: 28.48, tankFat: 0, tankSnf: 0
      };

      const own = computeBmcOwnTotals(rec);

      if (ownBody) {
        ownBody.innerHTML = `
          <tr>
            <td style="text-align:left;">BMC स्वयं की खरीद - कल शाम (CLR: ${rec.ownEveClr})</td>
            <td>${own.eveLtr.toFixed(2)}</td>
            <td>${own.eveKg.toFixed(2)}</td>
            <td>${own.eveFat.toFixed(2)}%</td>
            <td>${own.eveSnf.toFixed(2)}%</td>
            <td>${own.eveKiloFat.toFixed(2)}</td>
            <td>${own.eveKiloSnf.toFixed(2)}</td>
            <td>₹${own.eveAmt.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="text-align:left;">BMC स्वयं की खरीद - आज सुबह (CLR: ${rec.ownMornClr})</td>
            <td>${own.mornLtr.toFixed(2)}</td>
            <td>${own.mornKg.toFixed(2)}</td>
            <td>${own.mornFat.toFixed(2)}%</td>
            <td>${own.mornSnf.toFixed(2)}%</td>
            <td>${own.mornKiloFat.toFixed(2)}</td>
            <td>${own.mornKiloSnf.toFixed(2)}</td>
            <td>₹${own.mornAmt.toFixed(2)}</td>
          </tr>
          <tr class="total-row">
            <td style="text-align:left;">कुल BMC स्वयं की खरीद (शाम + सुबह) [B]</td>
            <td>${own.totOwnLtr.toFixed(2)}</td>
            <td>${own.totOwnKg.toFixed(2)}</td>
            <td>${own.avgOwnFat.toFixed(2)}%</td>
            <td>${own.avgOwnSnf.toFixed(2)}%</td>
            <td>${own.totOwnKiloFat.toFixed(2)}</td>
            <td>${own.totOwnKiloSnf.toFixed(2)}</td>
            <td>₹${own.totOwnAmt.toFixed(2)}</td>
          </tr>
        `;
      }

      // --- TABLE 3: Kul BMC Tank Gauge - Cluster = Shuddh Bacha Dudh vs BMC Kharid ---
      const matchBody = document.getElementById("bmcTankMatchReportBody");
      if (matchBody) {
        const tankLtr = parseFloat(rec.tankLtr) || 0;
        const tankClr = parseFloat(rec.tankClr) || 28.48;
        const tankFat = parseFloat(rec.tankFat) || 0;
        const tankSnf = parseFloat(rec.tankSnf) || 0;
        const tankDensity = getDensityFromClr(tankClr);
        const tankKg = tankLtr * tankDensity;
        const tankKiloFat = (tankKg * tankFat) / 100;
        const tankKiloSnf = (tankKg * tankSnf) / 100;
        const tankRate = tankFat > 0 ? calculateRatePerLitre(tankFat) : 0;
        const tankAmt = tankLtr * tankRate;

        const pureBmcKg = tankKg - cKg;
        const pureBmcLtr = tankDensity > 0 ? (pureBmcKg / tankDensity) : 0;
        const pureBmcKiloFat = tankKiloFat - cKiloFat;
        const pureBmcKiloSnf = tankKiloSnf - cKiloSnf;
        const pureBmcFatPct = pureBmcKg > 0 ? (pureBmcKiloFat / pureBmcKg) * 100 : 0;
        const pureBmcSnfPct = pureBmcKg > 0 ? (pureBmcKiloSnf / pureBmcKg) * 100 : 0;
        const pureBmcRate = pureBmcFatPct > 0 ? calculateRatePerLitre(pureBmcFatPct) : 0;
        const pureBmcAmt = pureBmcLtr * pureBmcRate;

        const diffLtr = pureBmcLtr - own.totOwnLtr;
        const diffKg = pureBmcKg - own.totOwnKg;
        const diffKiloFat = pureBmcKiloFat - own.totOwnKiloFat;
        const diffKiloSnf = pureBmcKiloSnf - own.totOwnKiloSnf;
        const diffAmt = pureBmcAmt - own.totOwnAmt;

        const pnlColor = diffKg >= 0 ? "#1b5e20" : "#b71c1c";
        const pnlSign = diffKg >= 0 ? "+" : "";
        const amtSign = diffAmt >= 0 ? "+" : "";

        matchBody.innerHTML = `
          <tr>
            <td style="text-align:left;"><strong>कुल BMC टैंक गेज (CLR: ${tankClr})</strong></td>
            <td>${tankLtr.toFixed(2)}</td>
            <td>${tankKg.toFixed(2)}</td>
            <td>${tankFat.toFixed(2)}%</td>
            <td>${tankSnf.toFixed(2)}%</td>
            <td>${tankKiloFat.toFixed(2)}</td>
            <td>${tankKiloSnf.toFixed(2)}</td>
            <td>₹${tankAmt.toFixed(2)}</td>
          </tr>
          <tr>
            <td style="text-align:left;">घटाएं: कुल क्लस्टर समितियों का दूध (A)</td>
            <td>-</td>
            <td>-${cKg.toFixed(2)}</td>
            <td>${cAvgFat.toFixed(2)}%</td>
            <td>${cAvgSnf.toFixed(2)}%</td>
            <td>-${cKiloFat.toFixed(2)}</td>
            <td>-${cKiloSnf.toFixed(2)}</td>
            <td>-</td>
          </tr>
          <tr style="background:#e3f2fd; font-weight:bold;">
            <td style="text-align:left;">शुद्ध बचा हुआ BMC समिति दूध (टैंक − क्लस्टर) [C]</td>
            <td>${pureBmcLtr.toFixed(2)}</td>
            <td>${pureBmcKg.toFixed(2)}</td>
            <td>${pureBmcFatPct.toFixed(2)}%</td>
            <td>${pureBmcSnfPct.toFixed(2)}%</td>
            <td>${pureBmcKiloFat.toFixed(2)}</td>
            <td>${pureBmcKiloSnf.toFixed(2)}</td>
            <td>₹${pureBmcAmt.toFixed(2)}</td>
          </tr>
          <tr style="background:${diffKg >= 0 ? '#e8f5e9' : '#ffebee'}; font-weight:bold; color:${pnlColor}; font-size:0.9rem;">
            <td style="text-align:left;">BMC समिति लाभ / हानि (शुद्ध बचा दूध [C] − कुल BMC खरीद [B])</td>
            <td>${diffLtr >= 0 ? '+' : ''}${diffLtr.toFixed(2)}</td>
            <td>${pnlSign}${diffKg.toFixed(2)} Kg</td>
            <td>-</td>
            <td>-</td>
            <td>${diffKiloFat >= 0 ? '+' : ''}${diffKiloFat.toFixed(2)}</td>
            <td>${diffKiloSnf >= 0 ? '+' : ''}${diffKiloSnf.toFixed(2)}</td>
            <td>${amtSign}₹${diffAmt.toFixed(2)}</td>
          </tr>
        `;
      }
    }
  } catch (err) {
    console.error("Report Error:", err);
    alert("रिपोर्ट लोड करने में त्रुटि: " + err.message);
  }
}

async function deleteMilkEntry(id) {
  if (confirm("क्या आप वाकई यह एंट्री हटाना चाहते हैं?")) {
    await fetch(`/api/entries/${id}`, { method: "DELETE" });
    await renderReport();
  }
}

function downloadReportPDF() {
  const element = document.getElementById("printableReportArea");
  const selectedDate = document.getElementById("reportDate").value || getTodayISO();

  document.querySelectorAll(".no-print").forEach(el => el.style.display = "none");

  const opt = {
    margin: 0.3,
    filename: `BMC_Dairy_Report_${selectedDate}.pdf`,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: "in", format: "a4", orientation: "landscape" }
  };

  html2pdf().set(opt).from(element).save().then(() => {
    document.querySelectorAll(".no-print").forEach(el => el.style.display = "");
  });
}