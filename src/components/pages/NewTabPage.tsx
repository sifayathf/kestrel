import { BookmarkItem, BrowserTab } from '../../types/browser';

interface NewTabPageProps {
  bookmarks: BookmarkItem[];
  recentTabs: BrowserTab[];
  incognito?: boolean;
  onNavigate: (url: string) => void;
  onOpenCommandPalette: () => void;
  onSelectTab: (tabId: string) => void;
}

export function NewTabPage(_props: NewTabPageProps) {
  return <div className="min-h-full w-full bg-white dark:bg-[#0D1117]" />;
}
