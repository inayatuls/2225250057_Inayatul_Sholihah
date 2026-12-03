import { Gauge, Layers, Type } from 'lucide-react';
import { useEffect, useState } from 'react';
import BottomNav from '../../app/BottomNav';
import { Card } from '../../components/ui/Basics';
import { Segmented, Switch } from '../../components/ui/Controls';
import { Icon } from '../../components/ui/Icons';
import Screen from '../../components/ui/Screen';
import { DISPLAY } from '../../content/menu';
import { useDisplay } from '../../lib/display';

function useSystemReducedMotion(): boolean {
  const [reduce, setReduce] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduce;
}

function Heading({ icon, title, hint }: { icon: typeof Type; title: string; hint: string }) {
  return (
    <div className="mb-3 flex items-start gap-3">
      <span className="glass-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-brand-700">
        <Icon as={icon} size={18} />
      </span>
      <span>
        <span className="block font-medium text-ink">{title}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
    </div>
  );
}

/** Pengaturan Tampilan: ukuran teks, kurangi animasi, efek kaca. Berlaku langsung. */
export default function DisplayPage() {
  const display = useDisplay((s) => s.display);
  const update = useDisplay((s) => s.update);
  const systemReduce = useSystemReducedMotion();

  return (
    <Screen back title={DISPLAY.title} subtitle={DISPLAY.subtitle} nav={<BottomNav />}>
      <div className="space-y-3">
        <Card>
          <Heading icon={Type} title={DISPLAY.textSize} hint={DISPLAY.textSizeHint} />
          <Segmented
            label={DISPLAY.textSize}
            value={display.textSize}
            onChange={(textSize) => update({ textSize })}
            options={[
              { value: 'normal', label: DISPLAY.sizes.normal },
              { value: 'large', label: DISPLAY.sizes.large },
            ]}
          />
          <p className="mt-3 rounded-xl bg-white/50 px-3 py-2.5 text-[15px] text-ink">{DISPLAY.preview}</p>
        </Card>

        <Card>
          <Switch
            checked={display.reduceMotion || systemReduce}
            disabled={systemReduce}
            onChange={(reduceMotion) => update({ reduceMotion })}
            label={DISPLAY.motion}
            description={systemReduce ? DISPLAY.motionSystem : DISPLAY.motionHint}
            icon={<Icon as={Gauge} size={18} />}
          />
        </Card>

        <Card>
          <Heading icon={Layers} title={DISPLAY.glass} hint={DISPLAY.glassHint} />
          <Segmented
            label={DISPLAY.glass}
            value={display.glass}
            onChange={(glass) => update({ glass })}
            options={[
              { value: 'full', label: DISPLAY.glassModes.full },
              { value: 'lite', label: DISPLAY.glassModes.lite },
            ]}
          />
        </Card>
      </div>
      <p className="mt-4 px-1 text-xs text-ink-soft">{DISPLAY.saved}</p>
    </Screen>
  );
}
