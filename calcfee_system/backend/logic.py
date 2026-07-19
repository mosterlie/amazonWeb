import math
import schemas
from schemas import ProductInput, ChannelResult
from typing import Dict

def ceil_to_0_5(val: float) -> float:
    return math.ceil(val * 2) / 2.0

def calculate_logistics(item: ProductInput, params: Dict[str, float]) -> list[ChannelResult]:
    results = []
    
    L, W, H = item.length, item.width, item.height
    weight = item.actual_weight
    purchase_price = item.purchase_price
    
    vol_6000 = math.ceil((L * W * H / 6000) * 1000) / 1000.0
    vol_8000 = math.ceil((L * W * H / 8000) * 1000) / 1000.0
    sum_sides = L + W + H
    max_side = max(L, W, H)

    # 声明金额和商业税金预计算
    declared_value = weight * 3 * params.get("exchange_rate_usd_rmb", 7.19)
    tax_commercial = declared_value * params.get("japan_tax_rate", 0.1) + params.get("commercial_clearance_fee", 50.0)

    # 利润反推逻辑
    def calc_profit(total_shipping: float, is_commercial: bool = False) -> tuple:
        final_tax = tax_commercial if is_commercial else 0.0
        total_cost = purchase_price + total_shipping + final_tax
        planned_profit = total_cost
        suggested_price_jpy = (total_cost + planned_profit) * params.get("jpy_conversion_factor", 26.0)
        after_tax_price = suggested_price_jpy - (suggested_price_jpy * params.get("tax_deduction_rate", 0.17))
        if after_tax_price > 0:
            margin = 1 - (total_cost * params.get("profit_margin_factor", 22.0)) / after_tax_price
        else:
            margin = 0
        return total_cost, planned_profit, suggested_price_jpy, after_tax_price, margin * 100, final_tax

    # 1. 川日计费重 & 普货小包
    if sum_sides > 960:
        results.append(ChannelResult(channel_name="普货小包 (川日)", status="拒收", reject_reason="三边和大于960"))
    else:
        if sum_sides < 100:
            cw_chuanri = weight
        elif weight > vol_6000:
            cw_chuanri = weight
        else:
            cw_chuanri = (weight + vol_6000) / 2
        cw_chuanri = ceil_to_0_5(cw_chuanri)
        
        # 简单阶梯计费Mock
        if cw_chuanri <= 2:
            base_fee = cw_chuanri * 40 + 15
        elif cw_chuanri <= 5:
            base_fee = cw_chuanri * 38 + 15
        else:
            base_fee = cw_chuanri * 35 + 15
        
        surcharge = 0
        if sum_sides > 159:
            surcharge = 80 # mock
            
        total_ship = base_fee + surcharge
        cost, planned_profit, jpy, after_tax, margin, tax = calc_profit(total_ship)
        results.append(ChannelResult(
            channel_name="普货小包 (川日)", status="可用", billing_weight=cw_chuanri, base_fee=base_fee,
            surcharge=surcharge, tax=tax, total_shipping_fee=total_ship, total_cost=cost,
            planned_profit=planned_profit, suggested_price_jpy=jpy, after_tax_price=after_tax, profit_margin=margin
        ))

    # 2. 顺丰小包
    if max_side > 120 or sum_sides > 160:
        results.append(ChannelResult(channel_name="顺丰小包", status="拒收", reject_reason="单边>120或三边和>160"))
    else:
        cw_sf = max(weight, vol_8000)
        base_fee = (cw_sf * 45 + 10) * 0.8 # mock
        total_ship = base_fee
        cost, planned_profit, jpy, after_tax, margin, tax = calc_profit(total_ship)
        results.append(ChannelResult(
            channel_name="顺丰小包", status="可用", billing_weight=cw_sf, base_fee=base_fee,
            tax=tax, total_shipping_fee=total_ship, total_cost=cost,
            planned_profit=planned_profit, suggested_price_jpy=jpy, after_tax_price=after_tax, profit_margin=margin
        ))

    # 3. 顺丰国际大件
    cw_sf_big = max(weight, vol_6000)
    if cw_sf_big < 100:
        base_fee = max(20, cw_sf_big) * 15
    elif cw_sf_big <= 500:
        base_fee = cw_sf_big * 14
    else:
        base_fee = cw_sf_big * 13
    total_ship = base_fee
    cost, planned_profit, jpy, after_tax, margin, tax = calc_profit(total_ship, is_commercial=True)
    results.append(ChannelResult(
        channel_name="顺丰国际大件", status="可用", billing_weight=cw_sf_big, base_fee=base_fee,
        tax=tax, total_shipping_fee=total_ship, total_cost=cost,
        planned_profit=planned_profit, suggested_price_jpy=jpy, after_tax_price=after_tax, profit_margin=margin
    ))

    # 4. 初岛黑猫
    if sum_sides > 159:
        results.append(ChannelResult(channel_name="初岛黑猫", status="拒收", reject_reason="三边和>159"))
    else:
        if cw_sf_big <= 120:
            cw_chudao_heimao = weight
        else:
            cw_chudao_heimao = (weight + vol_6000) / 2
        
        base_fee = ceil_to_0_5(cw_chudao_heimao) * 36 + 18
        total_ship = base_fee
        cost, planned_profit, jpy, after_tax, margin, tax = calc_profit(total_ship)
        results.append(ChannelResult(
            channel_name="初岛黑猫", status="可用", billing_weight=cw_chudao_heimao, base_fee=base_fee,
            tax=tax, total_shipping_fee=total_ship, total_cost=cost,
            planned_profit=planned_profit, suggested_price_jpy=jpy, after_tax_price=after_tax, profit_margin=margin
        ))
        
    return schemas.CalculateResponse(
        common=schemas.CommonDetails(
            vol_6000=vol_6000,
            vol_8000=vol_8000,
            sum_sides=sum_sides,
            max_side=max_side,
            declared_value=declared_value,
            tax_commercial=tax_commercial
        ),
        results=results
    )
