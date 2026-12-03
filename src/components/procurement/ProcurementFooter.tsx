import Link from 'next/link';
import { Building2, ShieldCheck } from 'lucide-react';

export function ProcurementFooter() {
  return (
    <footer className="bg-[#FFFFFF] text-[#263238] border-t border-[#DDE2DB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-[#173C32] flex items-center justify-center rounded-[3px]">
                <Building2 className="w-4 h-4 text-[#B59A70]" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-[0.14em] text-[#173C32]">PROVENTA</div>
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#68736D]">
                  Construction Procurement
                </div>
              </div>
            </div>
            <p className="text-xs text-[#68736D] leading-relaxed max-w-sm">
              An intelligent procurement infrastructure platform for real estate developers, EPC contractors, and verified building material suppliers across Ahmedabad, Gandhinagar, and Gujarat.
            </p>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#173C32]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#28734D]" />
              <span>Source better. Compare smarter. Procure with confidence.</span>
            </div>
          </div>

          {/* Buyer Modules */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#173C32] font-semibold border-b border-[#DDE2DB] pb-2">
              Buyer Platform
            </h3>
            <ul className="space-y-2 text-xs text-[#68736D]">
              <li><Link href="/buyer/dashboard" className="hover:text-[#173C32] transition-colors">Buyer Command Desk</Link></li>
              <li><Link href="/buyer/projects" className="hover:text-[#173C32] transition-colors">Project Management</Link></li>
              <li><Link href="/buyer/requirements" className="hover:text-[#173C32] transition-colors">Procurement Requirements</Link></li>
              <li><Link href="/rfq/new" className="hover:text-[#173C32] transition-colors">Create Construction RFQ</Link></li>
              <li><Link href="/buyer/comparison" className="hover:text-[#173C32] transition-colors">Intelligent Comparison Centre</Link></li>
              <li><Link href="/buyer/analytics" className="hover:text-[#173C32] transition-colors">Savings Intelligence</Link></li>
            </ul>
          </div>

          {/* Supplier Modules */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#173C32] font-semibold border-b border-[#DDE2DB] pb-2">
              Supplier Network
            </h3>
            <ul className="space-y-2 text-xs text-[#68736D]">
              <li><Link href="/for-suppliers" className="hover:text-[#173C32] transition-colors">For Suppliers & Distributors</Link></li>
              <li><Link href="/supplier/register" className="hover:text-[#173C32] transition-colors">Register as Verified Supplier</Link></li>
              <li><Link href="/supplier/dashboard" className="hover:text-[#173C32] transition-colors">Supplier Workspace</Link></li>
              <li><Link href="/supplier/rfqs" className="hover:text-[#173C32] transition-colors">Open Construction RFQs</Link></li>
              <li><Link href="/buyer/catalogue" className="hover:text-[#173C32] transition-colors">Material Taxonomy</Link></li>
              <li><Link href="/pilot/pacifica" className="hover:text-[#173C32] transition-colors">Institutional Pilot Program</Link></li>
            </ul>
          </div>

          {/* Governance & Legal */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#173C32] font-semibold border-b border-[#DDE2DB] pb-2">
              Governance
            </h3>
            <ul className="space-y-2 text-xs text-[#68736D]">
              <li><Link href="/legal/terms" className="hover:text-[#173C32] transition-colors">Terms of Service</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#173C32] transition-colors">Privacy Policy</Link></li>
              <li><Link href="/legal/security" className="hover:text-[#173C32] transition-colors">Security & Controls</Link></li>
              <li><Link href="/contact" className="hover:text-[#173C32] transition-colors">Enterprise Contact</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#DDE2DB] flex flex-col sm:flex-row justify-between items-center gap-4 text-[11px] text-[#68736D]">
          <span>&copy; {new Date().getFullYear()} PROVENTA Real Estate Intelligence. All rights reserved.</span>
          <span className="font-mono">Ahmedabad &bull; Gandhinagar &bull; Gujarat Construction Markets</span>
        </div>
      </div>
    </footer>
  );
}
