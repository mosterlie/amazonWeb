import { calculateItem } from './src/utils/Calculator';
import * as fs from 'fs';

const config = {
  taxRateUi: 17,
  exchangeRate: 23,
  priceCoefficient: 26,
};

const cases = [
  { id: 'case1', sku: '常规轻小件', purchasePrice: 30, length: 10, width: 10, height: 10, actualWeight: 2, profitCoefficient: 0.9, excel: {
    sf: 49.6, ri: 52, ri_elec: 65, ri_biz: 180, chudao: 54, post: 43.14, total: 42, sell: 2074.8, profit: '43.9%'
  }},
  { id: 'case2', sku: '抛货超大件', purchasePrice: 800, length: 73, width: 73, height: 78, actualWeight: 11, profitCoefficient: 1, excel: {
    sf: '拒收', ri: 834, ri_elec: 1040, ri_biz: 802.73, chudao: '拒收', post: 237.27, total: 1033, sell: 53716, profit: '46.7%'
  }},
  { id: 'case3', sku: '极端超重件', purchasePrice: 800, length: 50, width: 50, height: 5, actualWeight: 1000, profitCoefficient: 1, excel: {
    sf: '拒收', ri: '不适用/拒收', ri_elec: '不适用/拒收', ri_biz: '拒收', chudao: '拒收', post: 21570, total: 900, sell: 46800, profit: '46.7%'
  }},
];

let md = `# 全量参数对比结果\n\n`;

cases.forEach((c) => {
  const result = calculateItem(c as any, config);
  
  md += `## 测试用例: ${c.sku}\n`;
  md += `**输入参数**: 采购价: ${c.purchasePrice}, 长x宽x高: ${c.length}x${c.width}x${c.height}, 实重: ${c.actualWeight}kg, 利润系数: ${c.profitCoefficient}\n\n`;
  md += `| 计算参数/渠道 | Excel 原表计算值 | Web 端计算值 | 比对结果 |\n`;
  md += `| :--- | :--- | :--- | :--- |\n`;
  
  const getCost = (name: string) => {
    const f = result.freights.find(x => x.channelName === name);
    return f ? f.cost : '-';
  };
  
  const cmp = (name: string, excel: any, web: any) => {
    let match = false;
    if (excel === web) match = true;
    else if (typeof excel === 'number' && typeof web === 'number' && Math.abs(excel - web) < 0.2) match = true;
    else if (String(excel).includes('拒收') && String(web).includes('拒收')) match = true;
    
    return `| ${name} | ${excel} | ${web} | ${match ? '✅ 一致' : '❌ 差异'} |\n`;
  };
  
  md += cmp('顺丰小包', c.excel.sf, getCost('顺丰小包'));
  md += cmp('日川普货', c.excel.ri, getCost('日川普货'));
  md += cmp('日川带电', c.excel.ri_elec, getCost('日川带电'));
  md += cmp('日川大包', c.excel.ri_biz, getCost('日川大包'));
  md += cmp('初岛黑猫', c.excel.chudao, getCost('初岛黑猫'));
  md += cmp('航空邮政', c.excel.post, getCost('航空邮政'));
  
  md += cmp('最优运费', c.excel.post, result.optimalFreight?.cost);
  md += cmp('总成本(¥)', c.excel.total, result.totalCostRMB);
  md += cmp('产品售价(円)', c.excel.sell, result.sellingPriceJPY);
  md += cmp('利润率', c.excel.profit, (result.profitMargin! * 100).toFixed(1) + '%');
  
  md += `\n`;
});

fs.writeFileSync('compare_output.md', md);
