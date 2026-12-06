export function Wordmark() {
  return (
    <span className="flex items-center gap-3">
      <svg
        aria-hidden="true"
        viewBox="0 0 36 36"
        fill="none"
        className="size-8 shrink-0 text-primary transition-transform duration-300 group-hover:scale-[1.04]"
      >
        <path d="M6 25.5 14.5 8h7L13 25.5H6Z" fill="currentColor" />
        <path d="M15.5 28 25 8h6l-9.5 20h-6Z" fill="currentColor" opacity=".62" />
        <path d="m13 25.5 4.5-9.3 4.4 9.3h-8.9Z" fill="currentColor" opacity=".24" />
        <path d="M14.5 8h16.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity=".56" />
      </svg>
      <span className="wordmark truncate text-[0.82rem] font-semibold tracking-[0.23em] text-sidebar-foreground group-data-[collapsible=icon]:hidden">
        NEXORA
      </span>
    </span>
  );
}
