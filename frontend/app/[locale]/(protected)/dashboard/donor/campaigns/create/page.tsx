'use client';
import { startTransition, useState, useEffect, Suspense, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, ArrowLeft, ArrowRight, Share2, Heart, GraduationCap, Star, Briefcase, Gift, Calendar, Loader2, ImagePlus, X, Phone, Users } from 'lucide-react';
import { InputPhone } from '@/components/ui/input-phone';
import Image from 'next/image';
import { formatXAF } from '@/lib/utils';
import { createCampaign, donateToCampaign, getCampaign } from '@/actions/campaigns';
import { getErrorMessage } from '@/lib/errors';
import { useCurrentLocale, useI18n } from '@/locales/client';

// Exact choices from Campaign.EventType model
const EVENT_TYPES = [
  { id: 'BIRTHDAY',   label: 'Birthday',    icon: Gift,        desc: 'Celebrate another year' },
  { id: 'WEDDING',    label: 'Wedding',     icon: Heart,       desc: 'Share the love' },
  { id: 'GRADUATION', label: 'Graduation',  icon: GraduationCap, desc: 'Academic milestone' },
  { id: 'PROMOTION',  label: 'Job Promotion',icon: Briefcase, desc: 'Career achievement' },
  { id: 'MEMORIAL',   label: 'Memorial',    icon: Star,        desc: 'In loving memory' },
];

const COLORS = ['#1DB1DB', '#1D38DB', '#471DDB', '#1CDBC9', '#1D75DB'];

