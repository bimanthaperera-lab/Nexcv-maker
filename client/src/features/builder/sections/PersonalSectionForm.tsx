import { Globe, Mail, MapPin, Phone, User } from 'lucide-react';
import { Input } from '../../../components/ui';
import { useCvBuilderStore } from '../store/cvBuilderStore';

export function PersonalSectionForm() {
  const personal = useCvBuilderStore((state) => state.getActiveDraft().content.personal);
  const updatePersonal = useCvBuilderStore((state) => state.updatePersonal);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-ink">
          <User className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-[-0.01em]">Personal details</h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Header information shown at the top of your resume.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Full name"
          placeholder="Kasun Perera"
          value={personal.fullName}
          onChange={(e) => updatePersonal({ fullName: e.target.value })}
          maxLength={120}
        />
        <Input
          label="Professional headline"
          placeholder="Full-Stack Software Engineer"
          value={personal.headline}
          onChange={(e) => updatePersonal({ headline: e.target.value })}
          maxLength={160}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Email address"
          type="email"
          placeholder="kasun@example.com"
          value={personal.email}
          onChange={(e) => updatePersonal({ email: e.target.value })}
          leftAddon={<Mail className="h-3.5 w-3.5" />}
          maxLength={255}
        />
        <Input
          label="Phone number"
          type="tel"
          placeholder="+94 77 123 4567"
          value={personal.phone}
          onChange={(e) => updatePersonal({ phone: e.target.value })}
          leftAddon={<Phone className="h-3.5 w-3.5" />}
          maxLength={40}
        />
      </div>

      <Input
        label="Location"
        placeholder="Colombo, Sri Lanka"
        value={personal.location}
        onChange={(e) => updatePersonal({ location: e.target.value })}
        leftAddon={<MapPin className="h-3.5 w-3.5" />}
        maxLength={120}
      />

      <div className="border-t border-border pt-5 space-y-4">
        <p className="text-xs font-medium text-ink">Links</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Portfolio or website"
            type="url"
            placeholder="https://kasun.dev"
            value={personal.website}
            onChange={(e) => updatePersonal({ website: e.target.value })}
            leftAddon={<Globe className="h-3.5 w-3.5" />}
            maxLength={300}
          />
          <Input
            label="LinkedIn"
            placeholder="linkedin.com/in/kasun"
            value={personal.linkedin}
            onChange={(e) => updatePersonal({ linkedin: e.target.value })}
            maxLength={300}
          />
        </div>
        <Input
          label="GitHub"
          placeholder="github.com/kasun"
          value={personal.github}
          onChange={(e) => updatePersonal({ github: e.target.value })}
          maxLength={300}
        />
      </div>
    </div>
  );
}
