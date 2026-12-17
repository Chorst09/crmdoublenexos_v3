// Entry da calculadora Outsourcing de Impressão no CRM (staging).
// PrinterModuleWrapper é o entry real portado do SistemaPre_Dev
// (dados do cliente -> PrinterOutsourcingModule -> calculadora/gestão).
export { PrinterModuleWrapper } from './PrinterModuleWrapper';
export { PrinterOutsourcingModule } from './PrinterOutsourcingModule';
export { PrinterCalculatorModule } from './PrinterCalculatorModule';
export type { Printer, Suprimento } from './types';
