let rainData = null;
let errorMessage = null;

// Mappa 地圖相關變數
let myMap;
let canvas;
const mappa = new Mappa('Leaflet');

// 地圖初始設定：聚焦在台北市中心
const options = {
  lat: 25.07,
  lng: 121.54,
  zoom: 12,
  style: "http://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
};

// 台北市主要測站經緯度座標對照表
const stationCoords = {
  "湖田國小": { lat: 25.1528, lon: 121.5323 },
  "大屯國小": { lat: 25.1741, lon: 121.4925 },
  "桃源國中": { lat: 25.1397, lon: 121.4914 },
  "北投國小": { lat: 25.1321, lon: 121.5005 },
  "陽明高中": { lat: 25.0945, lon: 121.5148 },
  "太平國小": { lat: 25.0610, lon: 121.5111 },
  "民生國中": { lat: 25.0602, lon: 121.5606 },
  "中正國中": { lat: 25.0336, lon: 121.5201 },
  "三興國小": { lat: 25.0303, lon: 121.5583 },
  "格致國中": { lat: 25.1362, lon: 121.5387 },
  "平等國小": { lat: 25.1278, lon: 121.5714 },
  "至善國中": { lat: 25.1014, lon: 121.5489 },
  "碧湖國小": { lat: 25.0811, lon: 121.5878 },
  "東湖國小": { lat: 25.0689, lon: 121.6169 },
  "瑠公國中": { lat: 25.0372, lon: 121.5847 },
  "舊莊國小": { lat: 25.0402, lon: 121.6186 },
  "博嘉國小": { lat: 25.0000, lon: 121.5886 },
  "北政國中": { lat: 24.9861, lon: 121.5786 },
  "長安國小": { lat: 25.0489, lon: 121.5283 },
  "萬華國中": { lat: 25.0278, lon: 121.4986 },
  "台灣大學(新)": { lat: 25.0175, lon: 121.5397 },
  "雙園": { lat: 25.0232, lon: 121.4925 },
  "中洲": { lat: 25.1235, lon: 121.4608 }
};

// 用於記錄目前滑鼠在左側面板上懸停的測站名稱
let hoveredPanelStationName = null;

function setup() {
  canvas = createCanvas(windowWidth, windowHeight);
  
  // 初始化地圖
  myMap = mappa.tileMap(options);
  myMap.overlay(canvas);
  
  // 台北市 OpenData 雨量 API 與代理伺服器
  let originalUrl = 'https://wic.gov.taipei/OpenData/API/Rain/Get?stationNo=&loginId=open_rain&dataKey=85452C1D';
  let proxyUrl = 'https://cors-anywhere.herokuapp.com/' + originalUrl;
  
  loadJSON(proxyUrl, gotData, handleError);
  
  // 地圖更動時重繪
  myMap.onChange(draw);
}

function gotData(res) {
  if (typeof res === 'string') {
    try { res = JSON.parse(res); } catch (e) { errorMessage = "資料轉換 JSON 失敗"; return; }
  }
  if (res && res.data) {
    // 篩選出只在經緯度對照表內有的測站，方便畫面排版與顯示
    rainData = res.data.filter(st => {
      let name = st.stationName ? st.stationName.trim() : "";
      return stationCoords[name] !== undefined;
    });
  } else {
    errorMessage = "找不到內層 data 欄位";
  }
}

function handleError(err) {
  errorMessage = "API 連線失敗\n請確認是否至 cors-anywhere 點擊開通權限";
  console.error(err);
}

