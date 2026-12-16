import {LearnTheme} from '../learn/LearnTheme';
import {BillingAccount} from '@/components/BillingAccount';
import '../../.generated/learn-theme.css';
import '../learn/learn.css';

export const metadata = {title:'Account'};
export default function ZeroAccountPage() {
  return <LearnTheme active="" hubReturnTo="/zero-account"><BillingAccount /></LearnTheme>;
}
