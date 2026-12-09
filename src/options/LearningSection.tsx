import { t } from '@src/ui/i18n';
import { SettingsCard } from './SettingsCard';

export function LearningSection() {
  return (
    <SettingsCard title="VivaPilot" description={t('learning.setup.description')}>
      <div className="flex flex-col gap-4 text-sm">
        <p>{t('learning.setup.key')}</p>
        <div className="flex flex-wrap gap-3">
          <a className="rounded-lg border border-nb-border px-4 py-2 hover:bg-nb-surface" href="#providers">
            {t('learning.setup.models')}
          </a>
        </div>
        <p className="text-xs text-nb-muted">{t('learning.setup.limits')}</p>
      </div>
    </SettingsCard>
  );
}
