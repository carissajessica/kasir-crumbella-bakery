import {
  BarChartIcon,
  CreditCardIcon,
  InfoIcon,
  LayersIcon,
  ReceiptIcon,
} from '../components/Icons.jsx';
import './PlaceholderPage.css';

const PAGE_ICONS = {
  pos: CreditCardIcon,
  products: LayersIcon,
  history: ReceiptIcon,
  report: BarChartIcon,
};

export default function PlaceholderPage({
  pageKey,
  title,
  description,
  accessLabel,
  stageNote,
}) {
  const Icon = PAGE_ICONS[pageKey] || InfoIcon;

  return (
    <section className="placeholder-page" aria-labelledby="page-title">
      <header className="placeholder-header">
        <div className="placeholder-title-row">
          <div className="placeholder-icon-box" aria-hidden="true">
            <Icon size={24} />
          </div>
          <div className="placeholder-title-group">
            <h1 id="page-title" className="placeholder-title">
              {title}
            </h1>
            <p className="placeholder-description">{description}</p>
          </div>
        </div>
        <span className="pill-tag pill-tag-indigo">{accessLabel}</span>
      </header>

      <div className="placeholder-card">
        <div className="alert-banner alert-info" role="status">
          <InfoIcon size={20} className="alert-banner-icon" />
          <div>
            <p className="alert-banner-title">Menunggu tahap fitur</p>
            <p>{stageNote}</p>
          </div>
        </div>

        <div className="placeholder-spec">
          <span className="placeholder-spec-label">Status autentikasi</span>
          <span className="placeholder-spec-value">Supabase Auth terhubung</span>
        </div>
      </div>
    </section>
  );
}
