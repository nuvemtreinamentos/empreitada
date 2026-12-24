import React from 'react';
import { LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const buttonClass = 'px-4 py-2 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 rounded-full text-sm font-medium transition shadow-xs cursor-pointer flex items-center gap-1.5';

/** Replaces the dashboard while account data is unavailable, so nothing empty can be saved over it. */
export const AccountDataError: React.FC = () => {
  const { user, syncError, authError, retrySync, signOut } = useAuth();
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4">
        <h1 className="text-lg font-bold text-slate-900">Você entrou, mas os dados não foram carregados</h1>
        <p className="text-sm text-slate-600">{user?.email}</p>
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{syncError}</p>
        {authError && <p role="alert" className="text-sm text-red-900">{authError}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => void signOut()} className={buttonClass}>
            <LogOut className="w-4 h-4" />
            <span>Sair</span>
          </button>
          <button type="button" onClick={retrySync} className={buttonClass}>
            <RefreshCw className="w-4 h-4" />
            <span>Tentar novamente</span>
          </button>
        </div>
      </div>
    </main>
  );
};
