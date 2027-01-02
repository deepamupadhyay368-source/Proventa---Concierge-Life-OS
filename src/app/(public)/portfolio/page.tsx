import type { Metadata } from 'next';
import { PortfolioScreeningWorkspace } from '@/components/institutional/PortfolioScreeningWorkspace';

export const metadata: Metadata = {
  title: 'Institutional Portfolio Screening Workspace',
  description:
    'Multi-property Gujarat real estate portfolio screening, promoter and geographic concentration analysis, evidence-gap tracking, and PDF executive dossier export.',
  alternates: { canonical: 'https://www.proventa.in/portfolio' },
};

export default function PortfolioPage() {
  return <PortfolioScreeningWorkspace />;
}
