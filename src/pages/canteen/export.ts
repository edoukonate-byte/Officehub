import { tr } from '../../i18n'

export interface SummaryRow { order_date: string; caterer_id: string; caterer_name: string; whatsapp: string | null; dish: string; price_xof: number; quantity: number; total_xof: number; employees: string }

// One sheet per caterer (ready to send to them) + an "all caterers" sheet when there are several.
export async function exportDayXlsx(date: string, rows: SummaryRow[]) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  const used = new Set<string>()
  const addSheet = (title: string, list: SummaryRow[], withCaterer: boolean) => {
    let name = title.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 28) || 'Sheet'; let n = 2
    while (used.has(name.toLowerCase())) name = `${name.slice(0, 25)} ${n++}`
    used.add(name.toLowerCase())
    const ws = wb.addWorksheet(name)
    ws.columns = [
      { header: tr('k.date'), key: 'date', width: 12 },
      ...(withCaterer ? [{ header: tr('k.caterer'), key: 'caterer', width: 22 }] : []),
      { header: tr('k.dish'), key: 'dish', width: 34 }, { header: tr('k.unit') + ' (XOF)', key: 'unit', width: 16 },
      { header: tr('k.qtyFull'), key: 'qty', width: 12 }, { header: tr('k.employees'), key: 'emp', width: 60 }, { header: tr('k.totalDish') + ' (XOF)', key: 'total', width: 20 }]
    list.forEach(r => ws.addRow({ date: r.order_date, caterer: r.caterer_name, dish: r.dish, unit: r.price_xof, qty: r.quantity, emp: r.employees, total: r.total_xof }))
    const last = ws.addRow({ dish: tr('k.grand'), qty: list.reduce((s, r) => s + r.quantity, 0), total: list.reduce((s, r) => s + r.total_xof, 0) })
    last.font = { bold: true }; ws.getRow(1).font = { bold: true }
    ws.getColumn('unit').numFmt = '#,##0'; ws.getColumn('total').numFmt = '#,##0'
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }
  const groups = new Map<string, SummaryRow[]>()
  rows.forEach(r => groups.set(r.caterer_name, [...(groups.get(r.caterer_name) ?? []), r]))
  if (groups.size > 1) addSheet(tr('k.sheetAll'), rows, true)
  groups.forEach((list, caterer) => addSheet(caterer, list, false))
  const buf = await wb.xlsx.writeBuffer()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  a.download = `canteen-${date}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
