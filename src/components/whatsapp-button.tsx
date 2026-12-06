/** Botão verde com o ícone do WhatsApp que abre a conversa com a mensagem pronta. */
export function WhatsAppIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className} fill="currentColor">
      <path d="M16.04 3C9.08 3 3.42 8.63 3.42 15.57c0 2.22.59 4.39 1.7 6.3L3.3 28.5l6.8-1.77a12.66 12.66 0 0 0 5.94 1.5h.01c6.96 0 12.62-5.63 12.62-12.57C28.67 8.63 23 3 16.04 3Zm0 22.98h-.01a10.5 10.5 0 0 1-5.33-1.45l-.38-.23-4.04 1.05 1.08-3.92-.25-.4a10.36 10.36 0 0 1-1.6-5.46c0-5.76 4.71-10.45 10.53-10.45 5.8 0 10.52 4.69 10.52 10.45 0 5.77-4.72 10.41-10.52 10.41Zm5.77-7.8c-.32-.16-1.87-.92-2.16-1.02-.29-.11-.5-.16-.71.16-.21.31-.82 1.02-1 1.23-.19.21-.37.24-.69.08-.32-.16-1.33-.49-2.54-1.56-.94-.83-1.57-1.86-1.76-2.18-.18-.31-.02-.48.14-.64.14-.14.32-.37.48-.55.16-.18.21-.31.32-.52.1-.21.05-.39-.03-.55-.08-.16-.71-1.7-.98-2.33-.26-.61-.52-.53-.71-.54h-.61c-.21 0-.55.08-.84.39-.29.31-1.1 1.07-1.1 2.62 0 1.54 1.13 3.04 1.29 3.25.16.21 2.22 3.37 5.37 4.73.75.32 1.34.51 1.8.66.75.24 1.44.2 1.98.12.6-.09 1.87-.76 2.13-1.5.26-.73.26-1.36.18-1.5-.08-.13-.29-.21-.61-.37Z" />
    </svg>
  );
}

export function WhatsAppButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="btn w-full bg-[#25D366] py-3 text-base text-black hover:bg-[#1ebe5b]"
    >
      <WhatsAppIcon />
      {children}
    </a>
  );
}
