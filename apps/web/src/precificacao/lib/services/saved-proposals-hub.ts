// Propostas salvas pelas calculadoras de serviços gerenciados (Service Desk,
// NOC/SOC/SIEM e Outsourcing de Impressão), num formato único para a seção
// "Propostas Salvas" da página Calculadoras: lista, PDF, edição e exclusão.

import { jsPDF } from 'jspdf';

export type ManagedSource = 'service-desk' | 'noc' | 'printer';

export interface PdfSection {
  title: string;
  rows: Array<[string, string]>;
}

export interface PdfTable {
  title: string;
  headers: string[];
  /** Largura relativa de cada coluna. */
  widths: number[];
  /** Colunas alinhadas à direita (valores). */
  alignRight?: number[];
  rows: string[][];
}

export interface ManagedProposal {
  id: string;
  source: ManagedSource;
  /** id usado em Calculadoras.jsx para abrir a calculadora */
  calculatorId: 'service-desk' | 'noc-soc-siem' | 'outsourcing-impressao';
  calculatorLabel: string;
  number: string;
  title: string;
  client: string;
  contact: string;
  monthlyPrice: number;
  contractMonths: number;
  totalPrice: number;
  createdAt: string;
  updatedAt: string;
  sections: PdfSection[];
  tables: PdfTable[];
}

const SD_KEY = 'sd-propostas-salvas-v1';
const NOC_KEY = 'unified-proposals';
const PRINTER_KEY = 'printer-outsourcing-quotes';
const EDIT_REQUEST_KEY = 'calc-edit-request';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (value: unknown) => brl.format(Number(value) || 0);
const num = (value: unknown) => new Intl.NumberFormat('pt-BR').format(Number(value) || 0);
const text = (value: unknown, fallback = '-') => {
  const s = value === null || value === undefined ? '' : String(value).trim();
  return s || fallback;
};
const dateBR = (value?: string) => {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('pt-BR');
};

function readJson(key: string): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJson(key: string, value: unknown) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

const COVERAGE: Record<string, string> = { '8x5': '8x5 - Horário comercial', '12x5': '12x5 - Horário estendido', '24x7': '24x7 - Tempo integral' };
const WORK_DAYS: Record<string, string> = { 'seg-sex': 'Seg a Sex', 'seg-sab': 'Seg a Sáb', todos: 'Todos os dias', '12x36': 'Escala 12x36' };

// ---------------------------------------------------------------- Service Desk
function fromServiceDesk(record: any): ManagedProposal {
  const data = record.data || {};
  const project = data.project || {};
  const client = project.client || {};
  const months = Number(record.contractMonths) || Number(project.contractPeriod?.durationMonths) || 12;
  const budget = data.budget || {};
  const team: any[] = Array.isArray(data.team) ? data.team : [];
  const otherCosts: any[] = Array.isArray(data.otherCosts) ? data.otherCosts : [];
  const coverage = project.dimensioning?.coverageType;

  return {
    id: record.id,
    source: 'service-desk',
    calculatorId: 'service-desk',
    calculatorLabel: 'Service Desk',
    number: record.number || record.id,
    title: record.projectName || project.name || 'Service Desk',
    client: record.clientName || client.name || 'Cliente não informado',
    contact: text(client.contactPerson, ''),
    monthlyPrice: Number(record.monthlyPrice) || 0,
    contractMonths: months,
    totalPrice: Number(record.contractPrice) || Number(budget.totalPrice) || 0,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt || record.createdAt,
    sections: [
      {
        title: 'Cliente',
        rows: [
          ['Empresa', text(client.name)],
          ['CNPJ', text(client.document)],
          ['Contato', text(client.contactPerson)],
          ['E-mail', text(client.email)],
          ['Telefone', text(client.phone)]
        ]
      },
      {
        title: 'Escopo do serviço',
        rows: [
          ['Projeto', text(project.name)],
          ['Cobertura', text(COVERAGE[coverage] || coverage)],
          ['Usuários atendidos', num(project.generalInfo?.userQuantity)],
          ['Chamados por mês', num(project.generalInfo?.monthlyCalls)],
          ['TMA', project.dimensioning?.tmaMinutes ? `${project.dimensioning.tmaMinutes} min` : '-'],
          ['Prazo do contrato', `${months} meses`]
        ]
      },
      {
        title: 'Resumo financeiro',
        rows: [
          ['Preço mensal', money(record.monthlyPrice)],
          ['Valor do contrato', money(record.contractPrice ?? budget.totalPrice)],
          ['Impostos no contrato', money(budget.taxes?.total)],
          ['Margem líquida', `${(Number(record.marginPct) || 0).toFixed(1).replace('.', ',')}%`],
          ['Equipe', `${num(record.headcount)} pessoas`]
        ]
      }
    ],
    tables: [
      ...(team.length
        ? [{
            title: 'Equipe',
            headers: ['Cargo', 'Nome', 'Qtd.', 'Jornada', 'Horário'],
            widths: [3.2, 2.4, 0.8, 1.1, 2.5],
            alignRight: [2],
            rows: team.map((m) => [
              text(m.role || m.jobPositionId),
              text(m.name, ''),
              num(m.quantity),
              m.workingHours ? `${m.workingHours}h` : '-',
              m.shiftStart && m.shiftEnd ? `${m.shiftStart}-${m.shiftEnd} ${WORK_DAYS[m.workDays] || ''}`.trim() : '-'
            ])
          }]
        : []),
      ...(otherCosts.length
        ? [{
            title: 'Outros custos',
            headers: ['Item', 'Categoria', 'Frequência', 'Valor'],
            widths: [4, 2, 2, 2],
            alignRight: [3],
            rows: otherCosts.map((c) => [text(c.name), text(c.category), text(c.frequency), money(c.value)])
          }]
        : [])
    ]
  };
}

