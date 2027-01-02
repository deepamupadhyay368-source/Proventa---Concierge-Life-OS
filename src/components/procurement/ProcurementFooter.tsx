import Link from 'next/link';
import { Building2, ShieldCheck } from 'lucide-react';

export function ProcurementFooter() {
  return (
    <footer className="bg-[#111722] text-[#F4EFE6] border-t border-[#1E2736]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-[#C8A96E] flex items-center justify-center rounded-[3px]">
                <Building2 className="w-4 h-4 text-[#C8A96E]" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-[0.14em] text-[#C8A96E]">PROVENTA</div>
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C4BCB0]">
                  Construction Procurement
                </div>
              </div>
            </div>
            <p className="text-xs text-[#C4BCB0] leading-relaxed max-w-sm">
              An intelligent procurement infrastructure platform for real estate developers, EPC contractors, and verified building material suppliers across Ahmedabad, Gandhinagar, and Gujarat.
            </p>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#C8A96E]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#28734D]" />
              <span>Source better. Compare smarter. Procure with confidence.</span>
            </div>
          </div>

          {/* Buyer Modules */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C8A96E] font-semibold border-b border-[#1E2736] pb-2">
              Buyer Platform
            </h3>
            <ul className="space-y-2 text-xs text-[#C4BCB0]">
              <li><Link href="/buyer/dashboard" className="hover:text-[#C8A96E] transition-colors">Buyer Command Desk</Link></li>
              <li><Link href="/buyer/projects" className="hover:text-[#C8A96E] transition-colors">Project Management</Link></li>
              <li><Link href="/buyer/requirements" className="hover:text-[#C8A96E] transition-colors">Procurement Requirements</Link></li>
              <li><Link href="/rfq/new" className="hover:text-[#C8A96E] transition-colors">Create Construction RFQ</Link></li>
              <li><Link href="/buyer/comparison" className="hover:text-[#C8A96E] transition-colors">Intelligent Comparison Centre</Link></li>
              <li><Link href="/buyer/analytics" className="hover:text-[#C8A96E] transition-colors">Savings Intelligence</Link></li>
            </ul>
          </div>

          {/* Supplier Modules */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C8A96E] font-semibold border-b border-[#1E2736] pb-2">
              Supplier Network
            </h3>
            <ul className="space-y-2 text-xs text-[#C4BCB0]">
              <li><Link href="/for-suppliers" className="hover:text-[#C8A96E] transition-colors">For Suppliers & Distributors</Link></li>
              <li><Link href="/supplier/register" className="hover:text-[#C8A96E] transition-colors">Register as Verified Supplier</Link></li>
              <li><Link href="/supplier/dashboard" className="hover:text-[#C8A96E] transition-colors">Supplier Workspace</Link></li>
              <li><Link href="/supplier/rfqs" className="hover:text-[#C8A96E] transition-colors">Open Construction RFQs</Link></li>
              <li><Link href="/buyer/catalogue" className="hover:text-[#C8A96E] transition-colors">Material Taxonomy</Link></li>
              <li><Link href="/pilot/pacifica" className="hover:text-[#C8A96E] transition-colors">Institutional Pilot Program</Link></li>
            </ul>
          </div>

          {/* Governance & Legal */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C8A96E] font-semibold border-b border-[#1E2736] pb-2">
              Governance
            </h3>
            <ul className="space-y-2 text-xs text-[#C4BCB0]">
              <li><Link href="/legal/terms" className="hover:text-[#C8A96E] transition-colors">Terms of Service</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#C8A96E] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/legal/security" className="hover:text-[#C8A96E] transition-colors">Security & Controls</Link></li>
              <li><Link href="/contact" className="hover:text-[#C8A96E] transition-colors">Enterprise Contact</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#1E2736] flex flex-col sm:flex-row justify-between items-center gap-4 text-[11px] text-[#C4BCB0]">
          <span>&copy; {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved.</span>
          <span className="font-mono">Ahmedabad &bull; Gandhinagar &bull; Gujarat Construction Markets</span>
        </div>
      </div>
    </footer>
  );
}
