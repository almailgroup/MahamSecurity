/** First thing in the page for keyboard users: jumps past the menu to the content. */
export function SkipLink({ label, target = "main-content" }: { label: string; target?: string }) {
  return (
    <a
      href={`#${target}`}
      className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:inline-flex focus:min-h-control-md focus:items-center focus:rounded-control focus:bg-brand focus:px-5 focus:text-body focus:font-semibold focus:text-on-brand"
    >
      {label}
    </a>
  );
}
