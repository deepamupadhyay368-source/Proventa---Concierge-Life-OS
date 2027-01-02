import Link from 'next/link';

const FOOTER_LINKS = {
  Company: [
    { label: 'About PROVENTA', href: '/about' },
    { label: 'How It Works', href: '/how-it-works' },
    { label: 'Service Areas', href: '/service-areas' },
    { label: 'Societies', href: '/societies' },
    { label: 'Become a Partner', href: '/partners' },
  ],
  Services: [
    { label: 'All Services', href: '/services' },
    { label: 'Membership Plans', href: '/membership' },
    { label: 'Join PROVENTA', href: '/join' },
    { label: 'FAQ', href: '/faq' },
  ],
  Legal: [
    { label: 'Terms of Service', href: '/terms' },
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Refund Policy', href: '/refund-policy' },
  ],
  Contact: [
    { label: 'hello@proventa.in', href: 'mailto:hello@proventa.in' },
    { label: 'Contact Us', href: '/contact' },
  ],
};

export function HomeFooter() {
  return (
    <footer className="border-t border-[#1E2736] bg-[#111722]">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <div className="mb-4">
              <span className="font-sans text-lg font-bold tracking-[0.14em] uppercase text-[#C8A96E]">PROVENTA</span>
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C4BCB0] mt-0.5">Real Estate Intelligence</p>
            </div>
            <p className="text-xs text-[#C4BCB0] leading-relaxed max-w-xs">
              Know your property. Know its value.
            </p>
          </div>

          {/* Link columns */}
          {Object.entries(FOOTER_LINKS).map(([heading, links]) => (
            <div key={heading}>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A96E]">
                {heading}
              </h4>
              <ul className="flex flex-col gap-2">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-xs text-[#C4BCB0] hover:text-[#C8A96E] transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 border-t border-[#1E2736] pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-[#C4BCB0]">
            &copy; {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved.
          </p>
          <p className="text-xs text-[#C4BCB0]">
            Independent valuation &amp; market intelligence platform.
          </p>
        </div>
      </div>
    </footer>
  );
}
