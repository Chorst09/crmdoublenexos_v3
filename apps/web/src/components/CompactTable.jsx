import React from 'react';
import './CompactTable.css';

/**
 * Tabela compacta reutilizável com suporte a paginação (M08)
 * 
 * @param {Object} props
 * @param {Array} props.columns - Definição das colunas [{key, label, render, width}]
 * @param {Array} props.data - Dados para exibir
 * @param {Object} props.pagination - Config de paginação {page, limit, total, pages, onPageChange}
 * @param {boolean} props.loading - Estado de carregamento
 * @param {Function} props.onRowClick - Callback ao clicar numa linha
 * @param {string} props.emptyMessage - Mensagem quando não há dados
 * @param {boolean} props.striped - Linhas zebradas (padrão: true)
 * @param {boolean} props.hover - Hover nas linhas (padrão: true)
 */
export function CompactTable({
  columns = [],
  data = [],
  pagination,
  loading = false,
  onRowClick,
  emptyMessage = 'Nenhum registro encontrado',
  striped = true,
  hover = true,
  className = ''
}) {
  const hasActions = columns.some(col => col.key === 'actions');
  
  const handleRowClick = (item, e) => {
    // Não disparar se clicou em botão/link dentro da linha
    if (e.target.closest('button, a')) return;
    if (onRowClick) onRowClick(item);
  };

  const handlePageChange = (newPage) => {
    if (pagination?.onPageChange) {
      pagination.onPageChange(newPage);
    }
  };

  const renderCell = (item, column) => {
    if (column.render) {
      return column.render(item);
    }
    
    const value = item[column.key];
    
    // Formatação automática de tipos comuns
    if (value === null || value === undefined) return '-';
    if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
    if (value instanceof Date) return value.toLocaleDateString('pt-BR');
    if (typeof value === 'number' && column.format === 'currency') {
      return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }
    if (typeof value === 'number' && column.format === 'percent') {
      return `${value.toFixed(1)}%`;
    }
    
    return String(value);
  };

  return (
    <div className={`compact-table-container ${className}`}>
      <div className="compact-table-wrapper">
        <table className={`compact-table ${striped ? 'striped' : ''} ${hover ? 'hover' : ''}`}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  style={{ width: column.width }}
                  className={column.align ? `text-${column.align}` : ''}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="loading-cell">
                  <div className="loading-spinner">
                    <div className="spinner"></div>
                    <span>Carregando...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="empty-cell">
                  <div className="empty-state">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path d="M9 11l3 3L22 4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <p>{emptyMessage}</p>
                  </div>
                </td>
              </tr>
            ) : (
              data.map((item, index) => (
                <tr
                  key={item.id || index}
                  onClick={(e) => handleRowClick(item, e)}
                  className={onRowClick && !hasActions ? 'clickable' : ''}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={column.align ? `text-${column.align}` : ''}
                    >
                      {renderCell(item, column)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && !loading && data.length > 0 && (
        <div className="compact-table-pagination">
          <div className="pagination-info">
            Exibindo{' '}
            <strong>
              {(pagination.page - 1) * pagination.limit + 1}
            </strong>
            {' - '}
            <strong>
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </strong>
            {' de '}
            <strong>{pagination.total}</strong>
            {' registros'}
          </div>

          <div className="pagination-controls">
            <button
              className="pagination-btn"
              disabled={pagination.page === 1}
              onClick={() => handlePageChange(1)}
              title="Primeira página"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M11 19l-7-7 7-7M18 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>

            <button
              className="pagination-btn"
              disabled={pagination.page === 1}
              onClick={() => handlePageChange(pagination.page - 1)}
              title="Página anterior"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>

            <div className="pagination-pages">
              {[...Array(Math.min(5, pagination.pages))].map((_, i) => {
                let pageNum;
                if (pagination.pages <= 5) {
                  pageNum = i + 1;
                } else if (pagination.page <= 3) {
                  pageNum = i + 1;
                } else if (pagination.page >= pagination.pages - 2) {
                  pageNum = pagination.pages - 4 + i;
                } else {
                  pageNum = pagination.page - 2 + i;
                }

                return (
                  <button
                    key={pageNum}
                    className={`pagination-page ${pageNum === pagination.page ? 'active' : ''}`}
                    onClick={() => handlePageChange(pageNum)}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            <button
              className="pagination-btn"
              disabled={pagination.page === pagination.pages}
              onClick={() => handlePageChange(pagination.page + 1)}
              title="Próxima página"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M9 5l7 7-7 7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>

            <button
              className="pagination-btn"
              disabled={pagination.page === pagination.pages}
              onClick={() => handlePageChange(pagination.pages)}
              title="Última página"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M13 5l7 7-7 7M6 5l7 7-7 7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>

          <div className="pagination-limit">
            <label htmlFor="page-limit">Por página:</label>
            <select
              id="page-limit"
              value={pagination.limit}
              onChange={(e) => handlePageChange(1, parseInt(e.target.value))}
            >
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

export default CompactTable;
