import { ApplicationWorkspace } from '../../beta/application-workspace';
import { flexibleStarterApproved } from '@/lib/career-economics';
import { publicProductApproved } from '@/lib/public-product';

export default function BillingPage() {
  return <ApplicationWorkspace billing flexibleStarter={publicProductApproved() && flexibleStarterApproved()} />;
}
