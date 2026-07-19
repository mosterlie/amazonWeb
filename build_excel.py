import openpyxl
import json
import re
import time

print("Loading original excel templates...")
wb_tmpl = openpyxl.load_workbook('/Users/gx/Desktop/amazon/pro/运费/巨富挂件计价表0505（采购用)1.2.xlsx', data_only=False)
ws_tmpl = wb_tmpl.active

headers = []
for r in range(1, 4):
    headers.append([ws_tmpl.cell(row=r, column=c).value for c in range(1, 37)])

formulas = []
for c in range(1, 37):
    formulas.append(ws_tmpl.cell(row=4, column=c).value)

print("Formatting formulas...")
def format_formula(f_str, row_idx):
    if not f_str or not isinstance(f_str, str) or not f_str.startswith('='):
        return f_str
    # Replace any letter followed by 4 with letter followed by row_idx
    return re.sub(r'([A-Z]+)4\b', rf'\g<1>{row_idx}', f_str)

print("Loading JSON data...")
with open('/tmp/100k_inputs.json', 'r') as f:
    data = json.load(f)

print("Writing to new excel using write_only...")
wb_out = openpyxl.Workbook(write_only=True)
ws_out = wb_out.create_sheet("测试结果")

# Write headers
for h in headers:
    ws_out.append(h + [
        'Web 顺丰', '比对顺丰', 
        'Web 日川普货', '比对日川普货', 
        'Web 日川带电', '比对日川带电', 
        'Web 日川商业', '比对日川商业', 
        'Web 初岛', '比对初岛', 
        'Web 邮政', '比对邮政',
        'Web 总成本', '比对总成本',
        'Web 售价', '比对售价'
    ])

start_time = time.time()
print("Appending 100k rows...")
for i, item in enumerate(data):
    row_idx = i + 4
    
    # Map item to Excel columns (1-indexed matching)
    # A=1: null
    # B=2: purchasePrice
    # C=3: length
    # D=4: width
    # E=5: height
    # F=6: actualWeight
    
    row_data = []
    for c_idx in range(1, 37):
        if c_idx == 2:
            row_data.append(item['purchasePrice'])
        elif c_idx == 3:
            row_data.append(item['length'])
        elif c_idx == 4:
            row_data.append(item['width'])
        elif c_idx == 5:
            row_data.append(item['height'])
        elif c_idx == 6:
            row_data.append(item['actualWeight'])
        else:
            val = formulas[c_idx - 1]
            if val is not None and isinstance(val, str) and val.startswith('='):
                row_data.append(format_formula(val, row_idx))
            else:
                if c_idx == 26: # constant 233
                    row_data.append(233)
                elif c_idx == 27: # constant 23
                    row_data.append(23)
                elif c_idx == 30: # constant 1
                    row_data.append(1)
                elif c_idx == 32: # constant 26
                    row_data.append(26)
                else:
                    row_data.append(val)
                    
    # Append Web results
    # O4: 顺丰 (Col 15)
    # Q4: 日川 (Col 17)
    # U4: 初岛 (Col 21)
    # V4: 邮政 (Col 22)
    # We add formulas: =IF(O4=Web,"一致","差异") etc. (Careful with floating point diffs)
    
    web_sf = item['web_sf']
    web_ri = item['web_ri']
    web_ri_elec = item.get('web_ri_elec', '拒收')
    web_ri_biz = item.get('web_ri_biz', '拒收')
    web_chudao = item['web_chudao']
    web_post = item['web_post']
    web_total = item.get('web_total', 0)
    web_sell = item.get('web_sell', 0)
    
    # helper for formula
    def get_cmp(excel_col, web_val_col):
        web_val = f'{web_val_col}{row_idx}'
        excel_val = f'{excel_col}{row_idx}'
        return f'=IF({excel_val}={web_val}, "✅ 一致", IF(AND(ISNUMBER({excel_val}), ISNUMBER({web_val}), ABS({excel_val}-{web_val})<=0.5), "✅ 一致", "❌ 差异"))'

    row_data.append(web_sf)
    row_data.append(get_cmp('O', 'AK')) # O is 顺丰, AK is web_sf
    
    row_data.append(web_ri)
    row_data.append(get_cmp('Q', 'AM')) # Q is 日川普货, AM is web_ri
    
    row_data.append(web_ri_elec)
    row_data.append(get_cmp('R', 'AO')) # R is 日川带电, AO is web_ri_elec
    
    row_data.append(web_ri_biz)
    row_data.append(get_cmp('S', 'AQ')) # S is 日川大包商业件, AQ is web_ri_biz
    
    row_data.append(web_chudao)
    row_data.append(get_cmp('U', 'AS')) # U is 初岛黑猫, AS is web_chudao
    
    row_data.append(web_post)
    row_data.append(get_cmp('V', 'AU')) # V is 航空邮政, AU is web_post
    
    row_data.append(web_total)
    row_data.append(get_cmp('AB', 'AW')) # AB is 合计总成本, AW is web_total
    
    row_data.append(web_sell)
    row_data.append(get_cmp('AE', 'AY')) # AE is 扣完税产品售价, AY is web_sell

    ws_out.append(row_data)

print(f"Rows appended in {time.time() - start_time:.2f} seconds.")
print("Saving workbook to /Users/gx/Desktop/amazon/pro/运费/10W_Test_Report.xlsx...")
wb_out.save('/Users/gx/Desktop/amazon/pro/运费/10W_Test_Report.xlsx')
print("Workbook saved successfully!")
