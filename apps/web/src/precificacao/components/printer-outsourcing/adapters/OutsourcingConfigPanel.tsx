// Porte CRM (staging) — substitui @/components/it-pricing/ConfigurationModule
// (58 KB, configurações gerais de precificação de TI do SistemaPre) na aba
// "Config." do PrinterOutsourcingModule.
//
// Aqui só entram os parâmetros que a calculadora de outsourcing realmente
// usa, gravados na mesma store local (adapters/configuration-store):
// margem/comissão/custos operacionais padrão, taxa financeira mensal,
// custos base por página, regime tributário do módulo e regime ativo.
// As demais configurações do módulo de TI (custos/despesas, mão de obra,
// dados da empresa, ICMS interestadual, NOC/Service Desk) ficaram de fora.
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useConfigurationStore } from './configuration-store';

export function OutsourcingConfigPanel() {
  const { taxRegimes, outsourcingConfig, setOutsourcingConfig, setTaxRegimes } =
    useConfigurationStore();

  const numField = (
    label: string,
    value: number,
    onChange: (v: number) => void,
    step = '0.01',
  ) => (
    <div>
      <Label>{label}</Label>
      <Input
        type="number"
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      />
    </div>
  );

  const activeRegime = taxRegimes.find((r) => r.active);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Configurações — Outsourcing de Impressão</h2>
      <Card>
        <CardHeader>
          <CardTitle>Parâmetros de precificação</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {numField('Margem padrão (%)', outsourcingConfig.margemPadrao, (v) =>
            setOutsourcingConfig({ margemPadrao: v }),
          )}
          {numField('Comissão de venda (%)', outsourcingConfig.comissaoVenda, (v) =>
            setOutsourcingConfig({ comissaoVenda: v }),
          )}
          {numField(
            'Custos operacionais (%)',
            outsourcingConfig.custosOperacionais,
            (v) => setOutsourcingConfig({ custosOperacionais: v }),
          )}
          {numField(
            'Taxa financeira mensal (%)',
            outsourcingConfig.taxaFinanceiraMensal,
            (v) => setOutsourcingConfig({ taxaFinanceiraMensal: v }),
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Custos base por página (R$)</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            Object.keys(outsourcingConfig.custosBase) as (
              | 'Preto e Branco'
              | 'Colorida'
              | 'A3 Preto e Branco'
              | 'A3 Colorida'
            )[]
          ).map((tipo) => (
            <React.Fragment key={tipo}>
              {numField(tipo, outsourcingConfig.custosBase[tipo], (v) =>
                setOutsourcingConfig({
                  custosBase: { ...outsourcingConfig.custosBase, [tipo]: v },
                }),
              )}
            </React.Fragment>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Regime tributário</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>Regime ativo (padrão dos cálculos)</Label>
            <Select
              value={activeRegime?.id || ''}
              onValueChange={(id) =>
                setTaxRegimes(
                  taxRegimes.map((r) => ({ ...r, active: r.id === id })),
                )
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {taxRegimes.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Regime do módulo de outsourcing</Label>
            <Select
              value={outsourcingConfig.taxRegimeId || 'padrao'}
              onValueChange={(id) =>
                setOutsourcingConfig({
                  taxRegimeId: id === 'padrao' ? null : id,
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="padrao">Usar regime ativo</SelectItem>
                {taxRegimes.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        Configurações salvas localmente neste navegador (localStorage
        &quot;it-pricing-configuration&quot;); ligar à API do CRM quando houver
        endpoint de configurações.
      </p>
    </div>
  );
}
