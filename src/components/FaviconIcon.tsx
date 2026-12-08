import { useEffect, useState } from 'react';
import { BookOpen, Cpu, GitBranch, Globe, Newspaper, Settings } from 'lucide-react';
import { BrowserTab } from '../types/browser';
import { KestrelLogo } from './KestrelLogo';

interface FaviconIconProps {
  kind: BrowserTab['faviconKind'];
  url?: string;
  faviconUrl?: string;
  className?: string;
}

function resolveFaviconSrc(url?: string, faviconUrl?: string): string | null {
  if (faviconUrl) return faviconUrl;
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'mail.google.com' ||
        (host === 'accounts.google.com' && url.toLowerCase().includes('mail.google.com'))
      ) {
        return 'https://ssl.gstatic.com/ui/v1/icons/mail/rfr/gmail.ico';
      }
      if (parsed.origin) {
        return `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(parsed.origin)}&sz=32`;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function FaviconIcon({ kind, url, faviconUrl, className = 'w-4 h-4' }: FaviconIconProps) {
  const [fallbackStep, setFallbackStep] = useState<0 | 1 | 2>(0);
  const primarySrc = resolveFaviconSrc(url, faviconUrl);

  useEffect(() => {
    setFallbackStep(0);
  }, [url, faviconUrl]);

  if (primarySrc && fallbackStep < 2) {
    let src = primarySrc;
    if (fallbackStep === 1 && url) {
      try {
        src = `${new URL(url).origin}/favicon.ico`;
      } catch {
        src = primarySrc;
      }
    }
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFallbackStep((s) => (s === 0 ? 1 : 2))}
        className={`${className} rounded-[2px] object-contain shrink-0`}
      />
    );
  }

  switch (kind) {
    case 'volt':
      return <KestrelLogo className={className} />;
    case 'dispatch':
      return <Newspaper className={`${className} text-zinc-700 dark:text-zinc-300`} />;
    case 'docs':
      return <BookOpen className={`${className} text-amber-600 dark:text-amber-400`} />;
    case 'github':
      return <GitBranch className={`${className} text-zinc-700 dark:text-zinc-300`} />;
    case 'process':
      return <Cpu className={`${className} text-emerald-600 dark:text-emerald-400`} />;
    case 'settings':
      return <Settings className={`${className} text-zinc-600 dark:text-zinc-400`} />;
    default:
      return <Globe className={`${className} text-zinc-500 dark:text-zinc-400`} />;
  }
}
