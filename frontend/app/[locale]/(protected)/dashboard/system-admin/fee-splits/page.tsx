"use client";
import { useI18n } from '@/locales/client';
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { Percent, Loader2 } from "lucide-react";
import { useUrlSearchParams } from "@/hooks/use-url-search-params";
import { formatXAF, formatDate } from "@/lib/utils";
import { listFeeSplits } from "@/actions/payments";
import Paginator from "@/components/shared/Paginator";

const PAGE_SIZE = 20;

export default function FeeSplitsPage() {
  const t = useI18n();
  const { data: session } = useSession();
  const token = (session as any)?.accessToken || (session?.user as any)?.accessToken;

  const [params, setParams] = useUrlSearchParams(
    { page: 1 },
    { page: Number }
  );
  const currentPage = Number(params.page) || 1;
  const setPage = (p: number) => setParams({ page: p });

  const { data: splitsRes, isLoading } = useQuery({
    queryKey: ["fee-splits", token, currentPage],
    queryFn: async () => await listFeeSplits(token, { page: currentPage, page_size: PAGE_SIZE }),
    enabled: !!token,
  });
  const splits = splitsRes?.results ?? [];
  const totalCount = splitsRes?.count ?? 0;
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-gray-900">{t('systemAdmin.feeSplits.title')}</h1>
          <p className="text-gray-500 text-sm">{t('systemAdmin.feeSplits.subtitle')}</p>
        </div>
      </div>

      <div className="card p-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-[var(--joy-sea)] animate-spin" />
          </div>
        ) : !splits.length ? (
          <p className="text-gray-400 text-sm text-center py-12">{t('systemAdmin.feeSplits.empty')}</p>
        ) : (<>
          <div className="md:hidden space-y-3">
            {splits.map((s) => (
              <div key={s.id} className="border border-gray-100 rounded-xl p-4 space-y-2">
                <div className="flex justify-between text-sm"><span className="text-gray-500">{t('systemAdmin.feeSplits.gross')}</span><span className="font-semibold text-gray-900">{formatXAF(s.gross_amount)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">{t('systemAdmin.feeSplits.escrow')}</span><span className="font-semibold text-[var(--joy-sea)]">{formatXAF(s.escrow_amount)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">{t('systemAdmin.feeSplits.platform')}</span><span className="font-semibold text-[var(--joy-sea)]">{formatXAF(s.platform_amount)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">{t('systemAdmin.feeSplits.policy')}</span><span className="text-gray-600">{s.fee_policy_name}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">{t('systemAdmin.feeSplits.created')}</span><span className="text-gray-400 text-xs">{formatDate(s.created_at)}</span></div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {[t('systemAdmin.feeSplits.colId'), t('systemAdmin.feeSplits.colGross'), t('systemAdmin.feeSplits.colEscrow'), t('systemAdmin.feeSplits.colPlatform'), t('systemAdmin.feeSplits.colPolicy'), t('systemAdmin.feeSplits.colCreated')].map(h => (
                    <th key={h} className="text-left pb-3 font-semibold text-gray-500 text-xs uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {splits.map((s, i) => (
                  <tr key={s.id} className="border-b border-gray-50">
                    <td className="py-3 text-gray-400 font-mono text-xs">{s.id}</td>
                    <td className="py-3 font-semibold text-gray-900">{formatXAF(s.gross_amount)}</td>
                    <td className="py-3 font-semibold text-[var(--joy-sea)]">{formatXAF(s.escrow_amount)}</td>
                    <td className="py-3 font-semibold text-[var(--joy-sea)]">{formatXAF(s.platform_amount)}</td>
                    <td className="py-3 text-gray-600">{s.fee_policy_name}</td>
                    <td className="py-3 text-gray-400 text-xs">{formatDate(s.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>)}
      </div>

      <Paginator currentPage={currentPage} totalPages={totalPages} totalCount={totalCount} pageSize={PAGE_SIZE} onPageChange={setPage} />
    </>
  );
}
