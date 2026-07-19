export interface GlobalConfig {
  taxRate: number; // e.g. 0.17 inside calculator, but UI might pass 0.17 directly. Let's assume UI passes 0.17.
  exchangeRate: number; // e.g. 23
  priceCoefficient: number; // e.g. 26
}

export interface ItemData {
  id: string;
  sku: string;
  purchasePrice: number | null;
  length: number | null;
  width: number | null;
  height: number | null;
  actualWeight: number | null; // in kg
  profitCoefficient: number | null; // default 1
  manualFreightCost?: number | null;
  manualFreightChannel?: string | null;
  isSample?: boolean; // 标识是否为不可编辑的示例行
}

export interface FreightResult {
  channelName: string;
  cost: number | '拒收' | '不适用' | '询问' | '询价';
  chargeWeight?: number | '拒收' | null;
}

export interface LogGroup {
  title: string;
  logs: string[];
}

export interface CalculatedItem extends ItemData {
  isComplete: boolean; 
  
  sumOfSides: number;
  volWeight6000: number;
  volWeight8000: number;
  
  freights: FreightResult[];
  optimalFreight: FreightResult | null;
  selectedFreight: FreightResult | null;

  totalCostRMB: number;
  plannedProfit: number;
  sellingPriceJPY: number;
  taxDeductedPrice: number;
  costJPY: number;
  profitMargin: number;

  logGroups: LogGroup[]; 
}

const roundUp = (val: number, decimals: number) => {
  const factor = Math.pow(10, decimals);
  return Math.ceil(val * factor) / factor;
};

const roundTo2 = (val: number) => {
  return Math.round(val * 100) / 100;
};

