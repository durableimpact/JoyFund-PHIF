import Link from 'next/link';
import { Users } from 'lucide-react';
import { useI18n, useCurrentLocale } from '@/locales/client';

export default function CampaignCard({ campaign }: { campaign: CampaignList }) {
  const t = useI18n();
  const locale = useCurrentLocale();
  const raisedXAF = Number(campaign.total_net_raised) || 0;
  const goalXAF = Number(campaign.goal) || 100000;
  const pct = campaign.progress_percentage || 0;
  const coverImage = campaign.cover_image;
  const story = campaign.description;
  const contributors = campaign.total_number_of_successfull_donations ?? 0;

  return (
    <div className="jf-campaign-card group">
      <Link href={`/${locale}/campaign/${campaign.id}`} className="jf-campaign-link">
        {/* Cover Image or Color Bar */}
        {coverImage ? (
          <div className="jf-campaign-cover">
            <img
              src={coverImage}
              loading="lazy"
              alt={t('campaignCard.coverAlt')}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            />
          </div>
        ) : (
          <div className="jf-campaign-no-cover" />
        )}

        <div className="jf-campaign-body">

          {/* Title */}
          <h3 className="text-[#1A1A2E] group-hover:text-[#0B7B63] transition-colors line-clamp-2">
            {campaign.title}
          </h3>

          {/* Story excerpt */}
          {story && (
            <p className="line-clamp-2">{story}</p>
          )}

          {/* Progress */}
          <div className="mb-3">
            <div className="flex justify-between items-center mb-1.5">
              <span className="jf-campaign-raised font-semibold">
                {/* {formatXAF(raisedXAF)} */} {raisedXAF.toLocaleString()} {t('campaignCard.currency')}
              </span>
              <span className="text-xs text-gray-400">{pct.toFixed(2)}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
            </div>
            <div className="flex justify-between mt-1.5">
              <span className="text-xs text-gray-400">{t('campaignCard.goalPrefix')} {/* {formatXAF(goalXAF)} */} {goalXAF.toLocaleString()} {t('campaignCard.currency')}</span>
            </div>
          </div>
        </div>
      </Link>

      {/* Footer */}
      <div className="jf-campaign-footer">
        <div className="flex items-center justify-between pt-3 border-t border-gray-50">
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Users size={12} />
            <span>{contributors} {t('campaignCard.contributors')}</span>
          </div>
          <Link
            href={`/${locale}/campaign/${campaign.id}/donate`}
            className="jf-give-link hover:opacity-90 transition-opacity"
          >
            {t('campaignCard.giveGift')}
          </Link>
        </div>
      </div>
    </div>
  );
}
