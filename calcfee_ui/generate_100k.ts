import { calculateItem } from './src/utils/Calculator';
import * as fs from 'fs';

const config = {
  taxRateUi: 17,
  exchangeRate: 23,
  priceCoefficient: 26,
};

const count = 100000;
const results: any[] = [];

console.log('Generating 100k cases...');
for (let i = 0; i < count; i++) {
  // Generate random data
  // Length, width, height: 1 to 150 cm
  const l = Math.floor(Math.random() * 150) + 1;
  const w = Math.floor(Math.random() * 150) + 1;
  const h = Math.floor(Math.random() * 150) + 1;
  // Weight: 0.1 to 50 kg
  const wt = parseFloat((Math.random() * 49.9 + 0.1).toFixed(2));
  // Purchase price: 10 to 2000
  const price = Math.floor(Math.random() * 1990) + 10;
  
  const item = {
    id: `item_${i}`,
    sku: `Random_${i}`,
    purchasePrice: price,
    length: l,
    width: w,
    height: h,
    actualWeight: wt,
    profitCoefficient: 1, // Fixed to 1 for simplicity, matching row 4
  };
  
  const res = calculateItem(item as any, config);
  
  results.push({
    ...item,
    web_sf: res.freights.find(f => f.channelName === '顺丰小包')?.cost || '拒收',
    web_ri: res.freights.find(f => f.channelName === '日川普货')?.cost || '拒收',
    web_ri_elec: res.freights.find(f => f.channelName === '日川带电')?.cost || '拒收',
    web_ri_biz: res.freights.find(f => f.channelName === '日川大包')?.cost || '拒收',
    web_chudao: res.freights.find(f => f.channelName === '初岛黑猫')?.cost || '拒收',
    web_post: res.freights.find(f => f.channelName === '航空邮政')?.cost || '拒收',
    web_total: res.totalCostRMB,
    web_sell: res.sellingPriceJPY,
    web_optimal: res.optimalFreight?.cost || '无',
  });
}

fs.writeFileSync('/tmp/100k_inputs.json', JSON.stringify(results));
console.log('Finished generating JSON.');