function draw() {
  clear(); // 保持畫布透明以透出地圖

  if (errorMessage) {
    fill(220, 50, 50); textAlign(CENTER, CENTER); textSize(20);
    text(errorMessage, width / 2, height / 2);
    return;
  }

  if (!rainData) {
    fill(50); textAlign(CENTER, CENTER); textSize(20);
    text("即時雨量資料載入中...", width / 2, height / 2);
    return;
  }

  // 每次重繪前先重設面板懸停狀態，由後續的面板繪製函式來偵測並更新
  hoveredPanelStationName = null;

  let hoveredStation = null;  // 地圖上滑鼠懸停的測站
  let isAnyStationRaining = false; // 判斷全台北市此時有沒有任何地方在下雨

  // 1. 繪製地圖上的測站圓標
  for (let i = 0; i < rainData.length; i++) {
    let station = rainData[i];
    let name = station.stationName.trim();
    let coords = stationCoords[name];
    let rainVal = station.rain !== undefined ? station.rain : 0;

    if (rainVal > 0) isAnyStationRaining = true; // 只要有一站大於 0 就是下雨狀態

    if (coords) {
      let pos = myMap.latLngToPixel(coords.lat, coords.lon);
      
      // 計算基礎半徑 (沒雨為 10，有雨隨雨量加大)
      let radius = 10 + float(rainVal) * 1.5;

      // 【核心修改：連動放大】如果左側面板正在懸停此測站，半徑直接加倍放大！
      if (hoveredPanelStationName === name) {
        radius *= 2.5;
      }

      // 檢查滑鼠是否懸停在圓圈內
      let d = dist(mouseX, mouseY, pos.x, pos.y);
      let isHovered = (d < radius);

      // 設定顏色：雨量大於 10mm 顯示紅色，其餘（包含0mm）顯示白色
      if (float(rainVal) > 10) {
        fill(230, 57, 70, 220);   // 大於 10mm：紅色
        stroke(255);
      } else {
        fill(255, 255, 255, 200); // 其餘：白色
        stroke(74, 105, 189);     // 給它一個優雅的藍框
      }
      strokeWeight(2);

      // 如果滑鼠在地圖上移到這個圓點
      if (isHovered) {
        radius += 5;
        ellipse(pos.x, pos.y, radius * 2);
        hoveredStation = {
          x: pos.x, y: pos.y, name: name, rain: rainVal, time: station.recTime || ""
        };
      } else {
        ellipse(pos.x, pos.y, radius * 2);
      }
    }
  }

  // 2. 繪製左側雨量清單面板 (並會更新 hoveredPanelStationName)
  drawLeftPanel();

  // 3. 繪製右上角天氣大圖示面板
  drawWeatherStatus(isAnyStationRaining);

  // 4. 繪製降雨量顏色區分圖例面版
  drawColorLegend();

  // 5. 如果滑鼠在地圖圓點上，彈出資訊提示框
  if (hoveredStation) {
    drawTooltip(hoveredStation.x, hoveredStation.y, hoveredStation.name, hoveredStation.rain, hoveredStation.time);
  }
}

// 繪製左側所有站名雨量清單面板
function drawLeftPanel() {
  let panelW = 280;
  let panelH = height - 40;
  
  // 面板背景
  noStroke();
  fill(255, 255, 255, 240);
  rect(15, 20, panelW, panelH, 8);
  
  // 加上陰影效果
  let ctx = canvas.drawingContext;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
  ctx.shadowBlur = 8;
  
  // 面板標題
  textAlign(LEFT, TOP);
  fill(24, 43, 73);
  textSize(18);
  textStyle(BOLD);
  text("台北市即時雨量觀測", 30, 35);
  
  textSize(11);
  fill(120);
  textStyle(NORMAL);
  text("滑鼠移至站名可放大地圖錨點", 30, 60);
  
  stroke(220);
  strokeWeight(1);
  line(30, 80, 15 + panelW - 15, 80); // 分隔線

  // 渲染測站列表
  let startY = 95;
  let itemH = 26;
  textSize(13);
  
  for (let i = 0; i < rainData.length; i++) {
    let station = rainData[i];
    let name = station.stationName.trim();
    let rainVal = station.rain !== undefined ? station.rain : 0;
    let currentY = startY + i * itemH;

    // 如果超出了螢幕高度就不畫，避免穿出面板
    if (currentY > height - 40) break;

    // 偵測滑鼠是否懸停在這一列清單上
    if (mouseX > 20 && mouseX < 15 + panelW && mouseY > currentY - 4 && mouseY < currentY + itemH - 4) {
      hoveredPanelStationName = name; // 觸發全域變數，供地圖圓圈變大
      
      // 繪製高亮背景
      noStroke();
      fill(74, 105, 189, 40);
      rect(23, currentY - 4, panelW - 16, itemH - 2, 4);
      
      fill(74, 105, 189);
      textStyle(BOLD);
    } else {
      fill(60);
      textStyle(NORMAL);
    }

    // 繪製清單文字
    noStroke();
    textAlign(LEFT, TOP);
    text(name, 35, currentY);

    // 右側雨量數值與顏色區分
    textAlign(RIGHT, TOP);
    if (float(rainVal) > 10) {
      fill(230, 57, 70); // 大雨紅字
      text(rainVal.toFixed(1) + " mm 🌧️", 15 + panelW - 20, currentY);
    } else if (float(rainVal) > 0) {
      fill(12, 123, 220); // 輕雨藍字
      text(rainVal.toFixed(1) + " mm", 15 + panelW - 20, currentY);
    } else {
      fill(160); // 沒雨灰字
      text("0.0 mm", 15 + panelW - 20, currentY);
    }
  }
  // 還原陰影設定，避免影響後續繪製
  ctx.shadowBlur = 0;
}

