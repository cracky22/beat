const appUI = document.getElementById("appUI");
const bpmTxt = document.getElementById("bpmTxt");
const errorTxt = document.getElementById("errorTxt");
const connectBtn = document.getElementById("connectBtn");
const connectUI = document.getElementById("connectUI");
const statusDot = document.getElementById("statusDot");
const zoneTxt = document.getElementById("zoneTxt");

let device, heartRate;

const MAX_POINTS = 60;
const chartData = Array(MAX_POINTS).fill(null);
const chartLabels = Array(MAX_POINTS).fill("");

const ZONE_COLORS = ["#378add", "#27a06e", "#f0a500", "#e05c00", "#c0392b"];

// my zones based on RHF 45 and max. HR 198
// HRR = 198 - 45 = 153
/*                 min  max
Zone 1	40 - 60 %	 106	137
Zone 2	60 - 70 %	 138	152
Zone 3	70 - 80 %	 153	167
Zone 4	80 - 90 %	 168	183
Zone 5	90 - 100 % 184	198
*/
function getZone(bpm) {
  if (bpm < 106) return 0;
  if (bpm < 138) return 1;
  if (bpm < 153) return 2;
  if (bpm < 168) return 3;
  return 4;
}

function getZoneColor(bpm) {
  const z = getZone(bpm);
  if (z === 0) return "#378add";
  return ZONE_COLORS[z];
}

const ctx = document.getElementById("hrChart").getContext("2d");
const chart = new Chart(ctx, {
  type: "line",
  data: {
    labels: chartLabels,
    datasets: [
      {
        data: chartData,
        borderColor: "#378add",
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: "#fff",
        tension: 0.4,
        fill: true,
        backgroundColor: (ctx) => {
          const gradient = ctx.chart.ctx.createLinearGradient(
            0,
            0,
            0,
            ctx.chart.height,
          );
          gradient.addColorStop(0, "rgba(55,138,221,0.25)");
          gradient.addColorStop(1, "rgba(55,138,221,0)");
          return gradient;
        },
        spanGaps: false,
      },
    ],
  },
  options: {
    animation: false,
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: "index" },
    scales: {
      x: { display: false },
      y: {
        min: 40,
        max: 198,
        ticks: {
          color: "rgba(180,190,200,0.6)",
          font: { size: 11, family: "system-ui" },
          maxTicksLimit: 5,
          callback: (v) => v,
        },
        grid: {
          color: "rgba(255,255,255,0.05)",
          drawBorder: false,
        },
        border: { display: false },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#1a2535",
        titleColor: "#8a9ab0",
        bodyColor: "#fff",
        borderColor: "rgba(255,255,255,0.08)",
        borderWidth: 1,
        padding: 10,
        callbacks: {
          title: () => "",
          label: (item) => `${Math.round(item.raw)} S/MIN`,
        },
      },
    },
  },
});

function updateZoneBar(zone) {
  document.querySelectorAll(".zone-seg").forEach((seg, i) => {
    seg.style.background =
      i <= zone && zone > 0 ? ZONE_COLORS[i] : "rgba(255,255,255,0.1)";
    seg.classList.toggle("active", i === zone && zone > 0);
  });
}

function parseHeartRate(value) {
  const is16Bits = value.getUint8(0) & 0x1;
  return is16Bits ? value.getUint16(1, true) : value.getUint8(1);
}

function handleRateChange(event) {
  const bpm = parseHeartRate(event.target.value);
  const zone = getZone(bpm);
  const color = getZoneColor(bpm);

  bpmTxt.textContent = bpm;
  zoneTxt.textContent = zone === 0 ? "Zone 0" : `Zone ${zone}`;
  zoneTxt.style.color = color;

  chart.data.datasets[0].borderColor = color;
  chart.data.datasets[0].backgroundColor = (ctx) => {
    const gradient = ctx.chart.ctx.createLinearGradient(
      0,
      0,
      0,
      ctx.chart.height,
    );
    gradient.addColorStop(
      0,
      color.replace(")", ",0.25)").replace("rgb", "rgba"),
    );
    gradient.addColorStop(1, color.replace(")", ",0)").replace("rgb", "rgba"));
    return gradient;
  };

  chartData.push(bpm);
  chartLabels.push("");
  if (chartData.length > MAX_POINTS) {
    chartData.shift();
    chartLabels.shift();
  }

  chart.update("none");
  updateZoneBar(zone);
}

async function requestDevice() {
  device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: ["heart_rate"],
  });
  device.addEventListener("gattserverdisconnected", connectDevice);
}

async function connectDevice() {
  if (device.gatt.connected) return;
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService("heart_rate");
  heartRate = await service.getCharacteristic("heart_rate_measurement");
  heartRate.addEventListener("characteristicvaluechanged", handleRateChange);
  await heartRate.startNotifications();
}

async function init() {
  if (!navigator.bluetooth) return errorTxt.classList.remove("hide");
  if (!device) await requestDevice();

  connectBtn.textContent = "Verbinde...";
  connectBtn.disabled = true;
  await connectDevice();

  statusDot.classList.add("live");
  appUI.classList.remove("hide");
  connectUI.classList.add("hide");
}

connectBtn.addEventListener("click", init);