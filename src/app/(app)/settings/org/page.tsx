import { requireLevel } from '@/lib/supabase/server';
import { PageHeader } from '@/components/ui';
import OrgForm from './org-form';

export default async function OrgSettingsPage() {
  const { supabase } = await requireLevel(3);
  const { data: org } = await supabase.from('art_org_settings').select('*').eq('id', 1).maybeSingle();
  return (
    <div className="max-w-4xl">
      <PageHeader title="ข้อมูลหน่วยงาน" sub="หัวรายงาน ผู้ลงนาม รูปแบบเลขครุภัณฑ์ และเกณฑ์ราคา" />
      <OrgForm org={org} />
    </div>
  );
}
