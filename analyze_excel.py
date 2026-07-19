import openpyxl
import sys

def analyze_excel(file_path):
    try:
        wb = openpyxl.load_workbook(file_path, data_only=False)
        
        for sheet_name in wb.sheetnames:
            print(f"--- Sheet: {sheet_name} ---")
            sheet = wb[sheet_name]
            
            print("Row 1-3 Values:")
            for r in range(1, 4):
                row_vals = []
                for c in range(1, sheet.max_column + 1):
                    val = sheet.cell(row=r, column=c).value
                    row_vals.append(str(val).replace('\n', ' '))
                print(f"Row {r}: {row_vals}")
            
            print("\nFormulas in row 4:")
            for col_idx in range(1, sheet.max_column + 1):
                cell = sheet.cell(row=4, column=col_idx)
                if cell.data_type == 'f':
                    col_letter = openpyxl.utils.get_column_letter(col_idx)
                    print(f"  Col {col_letter}: {cell.value}")
            print("\n")

    except Exception as e:
        print(f"Error reading {file_path}: {e}")

if __name__ == "__main__":
    analyze_excel("/Users/gx/Desktop/amazon/pro/运费/巨富挂件计价表0505（采购用)1.2.xlsx")
