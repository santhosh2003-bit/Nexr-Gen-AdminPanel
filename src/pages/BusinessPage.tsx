import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi, publicApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, Field, Spinner } from '@/components/ui';
import type { SiteSettings } from '@/services/types';

const EMPTY: SiteSettings = {
  appName: '', tagline: '', about: '', ownerName: '', phone: '', supportPhone: '', whatsapp: '',
  email: '', hours: '', gst: '', establishedYear: '',
  address: { line1: '', line2: '', city: '', state: '', postalCode: '', country: '' },
  social: { website: '', facebook: '', instagram: '' },
};

export function BusinessPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: qk.settings(), queryFn: publicApi.settings });
  const [form, setForm] = useState<SiteSettings>(EMPTY);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (query.data) setForm({ ...EMPTY, ...query.data, address: { ...EMPTY.address, ...query.data.address }, social: { ...EMPTY.social, ...query.data.social } });
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => adminApi.updateSettings(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.settings() });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Save failed'),
  });

  const set = (key: keyof SiteSettings, value: string) => setForm((s) => ({ ...s, [key]: value }));
  const setAddr = (key: keyof SiteSettings['address'], value: string) => setForm((s) => ({ ...s, address: { ...s.address, [key]: value } }));
  const setSocial = (key: keyof SiteSettings['social'], value: string) => setForm((s) => ({ ...s, social: { ...s.social, [key]: value } }));

  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;

  return (
    <div>
      <PageHeader
        title="Business profile"
        subtitle="Details shown across the app."
        action={
          <button onClick={() => { setError(null); save.mutate(); }} disabled={save.isPending} className="btn-primary">
            {save.isPending ? <Spinner /> : null} {saved ? 'Saved ✓' : 'Save changes'}
          </button>
        }
      />

      {error ? <div className="mb-4"><ErrorState error={new Error(error)} /></div> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Identity</p>
          <Field label="App / business name"><input className="input" value={form.appName} onChange={(e) => set('appName', e.target.value)} /></Field>
          <Field label="Tagline"><input className="input" value={form.tagline} onChange={(e) => set('tagline', e.target.value)} /></Field>
          <Field label="About"><textarea className="input min-h-28" value={form.about} onChange={(e) => set('about', e.target.value)} /></Field>
          <Field label="Owner name"><input className="input" value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} /></Field>
          <Field label="Established year"><input className="input" value={form.establishedYear} onChange={(e) => set('establishedYear', e.target.value)} /></Field>
          <Field label="GST number"><input className="input" value={form.gst} onChange={(e) => set('gst', e.target.value)} /></Field>
        </div>

        <div className="card space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Contact</p>
          <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Support phone"><input className="input" value={form.supportPhone} onChange={(e) => set('supportPhone', e.target.value)} /></Field>
          <Field label="WhatsApp"><input className="input" value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></Field>
          <Field label="Email"><input className="input" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Business hours"><input className="input" value={form.hours} onChange={(e) => set('hours', e.target.value)} /></Field>
        </div>

        <div className="card space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Address</p>
          <Field label="Address line 1"><input className="input" value={form.address.line1 ?? ''} onChange={(e) => setAddr('line1', e.target.value)} /></Field>
          <Field label="Address line 2"><input className="input" value={form.address.line2 ?? ''} onChange={(e) => setAddr('line2', e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="City"><input className="input" value={form.address.city ?? ''} onChange={(e) => setAddr('city', e.target.value)} /></Field>
            <Field label="State"><input className="input" value={form.address.state ?? ''} onChange={(e) => setAddr('state', e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Postal code"><input className="input" value={form.address.postalCode ?? ''} onChange={(e) => setAddr('postalCode', e.target.value)} /></Field>
            <Field label="Country"><input className="input" value={form.address.country ?? ''} onChange={(e) => setAddr('country', e.target.value)} /></Field>
          </div>
        </div>

        <div className="card space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Social</p>
          <Field label="Website"><input className="input" value={form.social.website ?? ''} onChange={(e) => setSocial('website', e.target.value)} /></Field>
          <Field label="Facebook"><input className="input" value={form.social.facebook ?? ''} onChange={(e) => setSocial('facebook', e.target.value)} /></Field>
          <Field label="Instagram"><input className="input" value={form.social.instagram ?? ''} onChange={(e) => setSocial('instagram', e.target.value)} /></Field>
        </div>
      </div>
    </div>
  );
}
