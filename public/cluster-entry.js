let currentActualEntryDate = getTodayISO();
let currentSheetDate = getTodayISO();

function updateClusterShiftDate() {
  const shift = document.querySelector('input[name="clusterShift"]:checked').value;
  const today = getTodayISO();
  const yesterday = getYesterdayISO();

  currentSheetDate = today;
  currentActualEntryDate = shift === "सुबह" ? today : yesterday;

  document.getElementById("activeEntryDateDisplay").innerText = `${formatDateIndian(currentActualEntryDate)} (${shift})`;
  document.getElementById("activeSheetDateDisplay").innerText = formatDateIndian(currentSheetDate);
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

function calculateClusterPreview() {
  const unit = document.getElementById("milkUnit").value;
  const rawQty = parseFloat(document.getElementById("milkQtyInput").value) || 0;
  const clr = parseFloat(document.getElementById("milkClr").value) || 28.5;
  const fat = parseFloat(document.getElementById("milkFat").value) || 0;
  const snf = parseFloat(document.getElementById("milkSnf").value) || 0;

  const density = getDensityFromClr(clr);
  const kg = unit === "kg" ? rawQty : rawQty * density;
  const ltr = unit === "ltr" ? rawQty : rawQty / density;

  const kiloFat = (kg * fat) / 100;
  const kiloSnf = (kg * snf) / 100;
  const ratePerLtr = fat > 0 ? calculateRatePerLitre(fat) : 0;
  const amount = ltr * ratePerLtr;

  document.getElementById("prevKgLtr").innerText = `${kg.toFixed(2)} Kg / ${ltr.toFixed(2)} L`;
  document.getElementById("prevRate").innerText = `₹${ratePerLtr.toFixed(2)}`;
  document.getElementById("prevKiloFatSnf").innerText = `${kiloFat.toFixed(2)} / ${kiloSnf.toFixed(2)}`;
  document.getElementById("prevAmount").innerText = `₹${amount.toFixed(2)}`;
}

async function saveClusterEntry(sendWhatsApp) {
  const shift = document.querySelector('input[name="clusterShift"]:checked').value;
  const code = document.getElementById("entrySamitiCode").value.trim();
  const unit = document.getElementById("milkUnit").value;
  const rawQty = parseFloat(document.getElementById("milkQtyInput").value);
  const clr = parseFloat(document.getElementById("milkClr").value) || 28.5;
  const fat = parseFloat(document.getElementById("milkFat").value);
  const snf = parseFloat(document.getElementById("milkSnf").value);

  const samiti = samitis.find(s => s.code === code);
  if (!samiti) {
    alert("कृपया सही क्लस्टर समिति कोड डालें!");
    return;
  }

  if (isNaN(rawQty) || rawQty <= 0 || isNaN(fat) || isNaN(snf)) {
    alert("कृपया दूध की मात्रा, फैट और SNF सही से भरें!");
    return;
  }

  const density = getDensityFromClr(clr);
  const kg = unit === "kg" ? rawQty : rawQty * density;
  const ltr = unit === "ltr" ? rawQty : rawQty / density;

  const kiloFat = (kg * fat) / 100;
  const kiloSnf = (kg * snf) / 100;
  const ratePerLtr = calculateRatePerLitre(fat);
  const amount = ltr * ratePerLtr;

  const newRecord = {
    sheetDate: currentSheetDate,
    actualDate: currentActualEntryDate,
    shift,
    samitiCode: samiti.code,
    samitiName: samiti.name,
    phone: samiti.phone,
    kg: parseFloat(kg.toFixed(2)),
    ltr: parseFloat(ltr.toFixed(2)),
    clr,
    fat,
    snf,
    kiloFat: parseFloat(kiloFat.toFixed(2)),
    kiloSnf: parseFloat(kiloSnf.toFixed(2)),
    ratePerLtr: parseFloat(ratePerLtr.toFixed(2)),
    amount: parseFloat(amount.toFixed(2))
  };

  await fetch("/api/entries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(newRecord)
  });

  document.getElementById("entrySamitiCode").value = "";
  document.getElementById("milkQtyInput").value = "";
  document.getElementById("milkFat").value = "";
  document.getElementById("milkSnf").value = "";
  document.getElementById("samitiInfoBox").classList.add("hidden");
  calculateClusterPreview();

  if (sendWhatsApp) {
    const msg = `*🥛 BMC दुग्ध प्राप्ति पर्ची*\n` +
                `📅 *दिनांक:* ${formatDateIndian(newRecord.actualDate)} (${shift})\n` +
                `🏢 *समिति:* ${samiti.name} (कोड: ${samiti.code})\n` +
                `------------------------\n` +
                `⚖️ *मात्रा:* ${newRecord.kg.toFixed(2)} Kg (${newRecord.ltr.toFixed(2)} Ltr)\n` +
                `🧈 *फैट:* ${fat.toFixed(1)}% | *SNF:* ${snf.toFixed(1)}% (CLR: ${clr})\n` +
                `📊 *किलो फैट:* ${newRecord.kiloFat.toFixed(2)} | *किलो SNF:* ${newRecord.kiloSnf.toFixed(2)}\n` +
                `💰 *रेट:* ₹${newRecord.ratePerLtr.toFixed(2)}/Ltr\n` +
                `💵 *कुल राशि:* ₹${newRecord.amount.toFixed(2)}\n` +
                `------------------------\n` +
                `धन्यवाद!`;

    window.open(`https://wa.me/91${samiti.phone}?text=${encodeURIComponent(msg)}`, "_blank");
  } else {
    alert("✅ क्लस्टर डेटा MongoDB में सेव हो गया!");
  }
}
