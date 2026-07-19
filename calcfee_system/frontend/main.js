document.getElementById('calc-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const btn = document.getElementById('submit-btn');
  const loader = document.getElementById('btn-loader');
  const span = btn.querySelector('span');
  
  // Loading state
  span.style.display = 'none';
  loader.style.display = 'block';
  btn.disabled = true;

  const payload = {
    purchase_price: parseFloat(document.getElementById('purchase_price').value),
    length: parseFloat(document.getElementById('length').value),
    width: parseFloat(document.getElementById('width').value),
    height: parseFloat(document.getElementById('height').value),
    actual_weight: parseFloat(document.getElementById('actual_weight').value)
  };

  try {
    const res = await fetch('http://127.0.0.1:8000/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    if(!res.ok) throw new Error('API Request Failed');
    
    const data = await res.json();
    renderCommonDetails(data.common);
    renderResults(data.results);
  } catch (err) {
    alert('计算失败，请确保后端服务 (http://127.0.0.1:8000) 已启动。错误: ' + err.message);
  } finally {
    span.style.display = 'block';
    loader.style.display = 'none';
    btn.disabled = false;
  }
});

function renderCommonDetails(common) {
  if (!common) return;
  const panel = document.getElementById('common-details');
  panel.style.display = 'block';
  
  document.getElementById('val-6000').textContent = common.vol_6000.toFixed(3);
  document.getElementById('val-8000').textContent = common.vol_8000.toFixed(3);
  document.getElementById('val-sum-sides').textContent = common.sum_sides.toFixed(1);
  document.getElementById('val-max-side').textContent = common.max_side.toFixed(1);
  document.getElementById('val-declared').textContent = common.declared_value.toFixed(2);
  document.getElementById('val-tax').textContent = common.tax_commercial.toFixed(2);
}

function renderResults(results) {
  const list = document.getElementById('results-list');
  const summary = document.getElementById('stats-summary');
  const bestChannelEl = document.getElementById('best-channel');
  const bestMarginEl = document.getElementById('best-margin');
  
  list.innerHTML = '';
  
  const available = results.filter(r => r.status === '可用');
  
  if(available.length > 0) {
    summary.style.display = 'grid';
    // The backend already sorts by total_cost ascending
    const bestChannel = available[0];
    
    // Find highest margin
    const bestMarginChannel = [...available].sort((a,b) => b.profit_margin - a.profit_margin)[0];
    
    bestChannelEl.textContent = bestChannel.channel_name;
    bestMarginEl.textContent = bestMarginChannel.profit_margin.toFixed(2) + '%';
  } else {
    summary.style.display = 'none';
  }

  results.forEach((res, index) => {
    const isBestCost = res.status === '可用' && index === 0;
    const card = document.createElement('div');
    card.className = `channel-card ${res.status === '拒收' ? 'rejected' : ''}`;
    card.style.animationDelay = `${index * 0.1}s`;
    
    if(res.status === '拒收') {
      card.innerHTML = `
        <div class="channel-header">
          <div class="channel-name">${res.channel_name}</div>
          <div><span class="badge rejected">拒收</span></div>
        </div>
        <div class="channel-details" style="display:flex;align-items:center;">
          <div class="detail-item">
            <span class="detail-label">原因</span>
            <span class="detail-value" style="color:var(--danger)">${res.reject_reason}</span>
          </div>
        </div>
      `;
    } else {
      card.innerHTML = `
        <div class="channel-header">
          <div class="channel-name">${res.channel_name}</div>
          <div>
            <span class="badge available">可用</span>
            ${isBestCost ? '<span class="badge best">💎 最优成本</span>' : ''}
          </div>
        </div>
        <div class="channel-details">
          <div class="detail-item">
            <span class="detail-label">计费重 (kg)</span>
            <span class="detail-value">${res.billing_weight.toFixed(3)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">基础运费 (¥)</span>
            <span class="detail-value">${res.base_fee.toFixed(2)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">附加费 (¥)</span>
            <span class="detail-value">${res.surcharge.toFixed(2)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">商业件税费 (¥)</span>
            <span class="detail-value">${res.tax > 0 ? res.tax.toFixed(2) : '免税'}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">总运费 (¥)</span>
            <span class="detail-value highlight">${res.total_shipping_fee.toFixed(2)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">总成本合计 (¥)</span>
            <span class="detail-value">${res.total_cost.toFixed(2)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">计划利润 (¥)</span>
            <span class="detail-value">${res.planned_profit.toFixed(2)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">建议日元售价</span>
            <span class="detail-value">¥${res.suggested_price_jpy.toFixed(0)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">扣完税回款 (日元)</span>
            <span class="detail-value">¥${res.after_tax_price.toFixed(0)}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">反推净利润率</span>
            <span class="detail-value highlight">${res.profit_margin.toFixed(2)}%</span>
          </div>
        </div>
      `;
    }
    
    list.appendChild(card);
  });
}
