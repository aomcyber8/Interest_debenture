// ===== Bond Interest Calculator - Core Logic =====
// Thai Day Count Convention: Actual/365

(function () {
  'use strict';

  // ===== DOM References =====
  const form = document.getElementById('bondForm');
  const resultsSection = document.getElementById('results');
  const emptyState = document.getElementById('emptyState');
  const btnCalculate = document.getElementById('btnCalculate');
  const btnExportCSV = document.getElementById('btnExportCSV');
  const btnPrint = document.getElementById('btnPrint');

  // Summary elements
  const elBondInfoName = document.getElementById('bondInfoName');
  const elBondInfoDetail = document.getElementById('bondInfoDetail');
  const elTotalGross = document.getElementById('totalGross');
  const elTotalTax = document.getElementById('totalTax');
  const elTotalNet = document.getElementById('totalNet');
  const elTotalPeriods = document.getElementById('totalPeriods');
  const elPerPeriodNet = document.getElementById('perPeriodNet');

  // Table & Chart
  const scheduleBody = document.getElementById('scheduleBody');
  const scheduleFoot = document.getElementById('scheduleFoot');
  const canvas = document.getElementById('interestChart');

  let lastSchedule = [];

  // ===== Utility Functions =====

  function formatNumber(num) {
    return num.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatDate(date) {
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear() + 543; // Buddhist Era
    return `${day}/${month}/${year}`;
  }

  function formatDateISO(date) {
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  function daysBetween(d1, d2) {
    const oneDay = 24 * 60 * 60 * 1000;
    return Math.round(Math.abs(d2 - d1) / oneDay);
  }

  function addMonths(date, months) {
    const d = new Date(date);
    d.setMonth(d.getMonth() + months);
    return d;
  }

  function getFrequencyMonths(freq) {
    switch (freq) {
      case 'monthly': return 1;
      case 'quarterly': return 3;
      case 'semi-annual': return 6;
      case 'annual': return 12;
      default: return 6;
    }
  }

  function getFrequencyLabel(freq) {
    switch (freq) {
      case 'monthly': return 'รายเดือน';
      case 'quarterly': return 'รายไตรมาส';
      case 'semi-annual': return 'ราย 6 เดือน';
      case 'annual': return 'รายปี';
      default: return freq;
    }
  }

  // ===== Core Calculation =====

  function calculateSchedule(params) {
    const { parValue, units, couponRate, issueDate, maturityDate, frequency, taxRate } = params;
    const principal = parValue * units;
    const rate = couponRate / 100;
    const tax = taxRate / 100;
    const freqMonths = getFrequencyMonths(frequency);

    const schedule = [];
    let currentStart = new Date(issueDate);
    let periodNum = 0;

    while (currentStart < maturityDate) {
      periodNum++;
      let currentEnd = addMonths(currentStart, freqMonths);

      // If end date exceeds maturity, cap it
      if (currentEnd > maturityDate) {
        currentEnd = new Date(maturityDate);
      }

      const days = daysBetween(currentStart, currentEnd);
      const grossInterest = principal * rate * (days / 365);
      const withholdingTax = grossInterest * tax;
      const netInterest = grossInterest - withholdingTax;

      schedule.push({
        period: periodNum,
        startDate: new Date(currentStart),
        endDate: new Date(currentEnd),
        days: days,
        grossInterest: grossInterest,
        withholdingTax: withholdingTax,
        netInterest: netInterest,
      });

      currentStart = new Date(currentEnd);
    }

    return schedule;
  }

  // ===== Render Functions =====

  function renderSummary(params, schedule) {
    const totalGross = schedule.reduce((s, p) => s + p.grossInterest, 0);
    const totalTaxAmt = schedule.reduce((s, p) => s + p.withholdingTax, 0);
    const totalNet = schedule.reduce((s, p) => s + p.netInterest, 0);
    const avgNet = schedule.length > 0 ? totalNet / schedule.length : 0;

    elBondInfoName.textContent = params.bondName || 'หุ้นกู้';
    elBondInfoDetail.textContent =
      `มูลค่า ${formatNumber(params.parValue)} บาท × ${params.units} หน่วย | ` +
      `อัตรา ${params.couponRate}% | ${getFrequencyLabel(params.frequency)} | ` +
      `ภาษี ${params.taxRate}%`;

    elTotalGross.textContent = formatNumber(totalGross);
    elTotalTax.textContent = formatNumber(totalTaxAmt);
    elTotalNet.textContent = formatNumber(totalNet);
    elTotalPeriods.textContent = schedule.length + ' งวด';
    elPerPeriodNet.textContent = formatNumber(avgNet);
  }

  function renderTable(schedule) {
    scheduleBody.innerHTML = '';

    schedule.forEach((p) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.period}</td>
        <td>${formatDate(p.startDate)}</td>
        <td>${formatDate(p.endDate)}</td>
        <td>${p.days}</td>
        <td>${formatNumber(p.grossInterest)}</td>
        <td class="text-rose">${formatNumber(p.withholdingTax)}</td>
        <td class="text-emerald">${formatNumber(p.netInterest)}</td>
      `;
      scheduleBody.appendChild(tr);
    });

    // Footer totals
    const totalGross = schedule.reduce((s, p) => s + p.grossInterest, 0);
    const totalTax = schedule.reduce((s, p) => s + p.withholdingTax, 0);
    const totalNet = schedule.reduce((s, p) => s + p.netInterest, 0);
    const totalDays = schedule.reduce((s, p) => s + p.days, 0);

    scheduleFoot.innerHTML = `
      <tr>
        <td colspan="3" style="text-align:center;">รวมทั้งหมด</td>
        <td>${totalDays}</td>
        <td>${formatNumber(totalGross)}</td>
        <td class="text-rose">${formatNumber(totalTax)}</td>
        <td class="text-emerald">${formatNumber(totalNet)}</td>
      </tr>
    `;
  }

  function renderChart(schedule) {
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    // Clear
    ctx.clearRect(0, 0, width, height);

    if (schedule.length === 0) return;

    const padding = { top: 20, right: 20, bottom: 40, left: 80 };
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    const maxGross = Math.max(...schedule.map(p => p.grossInterest));
    const barWidth = Math.min(40, (chartW / schedule.length) * 0.6);
    const gap = (chartW - barWidth * schedule.length) / (schedule.length + 1);

    // Y-axis grid lines
    const gridLines = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748b';
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'right';

    for (let i = 0; i <= gridLines; i++) {
      const y = padding.top + chartH - (chartH / gridLines) * i;
      const val = (maxGross / gridLines) * i;

      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      ctx.fillText(formatNumber(val), padding.left - 8, y + 4);
    }

    // Bars
    schedule.forEach((p, i) => {
      const x = padding.left + gap + i * (barWidth + gap);
      const grossH = (p.grossInterest / maxGross) * chartH;
      const netH = (p.netInterest / maxGross) * chartH;

      // Gross bar (background)
      const grossGrad = ctx.createLinearGradient(x, padding.top + chartH - grossH, x, padding.top + chartH);
      grossGrad.addColorStop(0, 'rgba(251, 191, 36, 0.15)');
      grossGrad.addColorStop(1, 'rgba(251, 191, 36, 0.05)');
      ctx.fillStyle = grossGrad;
      roundRect(ctx, x, padding.top + chartH - grossH, barWidth, grossH, 4);
      ctx.fill();

      // Net bar (foreground)
      const netGrad = ctx.createLinearGradient(x, padding.top + chartH - netH, x, padding.top + chartH);
      netGrad.addColorStop(0, '#fbbf24');
      netGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = netGrad;
      roundRect(ctx, x, padding.top + chartH - netH, barWidth, netH, 4);
      ctx.fill();

      // Period label
      ctx.fillStyle = '#64748b';
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`งวด ${p.period}`, x + barWidth / 2, padding.top + chartH + 20);
    });

    // Legend
    const legendY = padding.top + chartH + 32;
    ctx.font = '11px Inter, Noto Sans Thai, sans-serif';

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(width / 2 - 100, legendY, 10, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText('ดอกเบี้ยสุทธิ', width / 2 - 85, legendY + 9);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.15)';
    ctx.fillRect(width / 2 + 20, legendY, 10, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('ดอกเบี้ยรวม', width / 2 + 35, legendY + 9);
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (h <= 0) return;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // ===== Export CSV =====

  function exportCSV(params, schedule) {
    const BOM = '\uFEFF';
    let csv = BOM;

    // Header info
    csv += `ชื่อหุ้นกู้,${params.bondName}\n`;
    csv += `มูลค่าที่ตราไว้,${params.parValue}\n`;
    csv += `จำนวนหน่วย,${params.units}\n`;
    csv += `อัตราดอกเบี้ย (%),${params.couponRate}\n`;
    csv += `วันที่ออก,${formatDateISO(params.issueDate)}\n`;
    csv += `วันครบกำหนด,${formatDateISO(params.maturityDate)}\n`;
    csv += `งวดการจ่าย,${getFrequencyLabel(params.frequency)}\n`;
    csv += `อัตราภาษี (%),${params.taxRate}\n`;
    csv += `\n`;

    // Table header
    csv += 'งวดที่,วันเริ่มต้น,วันสิ้นสุด,จำนวนวัน,ดอกเบี้ยรวม,ภาษีหัก ณ ที่จ่าย,ดอกเบี้ยสุทธิ\n';

    schedule.forEach((p) => {
      csv += `${p.period},${formatDateISO(p.startDate)},${formatDateISO(p.endDate)},${p.days},${p.grossInterest.toFixed(2)},${p.withholdingTax.toFixed(2)},${p.netInterest.toFixed(2)}\n`;
    });

    // Totals
    const totalGross = schedule.reduce((s, p) => s + p.grossInterest, 0);
    const totalTax = schedule.reduce((s, p) => s + p.withholdingTax, 0);
    const totalNet = schedule.reduce((s, p) => s + p.netInterest, 0);
    csv += `รวม,,,,${totalGross.toFixed(2)},${totalTax.toFixed(2)},${totalNet.toFixed(2)}\n`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bond_interest_${params.bondName || 'schedule'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ===== Event Handlers =====

  function handleCalculate(e) {
    e.preventDefault();

    const params = {
      bondName: document.getElementById('bondName').value.trim(),
      parValue: parseFloat(document.getElementById('parValue').value) || 0,
      units: parseInt(document.getElementById('units').value) || 0,
      couponRate: parseFloat(document.getElementById('couponRate').value) || 0,
      issueDate: new Date(document.getElementById('issueDate').value),
      maturityDate: new Date(document.getElementById('maturityDate').value),
      frequency: document.getElementById('frequency').value,
      taxRate: parseFloat(document.getElementById('taxRate').value) || 0,
    };

    // Validation
    if (params.parValue <= 0 || params.units <= 0 || params.couponRate <= 0) {
      showError('กรุณากรอกข้อมูลตัวเลขให้ครบถ้วน');
      return;
    }

    if (isNaN(params.issueDate.getTime()) || isNaN(params.maturityDate.getTime())) {
      showError('กรุณาระบุวันที่ให้ถูกต้อง');
      return;
    }

    if (params.maturityDate <= params.issueDate) {
      showError('วันครบกำหนดต้องมากกว่าวันที่ออก');
      return;
    }

    const schedule = calculateSchedule(params);
    lastSchedule = { params, schedule };

    renderSummary(params, schedule);
    renderTable(schedule);
    renderChart(schedule);

    emptyState.style.display = 'none';
    resultsSection.classList.add('active');

    // Scroll to results on mobile
    if (window.innerWidth <= 900) {
      resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function showError(msg) {
    // Simple alert — could be enhanced with toast notification
    alert(msg);
  }

  // ===== Init =====

  function init() {
    btnCalculate.addEventListener('click', handleCalculate);
    form.addEventListener('submit', handleCalculate);

    btnExportCSV.addEventListener('click', () => {
      if (lastSchedule.schedule) {
        exportCSV(lastSchedule.params, lastSchedule.schedule);
      }
    });

    btnPrint.addEventListener('click', () => {
      window.print();
    });

    // Set default dates
    const today = new Date();
    const threeYearsLater = new Date(today);
    threeYearsLater.setFullYear(threeYearsLater.getFullYear() + 3);

    document.getElementById('issueDate').value = formatDateISO(today);
    document.getElementById('maturityDate').value = formatDateISO(threeYearsLater);

    // Resize chart on window resize
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (lastSchedule.schedule) {
          renderChart(lastSchedule.schedule);
        }
      }, 250);
    });
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
