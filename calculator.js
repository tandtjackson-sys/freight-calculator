/*
=========================================================
CALCULATOR ENGINE (UPDATED FOR CARRIER RULES & NMFC CLASSES)
=========================================================
*/

let packageCount = 0;
let lastCalculatedResults = null;

document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

function initApp() {
    if (typeof CARRIER_RULES === "undefined" || !CARRIER_RULES) {
        const infoBox = document.getElementById("rule-info");
        if (infoBox) {
            infoBox.textContent = "Carrier rules failed to load. Please refresh the page.";
        }
        return;
    }

    populateCarriers();
    addPackageRow();
    renderCarrierStatus();

    const carrierSelect = document.getElementById("carrier-select");
    const serviceSelect = document.getElementById("service-select");
    const unitSelect = document.getElementById("unit-select");
    const roundingSelect = document.getElementById("rounding-select");

    if (carrierSelect) carrierSelect.addEventListener("change", onCarrierChange);
    if (serviceSelect) serviceSelect.addEventListener("change", updateRuleInfo);
    if (unitSelect) unitSelect.addEventListener("change", updateRuleInfo);
    if (roundingSelect) roundingSelect.addEventListener("change", updateRuleInfo);
}

function getCarrierKey(rawValue) {
    if (!rawValue || typeof CARRIER_RULES === "undefined") return null;
    const normalized = rawValue.trim().toLowerCase();
    return Object.keys(CARRIER_RULES).find(
        key => key.toLowerCase() === normalized
    ) || null;
}

function getSelectedRule() {
    const carrierSelect = document.getElementById("carrier-select");
    const serviceSelect = document.getElementById("service-select");
    if (!carrierSelect || !serviceSelect || typeof CARRIER_RULES === "undefined") {
        return null;
    }

    const carrierKey = getCarrierKey(carrierSelect.value);
    if (!carrierKey) return null;

    const carrier = CARRIER_RULES[carrierKey];
    const serviceKey = serviceSelect.value;
    const rule = carrier && carrier.services ? carrier.services[serviceKey] : null;
    if (!rule) return null;

    return { carrierKey, carrier, serviceKey, rule };
}

function applyRounding(value, roundingMode, rule) {
    if (roundingMode === "exact") {
        return value;
    }
    if (roundingMode === "up" || (roundingMode === "carrier" && rule.dimensionRounding === "up")) {
        return Math.ceil(value);
    }
    if (roundingMode === "carrier" && rule.dimensionRounding === "nearest") {
        return Math.round(value);
    }
    return value;
}

