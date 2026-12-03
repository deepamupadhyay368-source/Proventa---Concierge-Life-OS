import Link from 'next/link';
import { Shield, Target, Compass, Award, Building, Mail, MapPin, ArrowRight } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Header */}
      <section className="border-b border-[#DDE2DB] pb-12 pt-4">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#173C32]/10 text-[#173C32] text-[11px] font-bold uppercase tracking-wider border border-[#173C32]/20">
            About PROVENTA
          </div>
          <h1 className="font-editorial text-3xl md:text-5xl font-normal tracking-tight text-[#263238] leading-tight">
            Know your property. Know its value.
          </h1>
          <p className="text-base md:text-lg text-[#68736D] leading-relaxed">
            PROVENTA is an independent Indian real estate intelligence company. We build evidence-based software, valuation benchmarks, and property records so buyers, homeowners, and investors never have to guess property prices.
          </p>
        </div>
      </section>

      {/* The Core Mission */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <div className="space-y-4">
          <span className="text-[11px] font-mono font-bold text-[#173C32] uppercase tracking-wider">
            Why PROVENTA Exists
          </span>
          <h2 className="font-editorial text-2xl md:text-3xl font-normal text-[#263238]">
            Indian real estate has operated in opacity for decades. We are changing that.
          </h2>
          <p className="text-xs md:text-sm text-[#68736D] leading-relaxed">
            Traditional real estate portals are broker advertising directories. Their incentives align with developers and intermediaries paying for top placement, often presenting inflated asking prices or fabricated discounts.
          </p>
          <p className="text-xs md:text-sm text-[#68736D] leading-relaxed">
            PROVENTA was founded on a simple principle: <strong>real estate intelligence must be independent.</strong> We do not sell leads, we do not take brokerage cuts, and we do not accept sponsored rankings. Our customer is the property buyer, owner, and investor who demands institutional-grade data transparency.
          </p>
        </div>

        <div className="bg-white border border-[#DDE2DB] p-8 space-y-6">
          <h3 className="font-editorial text-xl text-[#263238] border-b border-[#EEF0EA] pb-3">
            Our Three Founding Commitments
          </h3>
          <ul className="space-y-4">
            <li className="flex items-start gap-3 text-xs text-[#263238]">
              <Shield className="h-4 w-4 text-[#173C32] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#263238]">Zero Transaction Conflict:</strong> We never act as a broker or receive transaction commission on any deal.
              </div>
            </li>
            <li className="flex items-start gap-3 text-xs text-[#263238]">
              <Target className="h-4 w-4 text-[#173C32] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#263238]">Carpet Area Standard:</strong> We normalize all prices to statutory RERA carpet square footage, eliminating deceptive super built-up loading.
              </div>
            </li>
            <li className="flex items-start gap-3 text-xs text-[#263238]">
              <Award className="h-4 w-4 text-[#173C32] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#263238]">Evidence-Governed Analysis:</strong> We only cite recorded sub-registrar deeds and official RERA filings. We never invent comps.
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* Ahmedabad Launch & Expansion */}
      <section className="bg-white border border-[#DDE2DB] p-8 space-y-6">
        <div className="max-w-2xl space-y-2">
          <span className="text-[11px] font-mono font-bold text-[#173C32] uppercase tracking-wider">
            Geographic Focus
          </span>
          <h2 className="font-editorial text-2xl font-normal text-[#263238]">
            Ahmedabad & Gandhinagar: Our Launch Ground
          </h2>
          <p className="text-xs md:text-sm text-[#68736D] leading-relaxed">
            Gujarat’s twin cities represent India’s most disciplined and rapidly modernizing urban corridor. From the international financial capital of GIFT City to prime western residential hubs like Bodakdev, Shela, and Science City, Ahmedabad combines high absorption velocity with progressive town planning.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#EEF0EA]">
          <div className="space-y-1">
            <span className="font-mono text-2xl font-bold text-[#263238] tabular-nums">11</span>
            <p className="text-xs font-semibold text-[#263238]">Prime Ahmedabad Localities</p>
            <p className="text-[11px] text-[#68736D]">Deep granular tracking across South Bopal, Shela, Bodakdev, Thaltej, Gota, and GIFT City.</p>
          </div>
          <div className="space-y-1">
            <span className="font-mono text-2xl font-bold text-[#263238] tabular-nums">1,400+</span>
            <p className="text-xs font-semibold text-[#263238]">Observed Registered Deeds</p>
            <p className="text-[11px] text-[#68736D]">Sub-registrar transaction data cross-verified quarterly with Gujarat stamp records.</p>
          </div>
          <div className="space-y-1">
            <span className="font-mono text-2xl font-bold text-[#173C32] tabular-nums">Q1 2027</span>
            <p className="text-xs font-semibold text-[#263238]">Gujarat Expansion</p>
            <p className="text-[11px] text-[#68736D]">Expanding coverage to Surat, Vadodara, and Rajkot urban development authorities.</p>
          </div>
        </div>
      </section>

      {/* Contact & Corporate Office */}
      <section id="contact" className="border-t border-[#DDE2DB] pt-12 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-editorial text-2xl font-normal text-[#263238]">
            Connect with the PROVENTA Research Desk
          </h2>
          <p className="text-xs text-[#68736D]">
            For institutional data subscriptions, enterprise API licensing, or data correction inquiries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#DDE2DB] p-5 space-y-2">
            <Mail className="h-4 w-4 text-[#173C32]" />
            <h3 className="text-xs font-bold text-[#263238]">Research & Editorial</h3>
            <p className="text-xs text-[#68736D] font-mono">research@proventa.in</p>
            <p className="text-[11px] text-[#68736D]">Submissions of verified RERA filings and methodology inquiries.</p>
          </div>

          <div className="bg-white border border-[#DDE2DB] p-5 space-y-2">
            <Building className="h-4 w-4 text-[#173C32]" />
            <h3 className="text-xs font-bold text-[#263238]">Institutional & Enterprise</h3>
            <p className="text-xs text-[#68736D] font-mono">institutional@proventa.in</p>
            <p className="text-[11px] text-[#68736D]">Bespoke datasets for banks, funds, and developers.</p>
          </div>

          <div className="bg-white border border-[#DDE2DB] p-5 space-y-2">
            <MapPin className="h-4 w-4 text-[#173C32]" />
            <h3 className="text-xs font-bold text-[#263238]">Ahmedabad Presence</h3>
            <p className="text-xs text-[#68736D]">SG Highway Corridor</p>
            <p className="text-[11px] text-[#68736D]">Ahmedabad, Gujarat 380054, India.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
