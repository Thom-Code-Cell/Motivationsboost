import { isGuideId } from '@/lib/career-guides';
import { redirect } from 'next/navigation';
import { ApplicationWorkspace } from '../beta/application-workspace';
import { billingWorkspacePath } from '@/lib/workspace-routes';
import { LegacyBillingLink } from './legacy-billing-link';
import { ProductLanguageProvider } from '@/components/product-language';
import { isProductLocale } from '@/lib/product-locale';

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AppPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  if (typeof params.payment === 'string' && ['pending', 'cancelled', 'failed'].includes(params.payment)) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
        query.append(key, item);
      }
    }
    redirect(billingWorkspacePath + '?' + query.toString());
  }

  const initialSignup = params.start === 'signup';
  const guideTool = typeof params.tool === 'string' && isGuideId(params.tool) ? params.tool : undefined;
  const workspace = <ApplicationWorkspace initialSignup={initialSignup} guideTool={guideTool} />;
  return <>
    <LegacyBillingLink />
    {(initialSignup || guideTool) && typeof params.lang === 'string' && isProductLocale(params.lang)
      ? <ProductLanguageProvider initialLocale={params.lang}>{workspace}</ProductLanguageProvider>
      : workspace}
  </>;
}
