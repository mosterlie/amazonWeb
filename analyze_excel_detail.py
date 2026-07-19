import openpyxl
from openpyxl.utils import get_column_letter
import json

def analyze_excel(file_path):
    """详细分析Excel文件的每个sheet：前10行数据 + 所有公式"""
    # 以公式模式打开（不计算值）
    wb = openpyxl.load_workbook(file_path, data_only=False)
    # 以值模式打开（获取计算结果）
    wb_val = openpyxl.load_workbook(file_path, data_only=True)

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        ws_val = wb_val[sheet_name]
        max_col = ws.max_column
        max_row = ws.max_row

        print("=" * 120)
        print(f"Sheet: 【{sheet_name}】  行数={max_row}  列数={max_col}")
        print("=" * 120)

        # 1. 打印前10行的数据（包含公式和值）
        print("\n### 前10行数据 ###")
        display_rows = min(10, max_row)
        
        # 先打印列头映射
        print("\n列号映射:")
        for c in range(1, max_col + 1):
            letter = get_column_letter(c)
            header_val = ws.cell(row=1, column=c).value
            if header_val:
                print(f"  {letter}({c}): {str(header_val).replace(chr(10), ' ')}")
        
        print()
        for r in range(1, display_rows + 1):
            print(f"--- Row {r} ---")
            for c in range(1, max_col + 1):
                cell = ws.cell(row=r, column=c)
                cell_val = ws_val.cell(row=r, column=c)
                letter = get_column_letter(c)
                
                val = cell.value
                computed = cell_val.value
                
                if val is None and computed is None:
                    continue
                
                if isinstance(val, str) and val.startswith('='):
                    print(f"  {letter}{r}: 公式={val}  |  计算值={computed}")
                else:
                    display = str(val).replace('\n', ' ') if val is not None else str(computed)
                    print(f"  {letter}{r}: {display}")

        # 2. 收集所有公式（按列整理）
        print(f"\n### 所有公式汇总 (按列) ###")
        formulas_by_col = {}
        for r in range(1, max_row + 1):
            for c in range(1, max_col + 1):
                cell = ws.cell(row=r, column=c)
                val = cell.value
                if isinstance(val, str) and val.startswith('='):
                    letter = get_column_letter(c)
                    if letter not in formulas_by_col:
                        formulas_by_col[letter] = []
                    formulas_by_col[letter].append({
                        'row': r,
                        'formula': val,
                        'computed': ws_val.cell(row=r, column=c).value
                    })
        
        for col_letter in sorted(formulas_by_col.keys(), key=lambda x: openpyxl.utils.column_index_from_string(x)):
            entries = formulas_by_col[col_letter]
            header = ws.cell(row=1, column=openpyxl.utils.column_index_from_string(col_letter)).value
            header_str = str(header).replace('\n', ' ') if header else ''
            print(f"\n  列 {col_letter} ({header_str}):")
            
            # 检测公式是否都相同（只是行号不同）
            unique_formulas = set()
            for e in entries:
                unique_formulas.add(e['formula'])
            
            if len(unique_formulas) <= 3:
                # 公式基本相同，只显示代表性的
                for e in entries[:3]:
                    print(f"    {col_letter}{e['row']}: {e['formula']}  →  {e['computed']}")
                if len(entries) > 3:
                    print(f"    ... (共{len(entries)}行使用相同模式)")
            else:
                # 公式有变化，全部显示
                for e in entries:
                    print(f"    {col_letter}{e['row']}: {e['formula']}  →  {e['computed']}")

        # 3. 检查合并单元格
        if ws.merged_cells.ranges:
            print(f"\n### 合并单元格 ###")
            for mc in ws.merged_cells.ranges:
                print(f"  {mc}")
        
        print("\n\n")

if __name__ == "__main__":
    analyze_excel("/Users/gx/Desktop/amazon/pro/运费/巨富挂件计价表0505（采购用)1.2.xlsx")
