import React from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

interface FunnelStage {
  stage: string;
  count: number;
  value: number;
}

const FunnelChart: React.FC = () => {
  const { data, isLoading, error } = useQuery<FunnelStage[]>(
    ['dashboardFunnel'],
    async () => {
      const resp = await axios.get('/api/analytics/funnel');
      return resp.data.funnel;
    },
    { staleTime: 5 * 60 * 1000 }
  );

  if (isLoading) return <div>Carregando funil...</div>;
  if (error) return <div>Erro ao carregar funil.</div>;

  return (
    <div className="p-4 bg-white rounded shadow">
      <h3 className="text-lg font-semibold mb-2">Funil de Vendas</h3>
      <ul className="space-y-2">
        {data!.map((stage) => (
          <li key={stage.stage} className="flex justify-between text-sm">
            <span>{stage.stage.replace('_', ' ')}</span>
            <span>{stage.count} ({(stage.value / 1000).toFixed(1)}k)</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default FunnelChart;
