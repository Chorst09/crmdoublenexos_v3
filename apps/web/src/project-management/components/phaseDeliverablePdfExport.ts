import { jsPDF } from 'jspdf';
import { getEvidenceUrls } from './phaseDeliverableEvidence';
import type { Space } from '../types';
import type { PhaseDeliverable, DeliverableStatus } from './PhaseDeliverablesManager';

const STATUS_META: Record<DeliverableStatus, { label: string; rgb: [number, number, number] }> = {
  RASCUNHO: { label: 'EM PREPARAÇÃO', rgb: [100, 116, 139] },
  ENVIADO_ACEITE: { label: 'AGUARDANDO ACEITE', rgb: [217, 119, 6] },
  ACEITO: { label: 'ACEITO PELO CLIENTE', rgb: [22, 163, 74] },
  ACEITO_RESSALVAS: { label: 'ACEITO COM RESSALVAS', rgb: [2, 132, 199] },
  RECUSADO: { label: 'RECUSADO / RETRABALHO', rgb: [220, 38, 38] }
};

export function exportPhaseDeliverablesPdf(project: Space, items: PhaseDeliverable[]) {
  if (!items || items.length === 0) return;

  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;

  items.forEach((item, index) => {
    if (index > 0) pdf.addPage();
    let y = 16;

    const newPageIfNeeded = (needed = 24) => {
      if (y + needed > pageH - 22) {
        pdf.addPage();
        y = 18;
      }
    };

    const sectionHeader = (num: string, title: string) => {
      newPageIfNeeded(20);
      pdf.setFillColor(15, 39, 68);
      pdf.rect(margin, y, contentW, 7.5, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.text(`${num}  ${title.toUpperCase()}`, margin + 3, y + 5.2);
      y += 11;
    };

    // Cabeçalho Institucional (padrão Relatório Executivo)
    pdf.setFillColor(15, 39, 68);
    pdf.rect(0, 0, pageW, 28, 'F');

    pdf.setTextColor(125, 179, 219);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.text('GESTÃO DE PROJETOS / TERMO DE ENTREGA E ACEITE DE FASE (TRD)', margin, 8);

    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(13);
    pdf.text(project.name || 'Projeto', margin, 15.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.text(
      `Cliente: ${project.client || 'Não informado'}  |  Entrega: ${item.code} (${item.version || 'v1.0'})  |  Emissão: ${new Date().toLocaleDateString('pt-BR')}`,
      margin,
      22.5
    );

    // Badge de Status no canto direito do cabeçalho
    const st = STATUS_META[item.status] || STATUS_META.RASCUNHO;
    pdf.setFillColor(st.rgb[0], st.rgb[1], st.rgb[2]);
    pdf.roundedRect(pageW - margin - 48, 6, 48, 7, 1.5, 1.5, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text(st.label, pageW - margin - 24, 10.6, { align: 'center' });

    y = 35;

    // 01. IDENTIFICAÇÃO DA ENTREGA
    sectionHeader('01', 'Identificação da Entrega');
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.rect(margin, y, contentW, 28, 'FD');

    const drawField = (label: string, value: string, x: number, fy: number, maxW = 80) => {
      pdf.setTextColor(100, 116, 139);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.text(label.toUpperCase(), x, fy);

      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      const lines = pdf.splitTextToSize(value || '—', maxW);
      pdf.text(lines.slice(0, 2), x, fy + 4.2);
    };

    drawField('Título da Entrega', item.title, margin + 4, y + 6, 110);
    drawField('Código / Versão', `${item.code} (${item.version || 'v1.0'})`, margin + 122, y + 6, 55);
    drawField('Fase Vinculada', item.phaseName || 'Não vinculada', margin + 4, y + 18, 82);
    drawField('Responsável Interno', item.responsibleName || '—', margin + 90, y + 18, 45);
    drawField('Data da Entrega', item.deliveredDate || '—', margin + 140, y + 18, 38);

    y += 34;

    // 02. ESCOPO ENTREGUE & EVIDÊNCIAS
    sectionHeader('02', 'Escopo Entregue & Evidências Técnicas');
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    const scopeLines = pdf.splitTextToSize(item.scopeDescription || 'Sem descrição detalhada informada.', contentW - 4);
    newPageIfNeeded(scopeLines.length * 4.5 + 14);
    pdf.text(scopeLines, margin + 2, y);
    y += scopeLines.length * 4.5 + 4;

    getEvidenceUrls(item).forEach((url, evidenceIndex) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(37, 99, 235);
      const lines = pdf.splitTextToSize(`Evidência ${evidenceIndex + 1}: ${url}`, contentW - 4);
      lines.forEach((line: string) => {
        newPageIfNeeded(6);
        pdf.text(line, margin + 2, y);
        pdf.link(margin + 2, y - 3, Math.min(pdf.getTextWidth(line), contentW - 4), 4, { url });
        y += 4.5;
      });
      y += 2;
    });
    y += 2;

    // 03. CRITÉRIOS DE ACEITE
    sectionHeader('03', 'Critérios de Aceite Avaliados');
    pdf.setFillColor(241, 245, 249);
    pdf.setDrawColor(203, 213, 225);
    pdf.rect(margin, y, contentW, 7, 'FD');
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.text('Critério de Validação', margin + 3, y + 4.8);
    pdf.text('Situação', margin + contentW - 22, y + 4.8);
    y += 7;

    if (!item.criteria || item.criteria.length === 0) {
      pdf.rect(margin, y, contentW, 8, 'D');
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor(100, 116, 139);
      pdf.text('Nenhum critério cadastrado.', margin + 3, y + 5.2);
      y += 10;
    } else {
      item.criteria.forEach((c) => {
        const cLines = pdf.splitTextToSize(c.description || '', contentW - 42);
        const rowH = Math.max(7, cLines.length * 4.2 + 3);
        newPageIfNeeded(rowH + 4);
        pdf.setDrawColor(226, 232, 240);
        pdf.rect(margin, y, contentW, rowH, 'D');

        pdf.setTextColor(15, 23, 42);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.text(cLines, margin + 3, y + 4.6);

        const cStatus =
          c.status === 'ATENDIDO'
            ? { text: 'ATENDIDO', color: [22, 163, 74] as [number, number, number] }
            : c.status === 'NAO_ATENDIDO'
              ? { text: 'NÃO ATENDIDO', color: [220, 38, 38] as [number, number, number] }
              : { text: 'PENDENTE', color: [217, 119, 6] as [number, number, number] };

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);
        pdf.setTextColor(cStatus.color[0], cStatus.color[1], cStatus.color[2]);
        pdf.text(cStatus.text, margin + contentW - 3, y + 4.6, { align: 'right' });

        y += rowH;
      });
      y += 6;
    }

    // 04. ACEITE FORMAL DO CLIENTE
    sectionHeader('04', 'Registro de Aceite Formal do Cliente');
    newPageIfNeeded(38);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.rect(margin, y, contentW, 24, 'FD');

    drawField('Aprovador pelo Cliente', item.clientApproverName || 'Não informado', margin + 4, y + 6, 65);
    drawField('Cargo / Área', item.clientApproverRole || '—', margin + 74, y + 6, 45);
    drawField('Data do Aceite', item.acceptanceDate || '—', margin + 124, y + 6, 45);
    drawField('Parecer / Observações / Ressalvas', item.clientFeedback || 'Sem observações adicionais.', margin + 4, y + 16, contentW - 8);
    y += 32;

    // Bloco de Assinaturas
    newPageIfNeeded(32);
    y += 10;
    pdf.setDrawColor(71, 85, 105);
    pdf.line(margin + 4, y, margin + 82, y);
    pdf.line(margin + contentW - 82, y, margin + contentW - 4, y);

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.text(item.clientApproverName || 'Responsável pelo Aceite (Cliente)', margin + 43, y + 5, { align: 'center' });
    pdf.text(item.responsibleName || 'Gerente de Projetos', margin + contentW - 43, y + 5, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(project.client || 'Cliente', margin + 43, y + 9, { align: 'center' });
    pdf.text('Responsável pela Entrega', margin + contentW - 43, y + 9, { align: 'center' });

    // Rodapé
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    pdf.text(
      `Documento gerado pelo módulo Gestão de Projetos • ${project.name} • Página ${index + 1} de ${items.length}`,
      pageW / 2,
      pageH - 8,
      { align: 'center' }
    );
  });

  const fileSlug = items.length === 1 ? `${items[0].code}_${project.name}` : `Entregas_Selecionadas_${project.name}`;
  pdf.save(`Termo_Aceite_${fileSlug.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`);
}
