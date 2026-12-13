let currentActualEntryDate = getTodayISO();
let currentSheetDate = getTodayISO();
let isSavingEntry = false;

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
  const kg = parseFloat(document.getElementById("milkQtyInput").value) || 0;
  const clrEl = document.getElementById("milkClr");
  const clr = clrEl ? (parseFloat(clrEl.value) || 30) : 30;
  const fat = parseFloat(document.getElementById("milkFat").value) || 0;
  const snf = parseFloat(document.getElementById("milkSnf").value) || 0;

  const density = getDensityFromClr(clr);
  const ltr = kg / density;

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
  if (isSavingEntry) return;

  const shift = document.querySelector('input[name="clusterShift"]:checked').value;
  const code = document.getElementById("entrySamitiCode").value.trim();
  const kg = parseFloat(document.getElementById("milkQtyInput").value);
  const clrEl = document.getElementById("milkClr");
  const clr = clrEl ? (parseFloat(clrEl.value) || 30) : 30;
  const fat = parseFloat(document.getElementById("milkFat").value);
  const snf = parseFloat(document.getElementById("milkSnf").value);

  const samiti = samitis.find(s => s.code === code);
  if (!samiti) {
    alert("कृपया सही क्लस्टर समिति कोड डालें!");
    return;
  }

  if (isNaN(kg) || kg <= 0 || isNaN(fat) || isNaN(snf)) {
    alert("कृपया दूध की मात्रा (Kg), फैट और SNF सही से भरें!");
    return;
  }

  isSavingEntry = true;
  const btns = document.querySelectorAll("#cluster-tab .btn");
  btns.forEach(b => (b.disabled = true));

  try {
    // Pehle check karein ki is samiti ki is shift ki entry pehle se to nahi hai
    const checkRes = await fetch(`/api/entries?sheetDate=${currentSheetDate}`);
    const existingList = await checkRes.json();
    const alreadyExists = existingList.find(
      e => e.samitiCode === samiti.code && e.shift === shift
    );

    if (alreadyExists) {
      const ok = confirm(
        `⚠️ "${samiti.name} (${samiti.code})" की ${shift} (${formatDateIndian(currentActualEntryDate)}) की एंट्री पहले से (${alreadyExists.kg} Kg) सेव है!\n\nक्या आप पुरानी एंट्री को बदलकर नया डेटा (${kg} Kg) अपडेट करना चाहते हैं?`
      );
      if (!ok) {
        return;
      }
    }

    const density = getDensityFromClr(clr);
    const ltr = kg / density;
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

    const saveRes = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newRecord)
    });

    if (!saveRes.ok) {
      const errData = await saveRes.json();
      throw new Error(errData.error || "Save failed");
    }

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
                  `🧈 *फैट:* ${fat.toFixed(1)}% | *SNF:* ${snf.toFixed(1)}%\n` +
                  `📊 *किलो फैट:* ${newRecord.kiloFat.toFixed(2)} | *किलो SNF:* ${newRecord.kiloSnf.toFixed(2)}\n` +
                  `💰 *रेट:* ₹${newRecord.ratePerLtr.toFixed(2)}/Ltr\n` +
                  `💵 *कुल राशि:* ₹${newRecord.amount.toFixed(2)}\n` +
                  `------------------------\n` +
                  `धन्यवाद!`;

      window.open(`https://wa.me/91${samiti.phone}?text=${encodeURIComponent(msg)}`, "_blank");
    } else {
      alert(alreadyExists ? "✅ पुरानी एंट्री अपडेट हो गई!" : "✅ क्लस्टर डेटा सेव हो गया!");
    }
  } catch (err) {
    alert("❌ त्रुटि: " + err.message);
  } finally {
    isSavingEntry = false;
    btns.forEach(b => (b.disabled = false));
  }
}