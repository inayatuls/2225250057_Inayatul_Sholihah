import { CircleCheck, Lightbulb, ShieldCheck } from 'lucide-react';
import BottomNav from '../../app/BottomNav';
import { Card } from '../../components/ui/Basics';
import { Icon } from '../../components/ui/Icons';
import Screen from '../../components/ui/Screen';
import { ABOUT } from '../../content/menu';

/** Tentang Kartesia: informasi singkat aplikasi, fitur, prinsip desain, dan privasi. */
export default function AboutPage() {
  return (
    <Screen back title={ABOUT.title} subtitle={ABOUT.subtitle} nav={<BottomNav />}>
      <Card className="mb-3 flex items-center gap-4">
        <span className="glass-btn flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-bold">
          K
        </span>
        <p className="text-sm leading-relaxed text-ink">{ABOUT.intro}</p>
      </Card>

      <Card className="mb-3">
        <h2 className="mb-2 font-semibold text-ink">{ABOUT.featuresTitle}</h2>
        <ul className="space-y-2">
          {ABOUT.features.map((f) => (
            <li key={f} className="flex items-start gap-2 text-sm text-ink">
              <Icon as={CircleCheck} size={16} className="mt-0.5 shrink-0 text-ok-500" /> {f}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mb-3">
        <h2 className="mb-1.5 flex items-center gap-2 font-semibold text-ink">
          <Icon as={Lightbulb} size={18} className="text-brand-600" /> {ABOUT.principlesTitle}
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">{ABOUT.principles}</p>
      </Card>

      <Card className="mb-3">
        <h2 className="mb-1.5 flex items-center gap-2 font-semibold text-ink">
          <Icon as={ShieldCheck} size={18} className="text-brand-600" /> {ABOUT.privacyTitle}
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">{ABOUT.privacy}</p>
      </Card>

      <p className="mt-4 text-center text-xs text-ink-soft">
        {ABOUT.version(String(import.meta.env.VITE_APP_VERSION ?? ''))}
      </p>
    </Screen>
  );
}
