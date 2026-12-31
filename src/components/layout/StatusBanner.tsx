import {
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { WXO_PUBLIC_CONFIG } from '../../config/wxo';
import { useWxo } from '../../context/WxoContext';

export function StatusBanner() {
  const { snapshot, retryLoader } = useWxo();

  if (snapshot.status !== 'error' && snapshot.status !== 'auth-required') {
    return null;
  }

  const isAuth = snapshot.status === 'auth-required';

  return (
    <div
      role="alert"
      className={`glass-float mb-6 flex flex-col gap-3 rounded-[22px] p-4 sm:flex-row sm:items-center sm:justify-between ${
        isAuth ? 'bg-warn-bg' : 'bg-danger-bg'
      }`}
    >
      <div className="flex items-start gap-3">
        {isAuth ? (
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" />
        ) : (
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" />
        )}
        <div>
          <p className="text-sm font-semibold text-ink">
            {isAuth
              ? 'IBM Embed Security Authentication Required'
              : 'Live IBM Chat Could Not Connect'}
          </p>
          {snapshot.errorMessage && (
            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
              {snapshot.errorMessage}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={retryLoader}
          className="focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ibm px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-ibm-hover"
        >
          <RefreshCw className="size-3.5" />
          {snapshot.initCalled ? 'Reload' : 'Retry'}
        </button>
        <a
          href={WXO_PUBLIC_CONFIG.hostURL}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-ring liquid-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-ink"
        >
          IBM Cloud
          <ExternalLink className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
