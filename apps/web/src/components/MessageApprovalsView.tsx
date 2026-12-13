import React, { useState } from 'react';
import { MessageCircle, Mail, CheckCircle2, Lock, AlertCircle, Send } from 'lucide-react';
import { ProjectSummary } from './ProjectListView';

interface PendingMessage {
  id: string;
  recipientName: string;
  recipientContact: string;
  channel: 'WhatsApp' | 'Email';
  subject: string;
  content: string;
  materialName: string;
  supplierName: string;
  status: 'PendingApproval' | 'Sent';
}

interface MessageApprovalsViewProps {
  project?: ProjectSummary | null;
}

export const MessageApprovalsView: React.FC<MessageApprovalsViewProps> = ({ project }) => {
  // If project has materials or suppliers from wizard, dynamically generate tailored draft messages
  const initialMessages: PendingMessage[] = project?.materials && project.materials.length > 0
    ? project.materials.slice(0, 3).map((mat, i) => {
        const isWhatsapp = i % 2 === 0;
        const supplierName = (project.preferredSuppliers && project.preferredSuppliers[i]?.name) || `Fornecedor Especializado ${mat.category}`;
        const recipientContact = isWhatsapp ? '+55 19 98765-4321' : 'comercial@fornecedor.com.br';
        return {
          id: `msg-${mat.id || i}`,
          recipientName: supplierName,
          recipientContact,
          channel: isWhatsapp ? 'WhatsApp' : 'Email',
          subject: `Cotação de ${mat.name} (${project.name || 'Obra'})`,
          content: isWhatsapp
            ? `Olá! Aqui é da equipe da obra ${project.name || 'Construção'}. Gostaríamos de cotar ${mat.quantity} ${mat.unit} de ${mat.name} para entrega em ${project.location || 'Campinas/SP'}. Qual o melhor prazo e condição de faturamento?`
            : `Prezados,\nSolicitamos cotação para fornecimento de ${mat.quantity} ${mat.unit} de ${mat.name} para a obra ${project.name || 'Construção'} em ${project.location || 'Campinas/SP'}. Favor enviar proposta com frete e prazo de entrega.`,
          materialName: mat.name,
          supplierName,
          status: 'PendingApproval'
        };
      })
    : [];

  const [messages, setMessages] = useState<PendingMessage[]>(initialMessages);

  const [notification, setNotification] = useState<string | null>(null);

  const handleApprove = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, status: 'Sent' } : m))
    );
    setNotification('Mensagem aprovada com sucesso e transmitida pelo canal seguro!');
    setTimeout(() => setNotification(null), 4000);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Fila de Aprovação de Mensagens & Cotações</h2>
          <p className="text-xs text-slate-500">
            Controle estrito de envio: Mensagens geradas pelo assistente de IA requerem aprovação humana obrigatória.
          </p>
        </div>
        <div className="flex items-center space-x-1.5 bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full text-xs font-semibold border border-emerald-200">
          <Lock className="h-3.5 w-3.5 text-emerald-600" />
          <span>Segurança Ativa & LGPD</span>
        </div>
      </div>

      <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs flex items-center space-x-2">
        <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
        <div>
          <strong>Regra Inegociável:</strong> Nenhum dado sensível de operários (CPF, telefones pessoais) é enviado a terceiros, e nenhuma comunicação ou pedido financeiro ocorre de forma autônoma sem seu clique de confirmação.
        </div>
      </div>

      {notification && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center space-x-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{notification}</span>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl p-8 text-center space-y-2">
          <MessageCircle className="h-6 w-6 text-slate-400 mx-auto" />
          <h4 className="text-sm font-bold text-slate-800">Nenhuma cotação pendente</h4>
          <p className="text-xs text-slate-500">
            Você pode gerar mensagens de cotação diretamente a partir dos materiais e esquadrias da obra na aba 'Materiais & Suprimentos'.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((msg) => (
            <div key={msg.id} className="border rounded-xl p-4 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <div className="flex items-center space-x-2">
                  {msg.channel === 'WhatsApp' ? (
                    <span className="flex items-center space-x-1 text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-xs font-semibold">
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp Cloud API</span>
                    </span>
                  ) : (
                    <span className="flex items-center space-x-1 text-blue-700 bg-blue-100 px-2 py-0.5 rounded text-xs font-semibold">
                      <Mail className="h-3.5 w-3.5" />
                      <span>Email Comercial</span>
                    </span>
                  )}
                  <span className="text-xs text-slate-500 font-medium">Destinatário: {msg.recipientName} ({msg.recipientContact})</span>
                </div>

                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    msg.status === 'Sent' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {msg.status === 'Sent' ? 'ENVIADO' : 'AGUARDANDO APROVAÇÃO'}
                </span>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-700 block mb-1">Assunto: {msg.subject}</span>
                <div className="bg-white p-3 rounded-lg border text-xs font-mono text-slate-700 whitespace-pre-wrap">
                  {msg.content}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">
                  Item Vinculado: <strong>{msg.materialName}</strong> ({msg.supplierName})
                </span>

                {msg.status === 'PendingApproval' ? (
                  <button
                    onClick={() => handleApprove(msg.id)}
                    className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Aprovar & Enviar Imediatamente</span>
                  </button>
                ) : (
                  <div className="flex items-center space-x-1 text-emerald-700 text-xs font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Transmitido com Sucesso</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
