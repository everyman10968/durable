'use client';

/** ปุ่มพิมพ์ และส่งออกตารางในรายงานเป็นไฟล์ Excel (.xls ที่ Excel เปิดได้ รองรับภาษาไทย) */
export default function ReportToolbar({ file }: { file: string }) {
  const exportExcel = () => {
    const tables = [...document.querySelectorAll<HTMLTableElement>('.report table')];
    if (!tables.length) return;
    const title = document.querySelector('.report header')?.innerHTML ?? '';
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="utf-8"><style>td,th{border:.5pt solid #999;font-family:'TH Sarabun New',Tahoma;font-size:14pt;mso-number-format:"\\@";} .n{mso-number-format:"#,##0.00";}</style></head>
<body>${title}${tables.map((t) => {
      const c = t.cloneNode(true) as HTMLTableElement;
      c.querySelectorAll('td').forEach((td) => {
        const s = td.textContent?.trim() ?? '';
        if (/^-?[\d,]+\.\d{2}$/.test(s)) { td.className = 'n'; td.textContent = s.replace(/,/g, ''); }
      });
      c.querySelectorAll('a').forEach((a) => a.replaceWith(a.textContent ?? ''));
      return c.outerHTML;
    }).join('<br>')}</body></html>`;
    const blob = new Blob(['﻿', html], { type: 'application/vnd.ms-excel' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${file}.xls`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="flex gap-2">
      <button type="button" className="btn-secondary" onClick={exportExcel}>ส่งออก Excel</button>
      <button type="button" className="btn-primary" onClick={() => window.print()}>พิมพ์ / PDF</button>
    </div>
  );
}
