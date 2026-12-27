import Link from 'next/link';
import { getConfig } from '@/lib/config';
import { sanitizeRichHtml } from '@/lib/content-sanitize';
import { LEGAL_PAGES, type LegalPageKey } from '@/lib/site-content-shared';
import CmsEditAnchor from '@/components/admin/CmsEditAnchor';

export default async function LegalPageLayout({ pageKey }: { pageKey: LegalPageKey }) {
  const definition = LEGAL_PAGES.find((page) => page.key === pageKey)!;
  const content = sanitizeRichHtml((await getConfig(definition.settingKey)) || definition.defaultHtml);

  return (
    <article className="relative group mx-auto max-w-4xl px-6 py-12 sm:py-16">
      <CmsEditAnchor targetKey="identity:legal" />

      <header className="mb-8 pb-6 border-b border-theme-border">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted mb-2">
          Studio Policies
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-heading">
          {definition.title}
        </h1>
      </header>

      <div
        className="prose max-w-none text-ink leading-relaxed [&_a]:text-primary [&_h2]:font-heading [&_h2]:text-heading [&_h3]:font-heading [&_h3]:text-heading [&_strong]:text-heading"
        dangerouslySetInnerHTML={{ __html: content }}
      />

      <footer className="mt-12 pt-6 border-t border-theme-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-sm text-ink-muted">
        <nav aria-label="Legal pages" className="flex flex-wrap gap-x-5 gap-y-2">
          {LEGAL_PAGES.map((page) => (
            <Link
              key={page.key}
              href={page.href}
              aria-current={page.key === pageKey ? 'page' : undefined}
              className={
                page.key === pageKey
                  ? 'font-semibold text-heading underline underline-offset-4'
                  : 'hover:text-heading transition-colors'
              }
            >
              {page.title}
            </Link>
          ))}
        </nav>
        <Link
          href="/contact"
          className="font-medium text-primary hover:underline underline-offset-4 shrink-0"
        >
          Questions? Contact the studio →
        </Link>
      </footer>
    </article>
  );
}