// 繪製右上角大太陽或是下雨的效果面板
function drawWeatherStatus(isRaining) {
  let pW = 160;
  let pH = 65;
  let pX = width - pW - 20;
  let pY = 20;

  noStroke();
  fill(30, 41, 59, 230); // 深色質感背景
  rect(pX, pY, pW, pH, 8);

  textAlign(LEFT, CENTER);
  
  if (isRaining) {
    // 下雨效果
    textSize(28);
    text("🌧️", pX + 20, pY + pH/2);
    
    fill(255);
    textSize(16);
    textStyle(BOLD);
    text("目前有雨", pX + 65, pY + 23);
    fill(148, 163, 184);
    textSize(11);
    textStyle(NORMAL);
    text("出門請記得帶傘", pX + 65, pY + 44);
  } else {
    // 大太陽效果
    textSize(28);
    text("☀️", pX + 20, pY + pH/2);
    
    fill(255);
    textSize(16);
    textStyle(BOLD);
    text("全區晴朗", pX + 65, pY + 23);
    fill(253, 224, 71); // 亮黃色
    textSize(11);
    textStyle(NORMAL);
    text("目前無降雨狀況", pX + 65, pY + 44);
  }
}

// 繪製降雨量顏色區分對照面板 (圖例)
function drawColorLegend() {
  let pW = 160;
  let pH = 80;
  let pX = width - pW - 20;
  let pY = 100; // 放在天氣狀態面板下方

  noStroke();
  fill(255, 255, 255, 230);
  rect(pX, pY, pW, pH, 8);
  
  textAlign(LEFT, TOP);
  fill(50);
  textSize(12);
  textStyle(BOLD);
  text("降雨量顏色區分：", pX + 15, pY + 12);

  textStyle(NORMAL);
  textSize(11);
  
  // 大於 10mm 標示
  fill(230, 57, 70);
  ellipse(pX + 25, pY + 42, 12, 12);
  fill(60);
  text("> 10.0 mm (大雨)", pX + 42, pY + 36);

  // 其餘標示
  fill(255);
  stroke(74, 105, 189);
  strokeWeight(1.5);
  ellipse(pX + 25, pY + 62, 12, 12);
  noStroke();
  fill(60);
  text("≤ 10.0 mm (常態)", pX + 42, pY + 56);
}

// 地圖上的滑鼠懸停詳細框
function drawTooltip(x, y, name, rain, recTime) {
  let timeStr = recTime.length === 12 ? recTime.substring(8, 10) + ":" + recTime.substring(10, 12) : recTime;
  let boxW = 160;
  let boxH = 80;
  
  let tX = x + 15; let tY = y + 15;
  if (tX + boxW > width) tX = x - boxW - 15;
  if (tY + boxH > height) tY = y - boxH - 15;

  noStroke(); fill(15, 23, 42, 240);
  rect(tX, tY, boxW, boxH, 6);

  textAlign(LEFT, TOP);
  fill(255); textSize(14); textStyle(BOLD);
  text(name, tX + 12, tY + 12);
  
  textSize(12); textStyle(NORMAL);
  if (float(rain) > 10) fill(248, 113, 113); // 提示框內大雨亮紅字
  else if (float(rain) > 0) fill(56, 189, 248);
  else fill(200);
  text("即時雨量: " + rain + " mm", tX + 12, tY + 34);
  
  fill(148, 163, 184); textSize(10);
  text("觀測時間: " + timeStr, tX + 12, tY + 54);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}