// ------------------------------------------------------------------- NOC/SOC
function fromNoc(record: any): ManagedProposal {
  const noc = record.nocData || {};
  const data = noc.data || {};
  const project = data.project || {};
  const calc = noc.calculations || data.calculations || {};
  const months = Math.max(1, Number(project.contractDuration) || 12);
  const monthly = Number(calc.finalMonthlyPrice) || 0;
  const devices: any[] = Array.isArray(data.devices) ? data.devices : [];
  const team: any[] = Array.isArray(data.team) ? data.team : [];

  return {
    id: record.id,
    source: 'noc',
    calculatorId: 'noc-soc-siem',
    calculatorLabel: 'NOC / SOC / SIEM',
    number: `NOC-${String(record.id).replace(/^noc-/, '').slice(0, 13)}`,
    title: record.title || project.projectName || 'NOC / SOC / SIEM',
    client: record.client || project.clientName || 'Cliente não informado',
    contact: '',
    monthlyPrice: monthly,
    contractMonths: months,
    totalPrice: monthly * months,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt || record.createdAt,
    sections: [
      {
        title: 'Cliente e projeto',
        rows: [
          ['Cliente', text(record.client || project.clientName)],
          ['Projeto', text(project.projectName || record.title)],
          ['Nível de serviço', text(project.serviceLevel)],
          ['Cobertura', text(project.coverage)],
          ['Local', text(project.location)],
          ['Prazo do contrato', `${months} meses`]
        ]
      },
      {
        title: 'Resumo financeiro',
        rows: [
          ['Preço mensal', money(monthly)],
          ['Valor do contrato', money(monthly * months)],
          ['Custo mensal total', money(calc.monthlyTotalCost)],
          ['Custo por dispositivo', money(calc.costPerDevice)],
          ['Dispositivos monitorados', num(data.totalDevices || devices.length)]
        ]
      },
      ...(noc.description ? [{ title: 'Observações', rows: [['Descrição', text(noc.description)] as [string, string]] }] : [])
    ],
    tables: [
      ...(devices.length
        ? [{
            title: 'Dispositivos',
            headers: ['Dispositivo', 'Tipo', 'Qtd.'],
            widths: [5, 3, 1],
            alignRight: [2],
            rows: devices.map((d) => [text(d.name || d.type), text(d.type || d.category), num(d.quantity || 1)])
          }]
        : []),
      ...(team.length
        ? [{
            title: 'Equipe',
            headers: ['Cargo', 'Qtd.'],
            widths: [6, 1],
            alignRight: [1],
            rows: team.map((m) => [text(m.role || m.name), num(m.quantity || 1)])
          }]
        : [])
    ]
  };
}

