// Porte CRM (staging) — substitui, num único adapter local, os módulos de
// PDF do SistemaPre usados pela calculadora:
//   @/components/pdf-generation/simple/SimplePDFGenerator
//   @/components/pdf-generation/viewers/ProposalConfirmation
//   @/lib/pdf/utils/data-mappers  (mapFormClientDataToPDF, createProposalData)
//   @/lib/pdf/types               (ProposalData, ClientData)
//   @/lib/services/pdf-storage-service (blobToBase64, storePDF)
//
// O gerador original (layout completo da proposta) não foi portado: aqui é
// gerado um PDF simples e válido (texto, sem dependências) com cliente,
// equipamentos e totais, para o fluxo salvar/baixar funcionar no CRM.
// Trocar pelo gerador de propostas do CRM quando existir. storePDF grava em
// localStorage (fallback local, sem backend) — pode falhar por quota, e a
// falha é só registrada, como no uso original (fire-and-forget).
import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { ClientData as FormClientData } from './ProposalClientForm';

export interface PDFClientData {
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  projectName: string;
  managerName: string;
  managerPhone: string;
  managerEmail: string;
}

export interface ProposalEquipment {
  id: string;
  model: string;
  brand: string;
  type: string;
  monthlyVolume: number;
  monthlyCost: number;
  pageCost: number;
  contractMonths: number;
  specifications?: Record<string, any>;
}

export interface ProposalData {
  equipments: ProposalEquipment[];
  totalMonthly: number;
  totalAnnual: number;
  totalVolume: number;
}

export function mapFormClientDataToPDF(data: FormClientData): PDFClientData {
  return {
    companyName: data.razaoSocial,
    contactName: data.nomeContato,
    phone: data.telefoneCliente,
    email: data.emailCliente,
    projectName: data.nomeProjeto,
    managerName: data.nomeGerente,
    managerPhone: data.telefoneGerente,
    managerEmail: data.emailGerente,
  };
}

export function createProposalData(
  printers: any[],
  totais: { volumeTotal: number; custoMensal: number; custoAnual: number },
): ProposalData {
  return {
    equipments: printers.map((p) => ({
      id: p.id,
      model: p.modelo || 'N/A',
      brand: p.marca || 'N/A',
      type: p.tipo,
      monthlyVolume: p.volumeMensal,
      monthlyCost: p.custoMensal,
      pageCost: p.custoPorPagina,
      contractMonths: p.prazoContrato,
      specifications: {
        printerId: p.printerId,
        custoAnual: p.custoAnual,
        prazoContrato: p.prazoContrato,
        valorMensalLocacao: p.valorMensalLocacao,
        isFromCatalog: p.isFromCatalog,
      },
    })),
    totalMonthly: totais.custoMensal,
    totalAnnual: totais.custoAnual,
    totalVolume: totais.volumeTotal,
  };
}

const fmtBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function escapePdfText(s: string): string {
  // PDF com fonte padrão (WinAnsi): remove acentos p/ não quebrar o texto.
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildSimplePdf(lines: string[]): Blob {
  const content = [
    'BT /F1 16 Tf 56 780 Td',
    ...lines.map((line, i) =>
      i === 0
        ? `(${escapePdfText(line)}) Tj`
        : `/F1 11 Tf 0 -18 Td (${escapePdfText(line)}) Tj`,
    ),
    'ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
      '/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  pdf +=
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export interface SimplePDFData {
  clientName: string;
  projectName: string;
  totalMonthly: number;
  totalAnnual: number;
  equipments: {
    model: string;
    brand: string;
    type: string;
    monthlyVolume: number;
    monthlyCost: number;
    pageCost: number;
    contractMonths: number;
    details?: any;
  }[];
}

export class SimplePDFGenerator {
  async generateSimplePDF(
    data: SimplePDFData,
  ): Promise<{ blob: Blob; url: string }> {
    const lines = [
      'Proposta - Outsourcing de Impressao',
      '',
      `Cliente: ${data.clientName}`,
      `Projeto: ${data.projectName}`,
      '',
      'Equipamentos:',
      ...data.equipments.map(
        (e) =>
          `- ${e.brand} ${e.model} (${e.type}) - ${e.monthlyVolume} pag/mes, ` +
          `${fmtBRL(e.monthlyCost)}/mes, ${e.contractMonths} meses`,
      ),
      '',
      `Total mensal: ${fmtBRL(data.totalMonthly)}`,
      `Total do contrato: ${fmtBRL(data.totalAnnual)}`,
    ];
    const blob = buildSimplePdf(lines);
    return { blob, url: URL.createObjectURL(blob) };
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function storePDF(quoteId: string, pdfBase64: string): void {
  try {
    window.localStorage.setItem(`printer-outsourcing-pdf-${quoteId}`, pdfBase64);
  } catch (error) {
    console.warn(
      '[printer-outsourcing] PDF não gravado localmente (quota?):',
      error,
    );
  }
}

interface ProposalConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  onViewPDF: () => void;
  onDownloadPDF: () => void;
  onEditProposal: () => void;
  proposalData: ProposalData;
  clientData: PDFClientData;
  pdfUrl: string;
}

export function ProposalConfirmation({
  isOpen,
  onClose,
  onViewPDF,
  onDownloadPDF,
  onEditProposal,
  proposalData,
  clientData,
}: ProposalConfirmationProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Proposta criada</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <p>
            <strong>Cliente:</strong> {clientData.companyName}
          </p>
          <p>
            <strong>Projeto:</strong> {clientData.projectName}
          </p>
          <p>
            <strong>Equipamentos:</strong> {proposalData.equipments.length}
          </p>
          <p>
            <strong>Total mensal:</strong> {fmtBRL(proposalData.totalMonthly)}
          </p>
          <p>
            <strong>Total do contrato:</strong>{' '}
            {fmtBRL(proposalData.totalAnnual)}
          </p>
          <p className="text-muted-foreground">
            Orçamento salvo localmente neste navegador; a integração com a API
            do CRM ainda está pendente.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onEditProposal}>
            Editar
          </Button>
          <Button variant="outline" onClick={onViewPDF}>
            Ver PDF
          </Button>
          <Button onClick={onDownloadPDF}>Baixar PDF</Button>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
