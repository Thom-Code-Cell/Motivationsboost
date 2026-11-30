'use client';

import { useEffect } from 'react';
import { billingSections, billingWorkspacePath } from '@/lib/workspace-routes';

export function LegacyBillingLink() {
  useEffect(() => {
    function redirectBillingLink() {
      const { hash, search } = window.location;
      if (billingSections.some(section => hash === '#' + section)) {
        window.location.replace(billingWorkspacePath + search + hash);
      }
    }

    redirectBillingLink();
    window.addEventListener('hashchange', redirectBillingLink);
    return () => window.removeEventListener('hashchange', redirectBillingLink);
  }, []);

  return null;
}