function escapeCSVCell(value) {
    const str = String(value ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function populateCarriers() {
    const carrierSelect = document.getElementById("carrier-select");
    if (!carrierSelect || typeof CARRIER_RULES === "undefined") return;

    carrierSelect.innerHTML = "";
    Object.keys(CARRIER_RULES).forEach(key => {
        const option = document.createElement("option");
        option.value = key;
        option.textContent = CARRIER_RULES[key].name;
        carrierSelect.appendChild(option);
    });

    onCarrierChange();
}

function onCarrierChange() {
    const carrierSelect = document.getElementById("carrier-select");
    const serviceSelect = document.getElementById("service-select");
    if (!carrierSelect || !serviceSelect || typeof CARRIER_RULES === "undefined") return;

    const actualKey = getCarrierKey(carrierSelect.value);
    const carrierData = actualKey ? CARRIER_RULES[actualKey] : null;
    if (!carrierData || !carrierData.services) return;

    const services = carrierData.services;
    serviceSelect.innerHTML = "";
    Object.keys(services).forEach(sKey => {
        const option = document.createElement("option");
        option.value = sKey;
        option.textContent = services[sKey].name;
        serviceSelect.appendChild(option);
    });

    // Update dynamic footer banner
    const dynamicFooter = document.getElementById("dynamic-carrier-footer");
    if (dynamicFooter) {
        const lowerKey = actualKey.toLowerCase();
        const pageMap = {
            "ups": "ups-dim-calculator.html",
            "fedex": "fedex-dim-calculator.html",
            "usps": "usps-dim-calculator.html",
            "dhl": "dhl-dim-calculator.html",
            "dhl-express": "dhl-dim-calculator.html"
        };
        const pageUrl = pageMap[lowerKey] || "index.html";
        dynamicFooter.innerHTML = `Currently calculating rules for <strong>${carrierData.name}</strong>. Learn more on our dedicated <a href="${pageUrl}" style="color: #2b6cb0; text-decoration: underline;">${carrierData.name} DIM Guide & Page</a>.`;
    }

    updateRuleInfo();
}

function updateRuleInfo() {
    const infoBox = document.getElementById("rule-info");
    const unitSelect = document.getElementById("unit-select");
    if (!infoBox || !unitSelect) return;

    const selection = getSelectedRule();
    if (!selection) {
        infoBox.textContent = "Select a valid carrier and service to view rule details.";
        return;
    }

    const { carrier, rule } = selection;
    const unit = unitSelect.value;
    const divisor = unit === "imperial" ? rule.imperialDivisor : rule.metricDivisor;
    const unitLabel = unit === "imperial" ? "cu in / lb" : "cu cm / kg";

    infoBox.innerHTML = `
        <strong style="color: #1a202c;">${carrier.name} &mdash; ${rule.name}</strong><br>
        <span style="font-size: 0.85rem; color: #4a5568;">${rule.notes}</span><br>
        <span style="font-size: 0.85rem; color: #4a5568;">DIM factor: ${divisor} ${unitLabel} | Effective: ${rule.effectiveFrom} | Verified: ${rule.lastVerified}</span>
    `;
}

function addPackageRow(presetData = null) {
    packageCount++;
    const container = document.getElementById("package-rows");
    if (!container) return;

    const row = document.createElement("div");
    row.className = "package-row";
    row.id = `package-row-${packageCount}`;

    row.innerHTML = `
        <div class="package-row-header">
            <strong>Package ${packageCount}</strong>
            ${packageCount > 1 ? `<button type="button" class="remove-package" onclick="removePackageRow(${packageCount})">&times; Remove</button>` : ""}
        </div>
        <div class="form-grid-5">
            <div class="form-group">
                <label>Qty</label>
                <input type="number" id="qty-${packageCount}" value="${presetData ? presetData.qty : 1}" min="1" onfocus="this.select()">
            </div>
            <div class="form-group">
                <label>Length</label>
                <input type="number" id="l-${packageCount}" value="${presetData ? presetData.l : 0}" step="0.1" min="0" onfocus="this.select()">
            </div>
            <div class="form-group">
                <label>Width</label>
                <input type="number" id="w-${packageCount}" value="${presetData ? presetData.w : 0}" step="0.1" min="0" onfocus="this.select()">
            </div>
            <div class="form-group">
                <label>Height</label>
                <input type="number" id="h-${packageCount}" value="${presetData ? presetData.h : 0}" step="0.1" min="0" onfocus="this.select()">
            </div>
            <div class="form-group">
                <label>Actual weight</label>
                <input type="number" id="wt-${packageCount}" value="${presetData ? presetData.wt : 0}" step="0.1" min="0" onfocus="this.select()">
            </div>
        </div>
    `;

    container.appendChild(row);
}

function removePackageRow(id) {
    const row = document.getElementById(`package-row-${id}`);
    if (row) row.remove();
}

function calculate() {
    const selection = getSelectedRule();
    const unitSelect = document.getElementById("unit-select");
    const roundingSelect = document.getElementById("rounding-select");
    if (!selection || !unitSelect || !roundingSelect) return;

    const { carrierKey, rule } = selection;
    const unit = unitSelect.value;
    const roundingRule = roundingSelect.value;
    const divisor = unit === "imperial" ? rule.imperialDivisor : rule.metricDivisor;

    let totalActualWeight = 0;
    let totalDimWeight = 0;
    const packageResults = [];

    const rows = document.querySelectorAll(".package-row");
    rows.forEach((row, index) => {
        const id = row.id.split("-")[2];
        const qtyInput = document.getElementById(`qty-${id}`);
        const lInput = document.getElementById(`l-${id}`);
        const wInput = document.getElementById(`w-${id}`);
        const hInput = document.getElementById(`h-${id}`);
        const wtInput = document.getElementById(`wt-${id}`);
        if (!qtyInput || !lInput || !wInput || !hInput || !wtInput) return;

        const qty = parseFloat(qtyInput.value) || 0;
        let l = parseFloat(lInput.value) || 0;
        let w = parseFloat(wInput.value) || 0;
        let h = parseFloat(hInput.value) || 0;
        const wt = parseFloat(wtInput.value) || 0;

        l = applyRounding(l, roundingRule, rule);
        w = applyRounding(w, roundingRule, rule);
        h = applyRounding(h, roundingRule, rule);

        const volume = l * w * h;
        let singleDimWeight = 0;

        // USPS threshold check: 1 cu ft (1,728 cu in or ~28,317 cu cm)
        const uspsThreshold = unit === "imperial" ? 1728 : 28317;
        if (carrierKey.toLowerCase() === "usps") {
            singleDimWeight = volume > uspsThreshold ? volume / divisor : 0;
        } else {
            singleDimWeight = volume / divisor;
        }

        const lineActualWt = wt * qty;
        const lineDimWt = singleDimWeight * qty;

        totalActualWeight += lineActualWt;
        totalDimWeight += lineDimWt;

        // Per-piece density for estimated NMFTA LTL freight class
        let density = 0;
        let freightClass = "N/A";
        if (volume > 0) {
            const cubicFeet = unit === "imperial" ? (volume / 1728) : (volume / 28316.85);
            const wtInLbs = unit === "imperial" ? wt : (wt * 2.20462);
            density = wtInLbs / cubicFeet;
            freightClass = getFreightClass(density);
        }

        packageResults.push({
            num: index + 1,
            qty,
            dims: `${l} x ${w} x ${h}`,
            volume: volume.toFixed(1),
            actualWt: lineActualWt.toFixed(1),
            dimWt: lineDimWt.toFixed(2),
            density: density > 0 ? density.toFixed(2) : "N/A",
            freightClass
        });
    });

    const billableWeight = Math.ceil(Math.max(totalActualWeight, totalDimWeight));
    lastCalculatedResults = { packageResults, totalActualWeight, totalDimWeight, billableWeight, rule, unit };

    displayResults();
}

function getFreightClass(density) {
    if (density <= 0 || isNaN(density)) return "N/A";

    if (density < 1)    return "500";
    if (density < 2)    return "400";
    if (density < 3)    return "300";
    if (density < 4)    return "250";
    if (density < 5)    return "200";
    if (density < 6)    return "175";
    if (density < 7)    return "150";
    if (density < 8)    return "125";
    if (density < 9)    return "110";
    if (density < 10.5) return "100";
    if (density < 12)   return "92.5";
    if (density < 15)   return "85";
    if (density < 22.5) return "70";
    if (density < 30)   return "65";
    if (density < 35)   return "60";
    if (density < 50)   return "55";
    return "50";
}

function displayResults() {
    const resultsCard = document.getElementById("results-card");
    const summaryBanner = document.getElementById("summary-banner");
    const tbody = document.querySelector("#results-table tbody");
    if (!resultsCard || !summaryBanner || !tbody || !lastCalculatedResults) return;

    resultsCard.style.display = "block";
    tbody.innerHTML = "";

    const { totalActualWeight, totalDimWeight, billableWeight, packageResults, unit } = lastCalculatedResults;
    const weightLabel = unit === "imperial" ? "lbs" : "kg";

    const isDimBilled = totalDimWeight > totalActualWeight;
    summaryBanner.className = `summary-banner ${isDimBilled ? "warning" : "success"}`;
    summaryBanner.innerHTML = `
        <h3>Billable Weight: <strong>${Math.ceil(billableWeight)} ${weightLabel}</strong></h3>
        <p>${isDimBilled ? "Dimensional weight exceeds actual weight. You will be billed on DIM weight." : "Actual weight exceeds dimensional weight. You will be billed on actual weight."}</p>
    `;

    packageResults.forEach(res => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${res.num}</td>
            <td>${res.qty}</td>
            <td>${res.dims}</td>
            <td>${res.volume}</td>
            <td>${res.actualWt}</td>
            <td>${res.dimWt}</td>
            <td>${res.density}</td>
            <td>${res.freightClass}</td>
        `;
        tbody.appendChild(tr);
    });

    resultsCard.scrollIntoView({ behavior: "smooth" });
}

function compareServices() {
    if (typeof CARRIER_RULES === "undefined") return;

    calculate();
    const compSection = document.getElementById("comparison-section");
    const compTbody = document.querySelector("#comparison-table tbody");
    const unitSelect = document.getElementById("unit-select");
    const roundingSelect = document.getElementById("rounding-select");
    if (!compSection || !compTbody || !unitSelect || !roundingSelect) return;

    const unit = unitSelect.value;
    const roundingRule = roundingSelect.value;

    compSection.style.display = "block";
    compTbody.innerHTML = "";

    const rows = document.querySelectorAll(".package-row");
    let totalActual = 0;

    rows.forEach(row => {
        const id = row.id.split("-")[2];
        const qtyInput = document.getElementById(`qty-${id}`);
        const wtInput = document.getElementById(`wt-${id}`);
        if (!qtyInput || !wtInput) return;

        const qty = parseFloat(qtyInput.value) || 0;
        const wt = parseFloat(wtInput.value) || 0;
        totalActual += wt * qty;
    });

    Object.keys(CARRIER_RULES).forEach(cKey => {
        const carrier = CARRIER_RULES[cKey];
        if (!carrier || !carrier.services) return;

        Object.keys(carrier.services).forEach(sKey => {
            const service = carrier.services[sKey];
            const divisor = unit === "imperial"
                ? service.imperialDivisor
                : service.metricDivisor;

            let serviceDimWeight = 0;

            rows.forEach(row => {
                const id = row.id.split("-")[2];
                const qtyInput = document.getElementById(`qty-${id}`);
                const lInput = document.getElementById(`l-${id}`);
                const wInput = document.getElementById(`w-${id}`);
                const hInput = document.getElementById(`h-${id}`);
                if (!qtyInput || !lInput || !wInput || !hInput) return;

                const qty = parseFloat(qtyInput.value) || 0;
                let l = parseFloat(lInput.value) || 0;
                let w = parseFloat(wInput.value) || 0;
                let h = parseFloat(hInput.value) || 0;

                l = applyRounding(l, roundingRule, service);
                w = applyRounding(w, roundingRule, service);
                h = applyRounding(h, roundingRule, service);

                const pkgVol = l * w * h;
                const uspsThreshold = unit === "imperial" ? 1728 : 28317;

                let singleDimWeight = 0;
                if (cKey.toLowerCase() === "usps") {
                    singleDimWeight = pkgVol > uspsThreshold ? pkgVol / divisor : 0;
                } else {
                    singleDimWeight = pkgVol / divisor;
                }

                serviceDimWeight += singleDimWeight * qty;
            });

            const billable = Math.max(totalActual, serviceDimWeight);

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${carrier.name}</strong> - ${service.name}</td>
                <td>${divisor}</td>
                <td>${totalActual.toFixed(1)}</td>
                <td>${serviceDimWeight.toFixed(1)}</td>
                <td><strong>${Math.ceil(billable)}</strong></td>
            `;

            compTbody.appendChild(tr);
        });
    });
}