export const calculateItem = (item: ItemData, config: GlobalConfig): CalculatedItem => {
  const logGroups: LogGroup[] = [];
  
  const isComplete = 
    item.purchasePrice !== null && 
    item.length !== null && 
    item.width !== null && 
    item.height !== null && 
    item.actualWeight !== null && 
    item.profitCoefficient !== null;

  const purchasePrice = item.purchasePrice || 0;
  const length = item.length || 0;
  const width = item.width || 0;
  const height = item.height || 0;
  const actWt = item.actualWeight || 0;
  const profitCoefficient = item.profitCoefficient || 1;

  const sumOfSides = length + width + height;
  const volWt6000 = roundUp((length * width * height) / 6000, 3);
  const volWt8000 = roundUp((length * width * height) / 8000, 3);
  const maxSide = Math.max(length, width, height);
  const minSide = Math.min(length, width, height);
  const midSide = sumOfSides - maxSide - minSide;

  if (isComplete) {
      logGroups.push({
        title: '基础物理属性与泡重推导',
        logs: [
          `输入参数: 实重=${actWt}kg, 长=${length}cm, 宽=${width}cm, 高=${height}cm`,
          `三边和: ${length} + ${width} + ${height} = ${sumOfSides}cm`,
          `最长边: ${maxSide}cm`,
          `6000泡重: ${length} * ${width} * ${height} / 6000 = ${volWt6000}kg`,
          `8000泡重: ${length} * ${width} * ${height} / 8000 = ${volWt8000}kg`
        ]
      });
  }

  let cwRiChuan: number | '拒收' = '拒收';
  if (sumOfSides <= 960) {
    if (sumOfSides < 100) cwRiChuan = actWt;
    else if (actWt > volWt6000) cwRiChuan = actWt;
    else cwRiChuan = (actWt + volWt6000) / 2;
    cwRiChuan = Math.ceil(cwRiChuan / 0.5) * 0.5;
  }

  let cwChuDao: number = 0;
  if (sumOfSides <= 140) cwChuDao = actWt;
  else if (sumOfSides <= 160) cwChuDao = (actWt + volWt6000) / 2;
  else cwChuDao = Math.max(actWt, volWt6000);

  let cwSFLarge: number | '拒收' = '拒收';
  if (!(maxSide > 200 || (midSide > 80 && minSide > 80) || (midSide > 70 && minSide > 70))) {
      cwSFLarge = roundUp(Math.max(actWt, volWt6000), 3);
  }

  let cwHeimao: number | '拒收' = '拒收';
  if (sumOfSides <= 159) {
    if (cwSFLarge !== '拒收' && cwSFLarge <= 120) cwHeimao = actWt;
    else cwHeimao = (actWt + volWt6000) / 2;
  }

  let cwSFSmall: number | '拒收' = '拒收';
  if (!(length > 120 || width > 120 || height > 120 || sumOfSides > 160)) {
    cwSFSmall = roundUp(Math.max(actWt, volWt8000), 3);
  }

  const freights: FreightResult[] = [];

  let costSFSmall: FreightResult['cost'] = '拒收';
  let sfSmallLogs: string[] = [];
  if (cwSFSmall !== '拒收' && cwSFSmall > 0 && cwSFSmall <= 30) {
    let base = 0;
    const steps = Math.ceil(cwSFSmall / 0.5);
    if (cwSFSmall <= 2) base = 38 + (steps - 1) * 8;
    else if (cwSFSmall <= 5) base = 40 + (steps - 1) * 9;
    else if (cwSFSmall <= 10) base = 41 + (steps - 1) * 11;
    else base = 42 + (steps - 1) * 12;
    costSFSmall = roundUp(base * 0.8, 3);
    sfSmallLogs = [
      `计费重: 取实重与8000泡重的大者 = ${cwSFSmall}kg`,
      `续重阶梯(0.5kg/档): ${steps} 档`,
      `原价基数: ¥${base}`,
      `最终运费 (原价*0.8): ¥${costSFSmall}`
    ];
  } else {
    sfSmallLogs = [`因尺寸或重量超限，渠道拒收。`];
  }
  freights.push({ channelName: '顺丰小包', cost: costSFSmall, chargeWeight: cwSFSmall });
  if (isComplete) logGroups.push({ title: `[运费计算] 顺丰小包 (计费重: ${cwSFSmall})`, logs: sfSmallLogs });

  let costSFLarge: FreightResult['cost'] = '拒收';
  let sfLargeLogs: string[] = [];
  if (cwSFLarge !== '拒收') {
    if (cwSFLarge < 100) costSFLarge = Math.max(cwSFLarge, 20) * 15;
    else if (cwSFLarge < 500) costSFLarge = cwSFLarge * 14;
    else if (cwSFLarge < 1000) costSFLarge = cwSFLarge * 13;
    else costSFLarge = '询价';
    sfLargeLogs = [
      `计费重: 取实重与6000泡重的大者 = ${cwSFLarge}kg`,
      `匹配单价档位推算运费 = ¥${costSFLarge}`
    ];
  } else {
    sfLargeLogs = [`由于三边尺寸限制，渠道拒收。`];
  }
  freights.push({ channelName: '顺丰大件', cost: costSFLarge, chargeWeight: cwSFLarge });
  if (isComplete) logGroups.push({ title: `[运费计算] 顺丰国际大件 (计费重: ${cwSFLarge})`, logs: sfLargeLogs });

  let costPuHuo: FreightResult['cost'] = '拒收';
  let puHuoLogs: string[] = [];
  if (cwRiChuan !== '拒收') {
    if (actWt > 912.5) costPuHuo = '不适用';
    else {
      let base = 0;
      const steps = Math.ceil(cwRiChuan / 0.5);
      if (cwRiChuan <= 2) base = 32 + 6.5 * (steps - 1);
      else if (cwRiChuan <= 5) base = 33 + 7 * (steps - 1);
      else base = 34 + 7.5 * (steps - 1);
      
      let extra = 0;
      if (sumOfSides > 239) extra = 260;
      else if (sumOfSides > 220) extra = 200;
      else if (sumOfSides > 200) extra = 150;
      else if (sumOfSides > 179) extra = 100;
      else if (sumOfSides > 159) extra = 80;
      
      costPuHuo = Math.ceil(base + extra);
      puHuoLogs = [
        `计费重: ${cwRiChuan}kg`,
        `基础运费: ¥${base}`,
        `尺寸超限附加费 (三边和=${sumOfSides}cm): ¥${extra}`,
        `总计: ¥${costPuHuo}`
      ];
    }
  } else {
    puHuoLogs = [`因尺寸或重量超限，渠道拒收。`];
  }
  freights.push({ channelName: '日川普货', cost: costPuHuo, chargeWeight: cwRiChuan });
  if (isComplete) logGroups.push({ title: `[运费计算] 日川普货小包 (计费重: ${cwRiChuan})`, logs: puHuoLogs });

  let costDaiDian: FreightResult['cost'] = '拒收';
  let daiDianLogs: string[] = [];
  if (cwRiChuan !== '拒收') {
    if (actWt > 912.5) costDaiDian = '不适用';
    else {
      let base = 0;
      const steps = Math.ceil(cwRiChuan / 0.5);
      if (cwRiChuan <= 2) base = 38 + 9 * (steps - 1);
      else if (cwRiChuan <= 5) base = 39 + 9.5 * (steps - 1);
      else base = 40 + 10 * (steps - 1);
      
      let extra = 0;
      if (sumOfSides > 240) extra = 260;
      else if (sumOfSides > 220) extra = 200;
      else if (sumOfSides > 200) extra = 150;
      else if (sumOfSides > 180) extra = 100;
      else if (sumOfSides > 159) extra = 80;
      
      costDaiDian = Math.ceil(base + extra);
      daiDianLogs = [
        `计费重: ${cwRiChuan}kg`,
        `基础运费: ¥${base}`,
        `尺寸超限附加费 (三边和=${sumOfSides}cm): ¥${extra}`,
        `总计: ¥${costDaiDian}`
      ];
    }
  } else {
    daiDianLogs = [`因尺寸或重量超限，渠道拒收。`];
  }
  freights.push({ channelName: '日川带电', cost: costDaiDian, chargeWeight: cwRiChuan });
  if (isComplete) logGroups.push({ title: `[运费计算] 日川带电小包 (计费重: ${cwRiChuan})`, logs: daiDianLogs });

  let costRiChuanBig: FreightResult['cost'] = '拒收';
  let rcBigLogs: string[] = [];
  if (!(cwRiChuan !== '拒收' && cwRiChuan > 900) && maxSide <= 305 && width <= 175 && height <= 155 && cwRiChuan !== '拒收') {
      let base = 0;
      if (cwRiChuan <= 10) base = 180;
      else if (cwRiChuan <= 20) base = cwRiChuan * 19;
      else base = cwRiChuan * 18;
      
      let extra = 0;
      if (maxSide > 160) extra = 100;
      else if (maxSide > 159) extra = 200; 

      let tax = 0;
      let taxStr = ``;
      if (actWt > 10) {
          const w = Math.round(actWt * 3 * 7.19 * 100) / 100;
          tax = w * 0.1 + 50;
          taxStr = `申报金额 = ${actWt}*3*7.19 = ¥${w}, 商业件税金 = ${w}*10%+50 = ¥${tax}`;
      } else {
          taxStr = `实重<=10kg，无需商业件税金`;
      }
      costRiChuanBig = Math.round(base + extra) + tax;
      rcBigLogs = [
        `计费重: ${cwRiChuan}kg`,
        `基础运费: ¥${base}`,
        `附加费: ¥${extra}`,
        taxStr,
        `总计: ¥${costRiChuanBig}`
      ];
  } else {
      rcBigLogs = [`因尺寸或重量超限，渠道拒收。`];
  }
  freights.push({ channelName: '日川大包', cost: costRiChuanBig, chargeWeight: cwRiChuan });
  if (isComplete) logGroups.push({ title: `[运费计算] 川日大包/商业件 (计费重: ${cwRiChuan})`, logs: rcBigLogs });

  let costYiwu: FreightResult['cost'] = '拒收';
  let yiwuLogs: string[] = [];
  if (!(actWt > 912.5 || maxSide > 9100 || sumOfSides > 9160)) {
      let base = 0;
      const steps = Math.ceil(cwChuDao / 0.5);
      if (cwChuDao <= 2) base = 34 + 6 * (steps - 1);
      else if (cwChuDao <= 5) base = 35 + 7.5 * (steps - 1);
      else if (cwChuDao <= 10) base = 36 + 8 * (steps - 1);
      else base = 36 + 9 * (steps - 1);

      const extra1 = maxSide > 99 ? 35 : 0;
      let extra2 = 0;
      if (sumOfSides > 199) extra2 = 120;
      else if (sumOfSides > 159) extra2 = 80;
      
      const extraMax = Math.max(extra1, extra2);
      costYiwu = Math.ceil(base + extraMax);
      yiwuLogs = [
        `计费重: ${cwChuDao}kg`,
        `基础运费: ¥${base}`,
        `附加费取大值: Max(超长附加费¥${extra1}, 超附加费¥${extra2}) = ¥${extraMax}`,
        `总计: ¥${costYiwu}`
      ];
  }
  freights.push({ channelName: '义乌小包', cost: costYiwu, chargeWeight: cwChuDao });
  if (isComplete) logGroups.push({ title: `[运费计算] 义乌小包 (计费重: ${cwChuDao})`, logs: yiwuLogs });

  let costHeimao: FreightResult['cost'] = '拒收';
  let heimaoLogs: string[] = [];
  if (cwHeimao !== '拒收' && actWt <= 912.5 && maxSide <= 160 && sumOfSides <= 160) {
      const steps = Math.ceil(cwHeimao / 0.5);
      if (cwHeimao <= 2) costHeimao = 36 + 6 * (steps - 1);
      else if (cwHeimao <= 5) costHeimao = 37 + 7 * (steps - 1);
      else if (cwHeimao <= 10) costHeimao = 38 + 8 * (steps - 1);
      else costHeimao = 39 + 10 * (steps - 1);
      costHeimao = Math.ceil(costHeimao);
      heimaoLogs = [
        `计费重: ${cwHeimao}kg`,
        `总运费: ¥${costHeimao}`
      ];
  } else {
    heimaoLogs = [`因尺寸或重量超限，渠道拒收。`];
  }
  freights.push({ channelName: '初岛黑猫', cost: costHeimao, chargeWeight: cwHeimao });
  if (isComplete) logGroups.push({ title: `[运费计算] 初岛黑猫 (计费重: ${cwHeimao})`, logs: heimaoLogs });

  let costHangKong: FreightResult['cost'] = '拒收';
  let hkLogs: string[] = [];
  if (maxSide <= 305) {
      if (length > 305 || width > 175 || height > 155) {
          costHangKong = '询问';
          hkLogs = [`部分尺寸过大，需要询问人工。`];
      } else {
          const wtCeil = Math.ceil(actWt);
          let base = (124.2 + (wtCeil - 1) * 29.6) * 0.9 + 8;
          if (maxSide > 159) base += 200;
          costHangKong = roundUp(base, 2);
          hkLogs = [
            `按重量计算基准价 = ¥${base.toFixed(2)}`,
            `最终运费 = ¥${costHangKong}`
          ];
      }
  } else {
      hkLogs = [`因尺寸或重量超限，渠道拒收。`];
  }
  freights.push({ channelName: '航空邮政', cost: costHangKong, chargeWeight: actWt });
  if (isComplete) logGroups.push({ title: `[运费计算] 航空邮政大包 (实重: ${actWt})`, logs: hkLogs });

  // 四舍五入保留2位小数所有运费结果
  freights.forEach(f => {
    if (typeof f.cost === 'number') {
      f.cost = roundTo2(f.cost);
    }
  });

  let optimalFreight: FreightResult | null = null;
  for (const f of freights) {
      if (typeof f.cost === 'number') {
          if (!optimalFreight || typeof optimalFreight.cost !== 'number' || f.cost < optimalFreight.cost) {
              optimalFreight = f;
          }
      }
  }

  let selectedFreight: FreightResult | null = optimalFreight;
  
  if (item.manualFreightChannel && item.manualFreightCost !== undefined && item.manualFreightCost !== null) {
      const matchingFreight = freights.find(f => f.channelName === item.manualFreightChannel);
      if (matchingFreight && typeof matchingFreight.cost === 'number') {
        selectedFreight = {
            channelName: item.manualFreightChannel,
            cost: matchingFreight.cost, 
        };
      }
  }

  const z = typeof selectedFreight?.cost === 'number' ? selectedFreight.cost : 0;
  const ab = roundTo2(purchasePrice + z);
  const ac = roundTo2(ab * profitCoefficient);
  const ae = roundTo2((ab + ac) * config.priceCoefficient);
  const ag = roundTo2(ae - (ae * config.taxRate));
  const ai = roundTo2(ab * config.exchangeRate);
  
  let ah = 0;
  let aj = 0;
  if (ag > 0) {
      ah = 1 - (ai / ag);
      aj = ai / ag;
  }

  if (isComplete) {
      logGroups.push({
        title: '最终利润测算结果 (人民币与日元转化)',
        logs: [
          `【采用渠道】: ${selectedFreight ? selectedFreight.channelName : '无'} (¥${z})`,
          `【总成本 (采购价+运费)】: ¥${purchasePrice} + ¥${z} = ¥${ab.toFixed(2)}`,
          `【计划利润 (总成本*利润系数)】: ¥${ab.toFixed(2)} * ${profitCoefficient} = ¥${ac.toFixed(2)}`,
          `【产品售价 (日元円)】: (¥${ab.toFixed(2)} + ¥${ac.toFixed(2)}) * 售价系数${config.priceCoefficient} = 円${ae.toFixed(2)}`,
          `【扣完税 (日元円)】: 円${ae.toFixed(2)} * (1 - 税率${config.taxRate * 100}%) = 円${ag.toFixed(2)}`,
          `【成本 (日元円)】: ¥${ab.toFixed(2)} * 汇率${config.exchangeRate} = 円${ai.toFixed(2)}`,
          `【实际利润率】: 1 - (成本円${ai.toFixed(2)} / 扣完税円${ag.toFixed(2)}) = ${(ah * 100).toFixed(2)}%`
        ]
      });
  }

  return {
      ...item,
      isComplete,
      sumOfSides,
      volWeight6000: volWt6000,
      volWeight8000: volWt8000,
      freights,
      optimalFreight,
      selectedFreight,
      totalCostRMB: ab,
      plannedProfit: ac,
      sellingPriceJPY: ae,
      taxDeductedPrice: ag,
      costJPY: ai,
      profitMargin: ah,
      logGroups
  };
};
