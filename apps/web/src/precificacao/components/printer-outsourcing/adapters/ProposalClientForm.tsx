import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Building, User, Phone, Mail, FileText, Save, X } from 'lucide-react';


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

interface ProposalClientFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ClientData) => void;
  initialData?: Partial<ClientData>;
  isLoading?: boolean;
}

export function ProposalClientForm({ 
  isOpen, 
  onClose, 
  onSubmit, 
  initialData,
  isLoading = false
}: ProposalClientFormProps) {
  
  // Porte CRM: react-hook-form/zod substituídos por estado controlado,
  // mantendo campos e mensagens de validação originais.
  const empty: ClientData = {
    razaoSocial: '', nomeContato: '', telefoneCliente: '', emailCliente: '',
    nomeProjeto: '', nomeGerente: '', telefoneGerente: '', emailGerente: '',
  };
  const [values, setValues] = useState<ClientData>({ ...empty, ...initialData });
  const [errors, setErrors] = useState<Partial<Record<keyof ClientData, string>>>({});
  const reset = () => { setValues({ ...empty, ...initialData }); setErrors({}); };
  const field = (name: keyof ClientData) => ({
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  const handleSubmit = (fn: (data: ClientData) => void) => (e: React.FormEvent) => {
    e.preventDefault();
    const required: [keyof ClientData, string][] = [
      ['razaoSocial', 'Razão social é obrigatória'],
      ['nomeContato', 'Nome do contato é obrigatório'],
      ['telefoneCliente', 'Telefone do cliente é obrigatório'],
      ['nomeProjeto', 'Nome do projeto é obrigatório'],
      ['nomeGerente', 'Nome do gerente é obrigatório'],
      ['telefoneGerente', 'Telefone do gerente é obrigatório'],
    ];
    const next: Partial<Record<keyof ClientData, string>> = {};
    for (const [k, msg] of required) if (!values[k].trim()) next[k] = msg;
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(values.emailCliente)) next.emailCliente = 'Email do cliente inválido';
    if (!emailRe.test(values.emailGerente)) next.emailGerente = 'Email do gerente inválido';
    setErrors(next);
    if (Object.keys(next).length === 0) fn(values);
  };

  const handleFormSubmit = (data: ClientData) => {
    onSubmit(data);
    reset();
  };

  const handleCancel = () => {
    reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2 text-xl">
            <FileText className="h-6 w-6" />
            <span>Dados da Proposta</span>
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Preencha os dados do cliente e gerente de contas para criar a proposta
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Dados do Cliente */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Building className="h-5 w-5 text-blue-500" />
                  <span>Dados do Cliente</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="razaoSocial">Razão Social *</Label>
                  <Input
                    id="razaoSocial"
                    {...field('razaoSocial')}
                    placeholder="Ex: Empresa ABC Ltda"
                    className={errors.razaoSocial ? 'border-red-500' : ''}
                  />
                  {errors.razaoSocial && (
                    <p className="text-sm text-red-500 mt-1">{errors.razaoSocial}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="nomeContato">Nome do Contato *</Label>
                  <Input
                    id="nomeContato"
                    {...field('nomeContato')}
                    placeholder="Ex: João Silva"
                    className={errors.nomeContato ? 'border-red-500' : ''}
                  />
                  {errors.nomeContato && (
                    <p className="text-sm text-red-500 mt-1">{errors.nomeContato}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="telefoneCliente">Telefone *</Label>
                    <Input
                      id="telefoneCliente"
                      {...field('telefoneCliente')}
                      placeholder="(11) 99999-9999"
                      className={errors.telefoneCliente ? 'border-red-500' : ''}
                    />
                    {errors.telefoneCliente && (
                      <p className="text-sm text-red-500 mt-1">{errors.telefoneCliente}</p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="emailCliente">Email *</Label>
                    <Input
                      id="emailCliente"
                      type="email"
                      {...field('emailCliente')}
                      placeholder="contato@empresa.com"
                      className={errors.emailCliente ? 'border-red-500' : ''}
                    />
                    {errors.emailCliente && (
                      <p className="text-sm text-red-500 mt-1">{errors.emailCliente}</p>
                    )}
                  </div>
                </div>

                <div>
                  <Label htmlFor="nomeProjeto">Nome do Projeto *</Label>
                  <Input
                    id="nomeProjeto"
                    {...field('nomeProjeto')}
                    placeholder="Ex: Migração para Cloud"
                    className={errors.nomeProjeto ? 'border-red-500' : ''}
                  />
                  {errors.nomeProjeto && (
                    <p className="text-sm text-red-500 mt-1">{errors.nomeProjeto}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Dados do Gerente de Contas */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <User className="h-5 w-5 text-green-500" />
                  <span>Gerente de Contas</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="nomeGerente">Nome do Gerente *</Label>
                  <Input
                    id="nomeGerente"
                    {...field('nomeGerente')}
                    placeholder="Ex: Maria Santos"
                    className={errors.nomeGerente ? 'border-red-500' : ''}
                  />
                  {errors.nomeGerente && (
                    <p className="text-sm text-red-500 mt-1">{errors.nomeGerente}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="telefoneGerente">Telefone *</Label>
                    <Input
                      id="telefoneGerente"
                      {...field('telefoneGerente')}
                      placeholder="(11) 88888-8888"
                      className={errors.telefoneGerente ? 'border-red-500' : ''}
                    />
                    {errors.telefoneGerente && (
                      <p className="text-sm text-red-500 mt-1">{errors.telefoneGerente}</p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="emailGerente">Email *</Label>
                    <Input
                      id="emailGerente"
                      type="email"
                      {...field('emailGerente')}
                      placeholder="gerente@empresa.com"
                      className={errors.emailGerente ? 'border-red-500' : ''}
                    />
                    {errors.emailGerente && (
                      <p className="text-sm text-red-500 mt-1">{errors.emailGerente}</p>
                    )}
                  </div>
                </div>

                {/* Informações Adicionais */}
                <div className="mt-6 p-4 bg-muted rounded-lg">
                  <h4 className="font-medium text-sm mb-2">Informações Importantes:</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• O gerente de contas será o responsável pelo acompanhamento da proposta</li>
                    <li>• Todos os campos marcados com * são obrigatórios</li>
                    <li>• Os dados serão utilizados para gerar a proposta comercial</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Botões de Ação */}
          <div className="flex justify-end space-x-4 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              className="flex items-center space-x-2"
            >
              <X className="h-4 w-4" />
              <span>Cancelar</span>
            </Button>
            
            <Button
              type="submit"
              className="flex items-center space-x-2"
              disabled={isLoading}
            >
              <Save className="h-4 w-4" />
              <span>{isLoading ? 'Gerando PDF...' : 'Criar Proposta'}</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}