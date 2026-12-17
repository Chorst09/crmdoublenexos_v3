/**
 * Tipos de cliente extraídos verbatim de:
 * - src/components/shared/ProposalClientDataForm.tsx (ProposalClientData)
 * - src/components/calculators/ProposalClientForm.tsx (ClientData)
 * Os componentes de formulário não foram portados (não fazem parte do cálculo);
 * só os tipos, usados como props/mapper pela calculadora NOC/SOC/SIEM.
 */
export interface ProposalClientData {
  // Dados do Cliente
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  companyName: string;
  cnpj: string;
  address: string;

  // Dados do Projeto
  projectName: string;
  projectType: string;
  projectDescription: string;
  deliveryDate: string;
  estimatedBudget: string;

  // Gerente de Contas
  managerName: string;
  managerEmail: string;
  managerPhone: string;
  department: string;
}

export interface ClientData {
  razaoSocial: string;
  nomeContato: string;
  telefoneCliente: string;
  emailCliente: string;
  nomeProjeto: string;
  nomeGerente: string;
  telefoneGerente: string;
  emailGerente: string;
}
