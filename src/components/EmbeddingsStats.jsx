'use client';

import useEmbeddingsDB, { useEmbeddingsUpdateListener } from '@/hooks/useEmbeddingsDB';
import { useCallback, useEffect, useState } from 'react';

/**
 * Componente que mostra estatísticas do banco de embeddings
 */
export function EmbeddingsStats() {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const { getStats, clearAll } = useEmbeddingsDB();

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getStats();
      setStats(data);
      setLastUpdate(new Date());
    } catch (e) {
      console.error('Erro ao buscar estatísticas:', e);
    }
    setIsLoading(false);
  }, [getStats]);

  // Buscar stats no mount
  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Escutar atualizações do IndexedDB de outros componentes
  useEmbeddingsUpdateListener(fetchStats);

  const handleClear = async () => {
    if (confirm('Limpar todos os embeddings armazenados?')) {
      await clearAll();
      await fetchStats();
    }
  };

  if (isLoading) {
    return (
      <div className="panel">
        <div className="panel-header">
          <span>💾</span>
          <span>Banco de Embeddings</span>
        </div>
        <div className="flex justify-center py-4">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <span>💾</span>
        <span>Banco de Embeddings</span>
        {stats?.gameEmbeddings > 0 && (
          <span className="ml-auto text-xs bg-green-600/20 text-green-400 px-2 py-0.5 rounded-full w-[31%]">
            Cache Ativo
          </span>
        )}
      </div>

      <div className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-400">Jogos armazenados:</span>
          <span className="text-white font-medium">{stats?.gameEmbeddings || 0}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Perfis de usuário:</span>
          <span className="text-white font-medium">{stats?.userProfiles || 0}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Dimensão do vetor:</span>
          <span className="text-white font-medium">{stats?.embeddingDimension || '-'}</span>
        </div>
        {lastUpdate && (
          <div className="flex justify-between">
            <span className="text-gray-400">Última verificação:</span>
            <span className="text-gray-500 text-xs">{lastUpdate.toLocaleTimeString()}</span>
          </div>
        )}
      </div>

      {stats?.gameEmbeddings > 0 && (
        <div className="mt-3 p-2 bg-green-900/10 border border-green-800/30 rounded-lg">
          <p className="text-xs text-green-400">
            ⚡ Cache ativo! Próximas sessões usarão embeddings pré-calculados.
          </p>
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-gray-700">
        <p className="text-xs text-gray-500 mb-3">
          Embeddings são salvos no IndexedDB do browser para acelerar recomendações futuras.
        </p>
        <div className="flex gap-2">
          <button
            onClick={fetchStats}
            className="btn-secondary text-sm flex-1"
          >
            🔄 Atualizar
          </button>
          <button
            onClick={handleClear}
            className="py-2 px-4 text-sm text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded-lg transition-colors"
          >
            🗑️ Limpar
          </button>
        </div>
      </div>
    </div>
  );
}

export default EmbeddingsStats;
