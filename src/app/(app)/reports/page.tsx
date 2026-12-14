import Link from 'next/link';
import { requireLevel } from '@/lib/supabase/server';
import { PageHeader } from '@/components/ui';

const GROUPS = [
  {
    title: 'ทะเบียนและบัญชีครุภัณฑ์',
    items: [
      { href: '/reports/register', name: 'ทะเบียนคุมครุภัณฑ์', desc: 'รายการครุภัณฑ์ทั้งหมด กรองตามหมวด/ฝ่าย/ปีงบ/สถานะ' },
      { href: '/reports/asset-card', name: 'ทะเบียนคุมทรัพย์สินรายตัว', desc: 'ข้อมูลครุภัณฑ์ 1 รายการ พร้อมตารางค่าเสื่อมรายปี และประวัติซ่อม' },
      { href: '/reports/by-department', name: 'บัญชีครุภัณฑ์ประจำฝ่าย/งาน', desc: 'แยกรายฝ่าย พร้อมช่องลงนามผู้รับผิดชอบ' },
      { href: '/reports/acquisitions', name: 'ครุภัณฑ์ที่ได้มาในปีงบประมาณ', desc: 'แยกตามวิธีได้มาและแหล่งเงิน' },
    ],
  },
  {
    title: 'การเงินและบัญชี',
    items: [
      { href: '/reports/depreciation', name: 'ค่าเสื่อมราคาประจำปีงบประมาณ', desc: 'ค่าเสื่อมในปี ค่าเสื่อมสะสม และมูลค่าสุทธิ ณ 30 ก.ย. แยกตามหมวด' },
      { href: '/reports/summary', name: 'สรุปมูลค่าครุภัณฑ์ตามหมวด', desc: 'จำนวน ราคาทุน ค่าเสื่อมสะสม มูลค่าคงเหลือ' },
    ],
  },
  {
    title: 'งานพัสดุ',
    items: [
      { href: '/reports/inspection', name: 'รายงานผลการตรวจสอบพัสดุประจำปี', desc: 'ข้อ 213 พร้อมรายการชำรุด เสื่อมสภาพ สูญไป และช่องลงนามกรรมการ' },
      { href: '/reports/disposal-proposal', name: 'บัญชีเสนอขออนุมัติจำหน่าย', desc: 'รายการรอจำหน่าย พร้อมมูลค่าคงเหลือ' },
      { href: '/reports/disposals', name: 'รายงานการจำหน่ายพัสดุ', desc: 'รายการที่จำหน่ายแล้วตามปีงบประมาณ และวิธีจำหน่าย' },
      { href: '/reports/maintenance', name: 'รายงานการซ่อมบำรุง', desc: 'ค่าซ่อมรายครุภัณฑ์/ฝ่าย ตามปีงบประมาณ' },
    ],
  },
];

export default async function ReportsPage() {
  await requireLevel(1);
  return (
    <div className="max-w-5xl">
      <PageHeader title="รายงาน" sub="ทุกรายงานพิมพ์ได้ (บันทึกเป็น PDF จากหน้าพิมพ์) และส่งออก Excel" />
      <div className="space-y-6">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="mb-2 text-sm font-semibold text-slate-500">{g.title}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {g.items.map((r) => (
                <Link key={r.href} href={r.href} className="card block p-4 hover:border-teal-400 hover:shadow">
                  <div className="font-medium text-teal-800">{r.name}</div>
                  <div className="mt-1 text-sm text-slate-500">{r.desc}</div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
