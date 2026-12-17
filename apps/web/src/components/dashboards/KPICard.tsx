import React from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

interface KPIProps {
  title: string;
  value: string | number;
  description?: string;
}

const KPIItem: React.FC<KPIProps> = ({ title, value, description }) => (
  <div className="p-4 bg-white rounded shadow hover:shadow-lg transition">
    <h3 className="text-sm font-medium text-gray-500">{title}</h3>
    <p className="text-2xl font-bold text-gray-800">{value}</p>
    {description && <p className="text-xs text-gray-400">{description}</p>}
  </div>
);

interface DashboardData {
  B2B: {
    opportunities: number;
    companies: number;
    revenueMi: number;
    pipelineK: number;
    conversionRate: number;
    leadsHot: boolean;
  };
  B2G: {
    active: number;
    opportunities: number;
    revenueMi: number;
    pipelineCount: number;
    editais: number;
    conversionRate: number;
    taxa: boolean;
  };
}

const KPICard: React.FC = () => {
  const { data, isLoading, error } = useQuery<DashboardData>(
    ['dashboardKPIs'],
    async () => {
      const resp = await axios.get('/api/analytics/kpis');
      return resp.data;
    },
    { staleTime: 5 * 60 * 1000 }
  );

  if (isLoading) return <div>Carregando KPIs...</div>;
  if (error) return <div>Erro ao carregar KPIs.</div>;

  const { B2B, B2G } = data!;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section>
        <h2 className="text-xl font-semibold mb-2">KPIs B2B</h2>
        <div className="grid grid-cols-2 gap-2">
          <KPIItem title="Oportunidades" value={B2B.opportunities} />
          <KPIItem title="Empresas" value={B2B.companies} />
          <KPIItem title="Receita (Mi)" value={B2B.revenueMi} />
          <KPIItem title="Pipeline (K)" value={B2B.pipelineK} />
          <KPIItem title="Conversão (%)" value={(B2B.conversionRate * 100).toFixed(1)} />
          <KPIItem title="Leads Quentes" value={B2B.leadsHot ? 'Sim' : 'Não'} />
        </div>
      </section>
      <section>
        <h2 className="text-xl font-semibold mb-2">KPIs B2G</h2>
        <div className="grid grid-cols-2 gap-2">
          <KPIItem title="Ativos" value={B2G.active} />
          <KPIItem title="Oportunidades" value={B2G.opportunities} />
          <KPIItem title="Receita (Mi)" value={B2G.revenueMi} />
          <KPIItem title="Pipeline Count" value={B2G.pipelineCount} />
          <KPIItem title="Editais" value={B2G.editais} />
          <KPIItem title="Conversão (%)" value={B2G.conversionRate} />
          <KPIItem title="Taxa" value={B2G.taxa ? 'Sim' : 'Não'} />
        </div>
      </section>
    </div>
  );
};

export default KPICard;