function renderCarrierStatus() {
    const statusList = document.getElementById("status-list");
    if (!statusList || typeof CARRIER_RULES === "undefined") return;

    statusList.innerHTML = "";
    Object.keys(CARRIER_RULES).forEach(key => {
        const carrier = CARRIER_RULES[key];
        if (!carrier || !carrier.services) return;

        const services = Object.values(carrier.services);
        const activeCount = services.length;
        const latestVerified = services
            .map(s => s.lastVerified)
            .filter(Boolean)
            .sort()
            .pop() || "Unknown";

        const card = document.createElement("div");
        card.className = "status-item";
        card.innerHTML = `
            <strong>${carrier.name}</strong>
            <div style="font-size:0.8rem; color: #28a745;">&bull; ${activeCount} active ${activeCount === 1 ? "rule" : "rules"}</div>
            <div style="font-size:0.75rem; color: #6c757d;">Last verified: ${latestVerified}</div>
        `;
        statusList.appendChild(card);
    });
}

function savePreset() {
    const rows = document.querySelectorAll(".package-row");
    const data = [];
    rows.forEach(row => {
        const id = row.id.split("-")[2];
        const qtyInput = document.getElementById(`qty-${id}`);
        const lInput = document.getElementById(`l-${id}`);
        const wInput = document.getElementById(`w-${id}`);
        const hInput = document.getElementById(`h-${id}`);
        const wtInput = document.getElementById(`wt-${id}`);
        if (!qtyInput || !lInput || !wInput || !hInput || !wtInput) return;

        data.push({
            qty: qtyInput.value,
            l: lInput.value,
            w: wInput.value,
            h: hInput.value,
            wt: wtInput.value
        });
    });
    localStorage.setItem("dim_calculator_preset", JSON.stringify(data));
    alert("Preset saved to browser memory!");
}

function loadPreset() {
    const saved = localStorage.getItem("dim_calculator_preset");
    if (!saved) {
        alert("No saved preset found.");
        return;
    }
    const container = document.getElementById("package-rows");
    if (!container) return;

    try {
        const data = JSON.parse(saved);
        if (!Array.isArray(data)) return;
        container.innerHTML = "";
        packageCount = 0;
        data.forEach(item => addPackageRow(item));
    } catch (e) {
        alert("Could not load saved preset.");
    }
}

function exportCSV() {
    if (!lastCalculatedResults || !lastCalculatedResults.packageResults) return;

    const header = ["Package", "Qty", "Dimensions", "Volume", "Actual Weight", "DIM Weight", "Density", "Freight Class"];
    const lines = [header.join(",")];

    lastCalculatedResults.packageResults.forEach(r => {
        lines.push([
            r.num,
            r.qty,
            r.dims,
            r.volume,
            r.actualWt,
            r.dimWt,
            r.density,
            r.freightClass
        ].map(escapeCSVCell).join(","));
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `freight_calculation_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
}

function exportPDF() {
    window.print();
}