function CreateCampaignContent() {
  const t = useI18n();
  const locale = useCurrentLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const eventTypeT = (id: string) => ({
    BIRTHDAY: t('donor.campaigns.create.eventType.birthday'),
    WEDDING: t('donor.campaigns.create.eventType.wedding'),
    GRADUATION: t('donor.campaigns.create.eventType.graduation'),
    PROMOTION: t('donor.campaigns.create.eventType.promotion'),
    MEMORIAL: t('donor.campaigns.create.eventType.memorial'),
  }[id] || id);
  const eventTypeDescT = (id: string) => ({
    BIRTHDAY: t('donor.campaigns.create.eventType.birthdayDesc'),
    WEDDING: t('donor.campaigns.create.eventType.weddingDesc'),
    GRADUATION: t('donor.campaigns.create.eventType.graduationDesc'),
    PROMOTION: t('donor.campaigns.create.eventType.promotionDesc'),
    MEMORIAL: t('donor.campaigns.create.eventType.memorialDesc'),
  }[id] || '');

  const [step, setStep] = useState(1);
  const [eventType, setEventType] = useState('BIRTHDAY');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [goalAmount, setGoalAmount] = useState(120000);
  const [endDate, setEndDate] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 10);
    return d.toISOString().split('T')[0];
  });
  const [isPublic, setIsPublic] = useState(true);
  const [coverColor, setCoverColor] = useState(COLORS[0]);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState<string | null>(null);


  // Beneficiary intake state
  const [supportsSpecificPerson, setSupportsSpecificPerson] = useState(false);
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [beneficiaryContact, setBeneficiaryContact] = useState('');
  const [beneficiarySituation, setBeneficiarySituation] = useState('');
  
  // Donation state
  const [donationAmount, setDonationAmount] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MTN');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [donationMessage, setDonationMessage] = useState('');
  const [createdDraft, setCreatedDraft] = useState<Campaign | null>(null);
  const campaignId = searchParams.get('campaign') || createdDraft?.id;
  const token = session?.accessToken || session?.user?.accessToken;
  const campaignQuery = useQuery({
    queryKey: ['initial-donation-campaign', session?.user?.id, campaignId],
    enabled: Boolean(token && campaignId),
    queryFn: async () => {
      const campaign = await getCampaign(campaignId!, token);
      if (!campaign || campaign.donor.user.id !== session?.user?.id || !campaign.publication_state || campaign.publication_state === 'legacy') {
        throw new Error('Campaign unavailable');
      }
      return campaign;
    },
    refetchInterval: (query) => query.state.data?.initial_donation_status === 'PENDING' &&
      !query.state.data?.initial_donation_retry_allowed ? 5000 : false,
  });
  const campaignCreatedForDonation = campaignQuery.data ?? createdDraft;
  const paymentConfirmed = ['published', 'private', 'awaiting_review', 'rejected'].includes(campaignQuery.data?.publication_state ?? '');
  const publishedCampaign = paymentConfirmed ? campaignQuery.data : undefined;
  const visibleStep = campaignId ? (paymentConfirmed ? 6 : 5) : step;
  const minimumDonation = Number(campaignCreatedForDonation?.initial_donation_minimum) ||
    Math.max(25, Math.ceil(goalAmount * 0.1));
  const selectedDonation = donationAmount ?? minimumDonation;
  const coverPreview = coverImagePreview || campaignCreatedForDonation?.cover_image;
  const initialStatus = campaignCreatedForDonation?.initial_donation_status;
  const waitingForPayment = initialStatus === 'PENDING' &&
    !campaignCreatedForDonation?.initial_donation_retry_allowed;

  const eventLabel = eventTypeT(eventType) || t('donor.campaigns.create.celebration');
  const userName = session?.user?.name || t('donor.campaigns.create.donorFallback');
  const generatedTitle = `${userName.split(' ')[0]}'s ${eventLabel} JoyFund`;
  const effectiveTitle = title || generatedTitle;
  const userInitials = userName.split(' ').map((n: string) => n[0]).join('').slice(0, 2);

  const updateGoalAmount = (amount: number) => {
    setGoalAmount(amount);
    setDonationAmount(null);
  };

  // Mutation for creating campaign (used at step 5 before donation)
  const {
    mutate: createCampaignForDonation,
    isPending: isCreatingCampaign,
  } = useMutation({
    mutationFn: async () => {
      if (!token) throw new Error('No access token');

      const formData = new FormData();
      formData.append('title', effectiveTitle);
      formData.append('description', description);
      formData.append('event_type', eventType);
      formData.append('goal_amount', goalAmount.toString());
      formData.append('end_date', new Date(endDate).toISOString());
      formData.append('is_public', isPublic.toString());
      formData.append('supports_specific_person', supportsSpecificPerson.toString());
      if (supportsSpecificPerson) {
        formData.append('beneficiary_name', beneficiaryName);
        formData.append('beneficiary_contact', beneficiaryContact);
        if (beneficiarySituation) {
          formData.append('beneficiary_situation', beneficiarySituation);
        }
      }
      if (coverImage) {
        formData.append('cover_image', coverImage);
      }

      return await createCampaign(token, formData);
    },
    onSuccess: (data) => {
      if (!data) return;
      setCreatedDraft(data);
      router.replace(`/${locale}/dashboard/donor/campaigns/create?campaign=${encodeURIComponent(data.id)}`);
    },
    onError: (error: unknown) => {
      alert(getErrorMessage(error, t('donor.campaigns.create.createFailed')));
    },
  });

  // Mutation for initial donation to the created campaign
  const donateMutation = useMutation({
    mutationFn: async () => {
      if (!campaignCreatedForDonation?.id) {
        throw new Error('Campaign not created yet');
      }
      
      if (!token) throw new Error('No access token');
      const returnPath = `${window.location.origin}/${locale}/dashboard/donor/campaigns/create?campaign=${encodeURIComponent(campaignCreatedForDonation.id)}`;
      const payload = {
        donor_name: userName,
        amount: selectedDonation,
        message: donationMessage || undefined,
        is_anonymous: false,
        payment_method: paymentMethod,
        phone_number: phoneNumber.replace(/\s/g, ''),
        success_url: `${returnPath}&payment=submitted`,
        failure_url: `${returnPath}&payment=failed`,
      };
      return await donateToCampaign(campaignCreatedForDonation.id, payload, token);
    },
    onSuccess: (response) => {
      if (response?.payment_link) {
        window.location.assign(response.payment_link);
      } else {
        alert(t('donate.paymentLinkUnavailable'));
      }
    },
    onError: (error: unknown) => {
      void campaignQuery.refetch();
      alert(getErrorMessage(error, t('donor.campaigns.create.paymentInitFailed')));
    },
  });

  // Restore draft after login redirect
  useEffect(() => {
    if (searchParams?.get('draft') !== '1' || !session?.user) return;
    try {
      const raw = localStorage.getItem('pending_campaign_step');
      if (!raw) return;
      const d = JSON.parse(raw);
      startTransition(() => {
        setEventType(d.eventType || 'BIRTHDAY');
        setTitle(d.title || '');
        setDescription(d.description || '');
        updateGoalAmount(d.goalAmount || 120000);
        setEndDate(d.endDate || endDate);
        setIsPublic(d.isPublic ?? true);
        setCoverColor(d.coverColor || COLORS[0]);
        setSupportsSpecificPerson(d.supportsSpecificPerson ?? false);
        setBeneficiaryName(d.beneficiaryName || '');
        setBeneficiaryContact(d.beneficiaryContact || '');
        setBeneficiarySituation(d.beneficiarySituation || '');
        setStep(4);
      });
      localStorage.removeItem('pending_campaign_step');
    } catch {}
  }, [searchParams, session?.user, endDate]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setCoverImage(null);
    setCoverImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleBeginInitialDonation = () => {
    if (!session?.user) {
      try { localStorage.setItem('pending_campaign_step', JSON.stringify({ eventType, title, description, goalAmount, endDate, isPublic, coverColor, supportsSpecificPerson, beneficiaryName, beneficiaryContact, beneficiarySituation })); } catch {}
      router.push(`/login?redirect=/dashboard/donor/campaigns/create?draft=1`);
      return;
    }
    if (!effectiveTitle || !description || !goalAmount || !endDate) {
      alert(t('donor.campaigns.create.fillRequired'));
      return;
    }
    if (supportsSpecificPerson && (!beneficiaryName.trim() || !beneficiaryContact.trim())) {
      alert(t('donor.campaigns.create.fillBeneficiaryRequired'));
      return;
    }
    createCampaignForDonation();
  };

  const steps = [
    t('donor.campaigns.create.step.eventType'),
    t('donor.campaigns.create.step.details'),
    t('donor.campaigns.create.step.goal'),
    t('donor.campaigns.create.step.preview'),
    t('donor.campaigns.create.step.donate'),
  ];

  return (
    <div className="h-full" style={{ background: 'var(--background)' }}>
      <div className="pt-2 pb-16 sm:px-4">
        <div className="mx-auto max-w-6xl">
          {visibleStep < 5 && (
            <div className="flex items-center gap-2 sm:gap-4 mb-8">
              <button
                aria-label={t("general.back")}
                onClick={() => router.back()}
                className="flex items-center justify-center w-10 h-10 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <ArrowLeft size={20} className="text-gray-600" />
              </button>
              <div className="flex items-center justify-center gap-1 sm:gap-2 flex-1 sm:mr-10">
                {steps.map((s, i) => (
                  <div key={s} className="flex items-center gap-1 sm:gap-2">
                    <div className={`size-6 sm:size-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${i + 1 <= visibleStep ? 'text-white' : 'bg-gray-200 text-gray-400'}`}
                      style={i + 1 <= visibleStep ? { background: 'var(--primary)' } : {}}>
                      {i + 1 < visibleStep ? <Check size={14} /> : i + 1}
                    </div>
                    {i < steps.length - 1 && <div className="w-3 sm:w-8 h-0.5" style={{ background: i + 1 < visibleStep ? 'var(--primary)' : '#e5e7eb' }} />}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)]">
          <div className="min-w-0">
          {/* Step 1 — Event Type */}
          {visibleStep === 1 && (
            <div className="card p-6">
              <h2 className="font-bold text-xl text-[var(--joy-ink)] mb-1">{t('donor.campaigns.create.whatCelebrating')}</h2>
              <p className="text-gray-500 text-sm mb-6">{t('donor.campaigns.create.chooseMilestone')}</p>
              <div className="grid grid-cols-2 gap-3 mb-5">
                {EVENT_TYPES.map(e => {
                  const Icon = e.icon;
                  return (
                    <button key={e.id} onClick={() => setEventType(e.id)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all ${eventType === e.id ? 'text-white' : 'border-gray-200 hover:border-gray-300 bg-white'}`}
                      style={eventType === e.id ? { borderColor: 'var(--primary)', background: 'var(--primary)' } : {}}>
                      <div className={`mb-2 ${eventType === e.id ? 'text-white' : 'text-gray-500'}`}><Icon size={22} /></div>
                      <div className={`font-bold text-sm ${eventType === e.id ? 'text-white' : 'text-[var(--joy-ink)]'}`}>{eventTypeT(e.id)}</div>
                      <div className={`text-xs mt-0.5 ${eventType === e.id ? 'text-white/80' : 'text-gray-500'}`}>{eventTypeDescT(e.id)}</div>
                    </button>
                  );
                })}
              </div>
              <div className="mb-6">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">{t('donor.campaigns.create.campaignColour')}</label>
                <div className="flex flex-wrap gap-3">
                  {COLORS.map(c => (
                    <button key={c} onClick={() => setCoverColor(c)}
                      className={`w-8 h-8 rounded-full transition-transform ${coverColor === c ? 'scale-125 ring-2 ring-offset-2 ring-blue-400' : 'hover:scale-110'}`}
                      style={{ background: c }} />
                  ))}
                </div>
              </div>
              <button className="btn-primary w-full flex items-center justify-center gap-2" onClick={() => setStep(2)}>
                {t('donor.campaigns.create.continue')}
                <ArrowRight size={16} />
              </button>
            </div>
          )}

          {/* Step 2 — Details */}
          {visibleStep === 2 && (
            <div className="card p-6 space-y-4">
              <h2 className="font-bold text-xl text-[var(--joy-ink)] mb-1">{t('donor.campaigns.create.campaignDetails')}</h2>
              
              {/* Cover Image */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-2 block">{t('donor.campaigns.create.campaignCoverImage')}</label>
                <div className="relative">
                  {coverImagePreview ? (
                    <div className="relative rounded-2xl overflow-hidden border-2 border-gray-200 h-40 bg-gray-100">
                      <Image
                        src={coverImagePreview}
                        alt={t('donor.campaigns.create.campaignCoverAlt')}
                        fill
                        className="object-cover"
                      />
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border-2 border-dashed border-gray-300 rounded-2xl p-6 text-center hover:border-[var(--joy-sea)] transition-colors"
                    >
                      <ImagePlus size={32} className="mx-auto text-gray-400 mb-2" />
                      <p className="text-sm font-medium text-gray-700">{t('donor.campaigns.create.clickToUploadCover')}</p>
                      <p className="text-xs text-gray-500 mt-1">{t('donor.campaigns.create.uploadHint')}</p>
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Campaign Title */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.campaignTitle')}</label>
                <input className="input-field" placeholder={t('donor.campaigns.create.titlePlaceholder', { name: userName.split(' ')[0], event: eventLabel })}
                  value={effectiveTitle} onChange={e => setTitle(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.yourStory')} <span className="font-normal text-gray-400">{t('donor.campaigns.create.minChars')}</span></label>
                <textarea className="input-field min-h-35 resize-none" rows={5}
                  placeholder={t('donor.campaigns.create.storyPlaceholder')}
                  value={description} onChange={e => setDescription(e.target.value)} />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>{description.length} {t('donor.campaigns.create.characters')}</span>
                  <span className={description.length < 50 ? 'text-amber-500' : 'text-emerald-500'}>
                    {description.length < 50 ? t('donor.campaigns.create.moreNeeded', { count: 50 - description.length }) : t('donor.campaigns.create.good')}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input type="checkbox" id="isPublic" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} className="rounded" />
                <label htmlFor="isPublic" className="text-sm text-gray-700">{t('donor.campaigns.create.makePublic')}</label>
              </div>

              {/* Beneficiary Intake Toggle */}
              <div className="border-t border-gray-100 pt-4 mt-2">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="supportsSpecificPerson"
                    checked={supportsSpecificPerson}
                    onChange={e => setSupportsSpecificPerson(e.target.checked)}
                    className="rounded mt-0.5"
                  />
                  <div className="flex-1">
                    <label htmlFor="supportsSpecificPerson" className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                      <Users size={14} className="text-gray-400" />
                      {t('donor.campaigns.create.supportingSpecificPerson')}
                    </label>
                    <p className="text-xs text-gray-400 mt-0.5">{t('donor.campaigns.create.specificPersonDesc')}</p>
                  </div>
                </div>

                {supportsSpecificPerson && (
                  <div className="mt-4 space-y-3 ml-6 animate-in slide-in-from-top-2 duration-200">
                    <p className="text-[11px] text-gray-400 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
                      {t('donor.campaigns.create.beneficiaryPrivacyNote')}
                    </p>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.beneficiaryName')} *</label>
                      <input
                        className="input-field"
                        placeholder={t('donor.campaigns.create.beneficiaryNamePlaceholder')}
                        value={beneficiaryName}
                        onChange={e => setBeneficiaryName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.beneficiaryContact')} *</label>
                      <InputPhone
                        className="w-full"
                        placeholder={t('donor.campaigns.create.beneficiaryContactPlaceholder')}
                        value={beneficiaryContact || undefined}
                        onChange={(val) => setBeneficiaryContact(val || '')}
                        defaultCountry="CM"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.beneficiarySituation')}</label>
                      <textarea
                        className="input-field min-h-20 resize-none"
                        rows={3}
                        placeholder={t('donor.campaigns.create.beneficiarySituationPlaceholder')}
                        value={beneficiarySituation}
                        onChange={e => setBeneficiarySituation(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <button className="btn-outline flex-1 flex items-center justify-center gap-2" onClick={() => setStep(1)}>
                  <ArrowLeft size={16} /> {t('general.back')}
                </button>
                <button className="btn-primary flex-1 flex items-center justify-center gap-2" onClick={() => setStep(3)} disabled={!effectiveTitle || description.length < 50}>
                  {t('donor.campaigns.create.continue')}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Step 3 — Goal */}
          {visibleStep === 3 && (
            <div className="card p-6 space-y-5">
              <h2 className="font-bold text-xl text-[var(--joy-ink)] mb-1">{t('donor.campaigns.create.setGoal')}</h2>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.goalAmount')}</label>
                <input className="input-field font-mono text-lg" type="number" min={6000} step={6000}
                  placeholder={t('donor.campaigns.create.goalPlaceholder')} value={goalAmount} onChange={e => updateGoalAmount(Number(e.target.value))} />
                <p className="text-xs text-gray-400 mt-1">
                  {Math.round(goalAmount / 60000) === 1
                    ? t('donor.campaigns.create.deliveryFunded', { count: Math.round(goalAmount / 60000) })
                    : t('donor.campaigns.create.deliveriesFunded', { count: Math.round(goalAmount / 60000) })}
                </p>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[60000, 120000, 300000, 600000].map(n => (
                  <button key={n} onClick={() => updateGoalAmount(n)}
                    className={`p-2 rounded-xl text-xs font-bold border-2 transition-all ${goalAmount === n ? 'text-white' : 'border-gray-200 text-gray-600'}`}
                    style={goalAmount === n ? { background: 'var(--primary)', borderColor: 'var(--primary)' } : {}}>
                    {(n/1000)}k
                  </button>
                ))}
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.campaignEndDate')}</label>
                <div className="relative">
                  <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input className="input-field pl-9" type="date" value={endDate} min={new Date().toISOString().split('T')[0]}
                    onChange={e => setEndDate(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-3">
                <button className="btn-outline flex-1 flex items-center justify-center gap-2" onClick={() => setStep(2)}>
                  <ArrowLeft size={16} /> {t('general.back')}
                </button>
                <button className="btn-primary flex-1 flex items-center justify-center gap-2" onClick={() => setStep(4)} disabled={!goalAmount || !endDate}>
                  {t('donor.campaigns.create.preview')}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Step 4 — Preview */}
          {visibleStep === 4 && !publishedCampaign && (
            <div className="card p-6">
              <h2 className="font-bold text-xl text-[var(--joy-ink)] mb-4">{t('donor.campaigns.create.preview')}</h2>
              <p className="mb-5 text-sm text-gray-600">{t('donor.campaigns.create.initialPaymentBeforePublication')}</p>
              <div className="flex gap-3">
                <button className="btn-outline flex-1 flex items-center justify-center gap-2" onClick={() => setStep(3)}>
                  <ArrowLeft size={16} /> {t('general.edit')}
                </button>
                <button
                  className="btn-primary flex-1 flex items-center justify-center gap-2"
                  onClick={handleBeginInitialDonation}
                  disabled={isCreatingCampaign}
                >
                  {t('donor.campaigns.create.continueToDonate')}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Step 5 — Donate */}
          {visibleStep === 5 && !publishedCampaign && (
            <div className="card p-6 space-y-5">
              {!campaignCreatedForDonation ? (
                (campaignQuery.isError || (sessionStatus !== 'loading' && !token)) ? (
                  <div role="alert" className="space-y-3">
                    <p>{t('donor.campaigns.create.paymentStatusUnavailable')}</p>
                    <button type="button" className="btn-secondary" onClick={() => campaignQuery.refetch()}>{t('donor.campaigns.create.recheckPayment')}</button>
                  </div>
                ) : (
                  <div role="status" className="flex items-center justify-center gap-3 py-12">
                    <Loader2 size={24} className="animate-spin" />
                    {t('donor.campaigns.create.settingUpCampaign')}
                  </div>
                )
              ) : waitingForPayment ? (
                <div role="status" className="space-y-4">
                  <h2 className="text-lg font-bold">{t('donor.campaigns.create.awaitingPaymentConfirmation')}</h2>
                  <p className="text-sm text-gray-600">{t(campaignQuery.isError ? 'donor.campaigns.create.paymentStatusUnavailable' : 'donor.campaigns.create.paymentConfirmationDetail')}</p>
                  <button type="button" className="btn-secondary" disabled={campaignQuery.isFetching} onClick={() => campaignQuery.refetch()}>{t('donor.campaigns.create.recheckPayment')}</button>
                </div>
              ) : (
                // Donation form
                <>
                  <h2 className="font-bold text-xl text-[var(--joy-ink)] mb-1">{t('donor.campaigns.create.makeInitialDonation')}</h2>
                  {initialStatus === 'FAILED' && <p role="alert" className="text-sm text-red-700">{t('donate.paymentFailedRetry')}</p>}
                  <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                    <p className="text-sm text-blue-900">
                      <strong>{t('donor.campaigns.create.initialDonationHintStrong')}</strong>{' '}{t('donor.campaigns.create.initialDonationHintRest')}
                    </p>
                  </div>
                  
                  <div>
                    <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.donationAmount')}</label>
                    <div className="text-xs text-gray-400 mb-2">{t('donor.campaigns.create.minimumAmount', { amount: formatXAF(minimumDonation) })}</div>
                    <input 
                      className="input-field font-mono text-lg" 
                      type="number" 
                      min={minimumDonation}
                      step={1}
                      placeholder={formatXAF(selectedDonation)}
                      value={selectedDonation}
                      onChange={(e) => setDonationAmount(e.target.value === '' ? 0 : Number(e.target.value))}
                    />
                    <p className="text-xs text-emerald-600 font-medium mt-1">
                      {Math.round(selectedDonation / 60000) === 1
                        ? t('donor.campaigns.create.donationDeliveryFunded', { count: Math.round(selectedDonation / 60000 * 10) / 10 })
                        : t('donor.campaigns.create.donationDeliveriesFunded', { count: Math.round(selectedDonation / 60000 * 10) / 10 })}
                    </p>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-500 mb-2 block">{t('donor.campaigns.create.paymentMethod')}</label>
                    <div className="grid grid-cols-3 gap-3">
                      {([
                        { id: 'MTN', label: t('donor.campaigns.create.mtnMobileMoney'), color: '#FFC107' },
                        { id: 'ORANGE', label: t('donor.campaigns.create.orangeMoney'), color: '#FF5A00' },
                        { id: 'BANK', label: 'Bank Transfer', color: '#1DB1DB' }
                      ] as const).map(pm => (
                        <button 
                          key={pm.id} 
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          className={`p-3 rounded-xl border-2 text-left transition-all ${paymentMethod === pm.id ? 'text-white' : 'border-gray-200 bg-white'}`}
                          style={paymentMethod === pm.id ? { background: pm.color, borderColor: pm.color } : {}}>
                          <div className={`font-bold text-sm ${paymentMethod === pm.id ? 'text-white' : 'text-gray-900'}`}>{pm.label}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMethod !== 'BANK' && (
                  <div>
                    <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.mobileMoneyNumber')}</label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input 
                        className="input-field pl-9" 
                        type="tel"
                        placeholder={paymentMethod === 'MTN' ? t('donor.campaigns.create.mtnPhonePlaceholder') : t('donor.campaigns.create.orangePhonePlaceholder')}
                        value={phoneNumber} 
                        onChange={e => setPhoneNumber(e.target.value)} 
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{t('donor.campaigns.create.paymentPromptHint')}</p>
                  </div>
                  )}

                  <div>
                    <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('donor.campaigns.create.messageOptional')}</label>
                    <textarea 
                      className="input-field min-h-20 resize-none" 
                      rows={3}
                      placeholder={t('donor.campaigns.create.messagePlaceholder')}
                      value={donationMessage} 
                      onChange={e => setDonationMessage(e.target.value)} 
                    />
                  </div>

                  <div className="flex gap-3">
                    <button className="btn-outline flex-1 flex items-center justify-center gap-2" onClick={() => router.push(`/${locale}/dashboard/donor/campaigns`)}>
                      <ArrowLeft size={16} /> {t('general.back')}
                    </button>
                    <button
                      className="btn-primary flex-1 flex items-center justify-center gap-2"
                      onClick={() => donateMutation.mutate()}
                      disabled={donateMutation.isPending || (paymentMethod !== 'BANK' && !phoneNumber) || selectedDonation < minimumDonation || !token || campaignQuery.isError}
                    >
                      {donateMutation.isPending ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          {t('donor.campaigns.create.initiatingPayment')}
                        </>
                      ) : (
                        <>
                          {t('donor.campaigns.create.donateAmount', { amount: formatXAF(selectedDonation) })}
                          <ArrowRight size={16} />
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Step 6 — Success */}
          {visibleStep === 6 && publishedCampaign && (
            <div className="card p-6 text-center">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-white"
                style={{ background: 'var(--success)' }}
              >
                <Check size={28} />
              </div>
              <h2 className="text-2xl font-black text-[var(--joy-ink)] mb-2">{t(publishedCampaign.is_public ? 'donor.campaigns.create.joyFundIsLive' : 'donor.campaigns.create.initialPaymentConfirmed')}</h2>
              <p className="text-gray-500 text-sm mb-5">{t(publishedCampaign.is_public ? 'donor.campaigns.create.shareToCollect' : publishedCampaign.publication_state === 'awaiting_review' ? 'donor.campaigns.create.awaitingBeneficiaryReview' : publishedCampaign.publication_state === 'rejected' ? 'donor.campaigns.create.beneficiaryReviewRejected' : 'donor.campaigns.create.notYetPublic')}</p>
              <div className="bg-gray-50 rounded-2xl p-4 mb-5 text-left space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('donor.campaigns.create.titleLabel')}</span>
                  <span className="font-medium truncate ml-4">{publishedCampaign.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('donor.campaigns.create.goalLabel')}</span>
                  <span className="font-medium">{formatXAF(Number(publishedCampaign.goal_amount))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('donor.campaigns.create.statusLabel')}</span>
                  <span className="font-medium capitalize">{publishedCampaign.status}</span>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                {publishedCampaign.is_public && <button
                  className="btn-primary w-full flex items-center justify-center gap-2"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      `${window.location.origin}/${locale}/campaign/${publishedCampaign.id}`
                    );
                    alert(t('donor.campaigns.create.linkCopied'));
                  }}
                >
                  <Share2 size={16} /> {t('donor.campaigns.create.copyCampaignLink')}
                </button>}
                <button
                  className="btn-secondary w-full"
                  onClick={() =>
                    router.push(
                      `/dashboard/donor/campaigns/${publishedCampaign.id}`
                    )
                  }
                >
                  {t('donor.campaigns.create.viewCampaign')}
                </button>
              </div>
            </div>
          )}
          </div>
          <aside className="min-w-0 lg:sticky lg:top-24" aria-labelledby="campaign-preview-heading">
            <div className="card space-y-4 p-5">
              <h2 id="campaign-preview-heading" className="text-base font-bold text-[var(--joy-ink)]">{t('donor.campaigns.create.livePreview')}</h2>
              {coverPreview ? (
                <div className="relative aspect-video overflow-hidden rounded-xl bg-gray-100">
                  <Image unoptimized src={coverPreview} alt={t('donor.campaigns.create.campaignCoverAlt')} fill className="object-cover" />
                </div>
              ) : <div className="h-12 rounded-xl" style={{ background: coverColor }} />}
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: coverColor }}>{userInitials}</div>
                <div className="min-w-0">
                  <p className="break-words text-lg font-bold text-[var(--joy-ink)]">{campaignCreatedForDonation?.title || effectiveTitle}</p>
                  <p className="text-xs text-gray-500">{eventTypeT(campaignCreatedForDonation?.event_type || eventType)}</p>
                </div>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm text-gray-700">{campaignCreatedForDonation?.description || description || t('donor.campaigns.create.previewStoryPlaceholder')}</p>
              <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-sm">
                <div><dt className="text-gray-500">{t('donor.campaigns.create.goalLabel')}</dt><dd className="font-semibold">{formatXAF(Number(campaignCreatedForDonation?.goal_amount ?? goalAmount))}</dd></div>
                <div><dt className="text-gray-500">{t('donor.campaigns.create.ends')}</dt><dd className="font-semibold">{new Date(campaignCreatedForDonation?.end_date || endDate).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</dd></div>
              </dl>
            </div>
          </aside>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CreateCampaignPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-[var(--joy-sea)] border-t-transparent rounded-full animate-spin" /></div>}>
      <CreateCampaignContent />
    </Suspense>
  );
}