// ----------------------------------------------------------------- Impressão
function fromPrinter(record: any): ManagedProposal {
  const specs = record.technicalSpecs || {};
  const equipments: any[] = Array.isArray(specs.equipments) ? specs.equipments : (Array.isArray(specs.items) ? specs.items : []);
  const cd = record.clientData || {};
  const monthlyFromItems = equipments.reduce((sum, e) => sum + (Number(e.custoMensal) || 0), 0);
  const monthly = Number(specs.custoMensalTotal) || Number(specs.monthlyPrice) || monthlyFromItems;
  const months = Math.max(1, Number(specs.contractDurationMonths) || Math.max(0, ...equipments.map((e) => Number(e.prazoContrato) || 0)) || 12);
  const volume = Number(specs.volumeTotalMensal) || equipments.reduce((s, e) => s + (Number(e.volumeMensal) || 0), 0);

  return {
    id: record.id,
    source: 'printer',
    calculatorId: 'outsourcing-impressao',
    calculatorLabel: 'Outsourcing de Impressão',
    number: `IMP-${String(record.id).split('-').slice(-2).join('').slice(0, 12).toUpperCase()}`,
    title: record.name || cd.nomeProjeto || 'Outsourcing de Impressão',
    client: record.clientName || cd.razaoSocial || 'Cliente não informado',
    contact: text(cd.nomeContato, ''),
    monthlyPrice: monthly,
    contractMonths: months,
    totalPrice: monthly * months,
    createdAt: record.date,
    updatedAt: record.updatedAt || record.date,
    sections: [
      {
        title: 'Cliente',
        rows: [
          ['Empresa', text(cd.razaoSocial || record.clientName)],
          ['Contato', text(cd.nomeContato)],
          ['E-mail', text(cd.emailCliente)],
          ['Telefone', text(cd.telefoneCliente)],
          ['Gerente de contas', text(cd.nomeGerente)]
        ]
      },
      {
        title: 'Resumo financeiro',
        rows: [
          ['Preço mensal', money(monthly)],
          ['Valor do contrato', money(monthly * months)],
          ['Prazo do contrato', `${months} meses`],
          ['Volume mensal', `${num(volume)} páginas`],
          ['Regime tributário', text(specs.regimeTributario)]
        ]
      }
    ],
    tables: equipments.length
      ? [{
          title: 'Equipamentos',
          headers: ['Equipamento', 'Tipo', 'Páginas/mês', 'Custo/pág.', 'Mensal'],
          widths: [3.2, 2, 1.6, 1.4, 1.8],
          alignRight: [2, 3, 4],
          rows: equipments.map((e) => [
            text([e.marca, e.modelo].filter(Boolean).join(' ') || e.tipo),
            text(e.tipo),
            num(e.volumeMensal),
            money(e.custoPorPagina),
            money(e.custoMensal)
          ])
        }]
      : []
  };
}

/** Todas as propostas de serviços gerenciados, mais recentes primeiro. */
export function listManagedProposals(): ManagedProposal[] {
  const sd = readJson(SD_KEY).filter((r) => r?.id && r?.data).map(fromServiceDesk);
  const noc = readJson(NOC_KEY).filter((r) => r?.id && r?.type === 'noc').map(fromNoc);
  const printer = readJson(PRINTER_KEY).filter((r) => r?.id).map(fromPrinter);
  return [...sd, ...noc, ...printer].sort(
    (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
  );
}

export function deleteManagedProposal(proposal: Pick<ManagedProposal, 'id' | 'source'>): void {
  const key = proposal.source === 'service-desk' ? SD_KEY : proposal.source === 'noc' ? NOC_KEY : PRINTER_KEY;
  writeJson(key, readJson(key).filter((r) => r?.id !== proposal.id));
  if (proposal.source === 'printer') {
    try { window.localStorage.removeItem(`printer-outsourcing-pdf-${proposal.id}`); } catch { /* ignore */ }
  }
}

// ------------------------------------------------------- pedido de edição
/** Pede à calculadora que abra já com a proposta carregada para edição. */
export function requestProposalEdit(source: ManagedSource, id: string) {
  window.localStorage.setItem(EDIT_REQUEST_KEY, JSON.stringify({ source, id, at: Date.now() }));
}

/**
 * Lê o pedido de edição desta calculadora, se houver.
 * O pedido é marcado como consumido, mas continua válido por alguns segundos:
 * no modo estrito do React os efeitos rodam duas vezes ao montar.
 */
export function takeProposalEditRequest(source: ManagedSource): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const request = JSON.parse(window.localStorage.getItem(EDIT_REQUEST_KEY) || 'null');
    if (!request || request.source !== source) return null;
    const now = Date.now();
    // Pedido antigo (mais de 5 min) é ignorado.
    if (now - Number(request.at || 0) > 5 * 60 * 1000) {
      window.localStorage.removeItem(EDIT_REQUEST_KEY);
      return null;
    }
    if (request.consumedAt) {
      if (now - Number(request.consumedAt) > 3000) {
        window.localStorage.removeItem(EDIT_REQUEST_KEY);
        return null;
      }
    } else {
      window.localStorage.setItem(EDIT_REQUEST_KEY, JSON.stringify({ ...request, consumedAt: now }));
    }
    return String(request.id);
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------- PDF
const INK: [number, number, number] = [17, 24, 39];
const MUTED: [number, number, number] = [100, 116, 139];
const LINE: [number, number, number] = [226, 232, 240];
const ACCENT: [number, number, number] = [234, 88, 12];
const SOFT: [number, number, number] = [248, 250, 252];

/** Monta o PDF estruturado da proposta (A4). */
export function buildManagedProposalPdf(p: ManagedProposal): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const contentW = W - M * 2;
  let y = 0;

  const ensure = (needed: number) => {
    if (y + needed > H - 18) {
      doc.addPage();
      y = 20;
    }
  };

  // Cabeçalho
  doc.setFillColor(...ACCENT);
  doc.rect(0, 0, W, 4, 'F');
  doc.setTextColor(...MUTED);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(p.calculatorLabel.toUpperCase(), M, 16);
  doc.setTextColor(...INK);
  doc.setFontSize(20);
  doc.text('Proposta Comercial', M, 25);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text(`Nº ${p.number}`, W - M, 16, { align: 'right' });
  doc.text(`Emitida em ${dateBR(p.updatedAt)}`, W - M, 22, { align: 'right' });
  doc.setTextColor(...INK);
  doc.setFontSize(12);
  const titleLines = doc.splitTextToSize(`${p.title} - ${p.client}`, contentW);
  doc.text(titleLines, M, 33);
  y = 33 + titleLines.length * 5.5 + 3;

  // Destaques
  const boxes: Array<[string, string]> = [
    ['Preço mensal', money(p.monthlyPrice)],
    ['Prazo', `${p.contractMonths} meses`],
    ['Valor do contrato', money(p.totalPrice)]
  ];
  const gap = 4;
  const boxW = (contentW - gap * 2) / 3;
  boxes.forEach(([label, value], i) => {
    const x = M + i * (boxW + gap);
    doc.setFillColor(...SOFT);
    doc.setDrawColor(...LINE);
    doc.roundedRect(x, y, boxW, 18, 2, 2, 'FD');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x + 4, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...INK);
    doc.text(value, x + 4, y + 13.5);
    doc.setFont('helvetica', 'normal');
  });
  y += 26;

  const sectionTitle = (title: string) => {
    ensure(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(title, M, y);
    doc.setDrawColor(...LINE);
    doc.line(M, y + 2, W - M, y + 2);
    doc.setFont('helvetica', 'normal');
    y += 8;
  };

  // Seções chave/valor em duas colunas
  p.sections.forEach((section) => {
    const rows = section.rows.filter(([, v]) => v && v !== '-');
    if (rows.length === 0) return;
    sectionTitle(section.title);
    const colW = contentW / 2;
    for (let i = 0; i < rows.length; i += 2) {
      ensure(10);
      [rows[i], rows[i + 1]].forEach((row, c) => {
        if (!row) return;
        const x = M + c * colW;
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(row[0], x, y);
        doc.setFontSize(10);
        doc.setTextColor(...INK);
        const value = doc.splitTextToSize(row[1], colW - 6);
        doc.text(value[0], x, y + 4.5);
      });
      y += 10;
    }
    y += 2;
  });

  // Tabelas
  p.tables.forEach((table) => {
    if (!table.rows.length) return;
    sectionTitle(table.title);
    const total = table.widths.reduce((s, w) => s + w, 0);
    const cols = table.widths.map((w) => (w / total) * contentW);
    const drawHeader = () => {
      doc.setFillColor(...SOFT);
      doc.rect(M, y - 4, contentW, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      let x = M;
      table.headers.forEach((h, i) => {
        const right = table.alignRight?.includes(i);
        doc.text(h, right ? x + cols[i] - 2 : x + 2, y, { align: right ? 'right' : 'left' });
        x += cols[i];
      });
      doc.setFont('helvetica', 'normal');
      y += 6;
    };
    drawHeader();
    table.rows.forEach((row) => {
      if (y + 7 > H - 18) {
        doc.addPage();
        y = 20;
        drawHeader();
      }
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      let x = M;
      row.forEach((cell, i) => {
        const right = table.alignRight?.includes(i);
        const clipped = doc.splitTextToSize(cell || '', cols[i] - 4)[0] || '';
        doc.text(clipped, right ? x + cols[i] - 2 : x + 2, y, { align: right ? 'right' : 'left' });
        x += cols[i];
      });
      doc.setDrawColor(...LINE);
      doc.line(M, y + 2.5, W - M, y + 2.5);
      y += 7;
    });
    y += 4;
  });

  // Validade e rodapé
  ensure(16);
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(
    doc.splitTextToSize('Valores em reais (BRL), com impostos inclusos conforme o regime tributário configurado. Proposta válida por 30 dias a partir da data de emissão.', contentW),
    M,
    y + 2
  );

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`${p.calculatorLabel} - Nº ${p.number}`, M, H - 8);
    doc.text(`Página ${i} de ${pages}`, W - M, H - 8, { align: 'right' });
  }
  return doc;
}

export function managedProposalFileName(p: ManagedProposal) {
  const slug = `${p.number}-${p.client}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return `proposta-${slug || p.id}.pdf`;
}
