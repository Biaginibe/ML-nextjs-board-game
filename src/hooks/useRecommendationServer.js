'use client';

import { useState, useCallback } from 'react';

/**
 * Hook para gerenciar recomendações usando APIs server-side
 * 
 * Toda a lógica pesada (TensorFlow, embeddings) roda no servidor,
 * o cliente apenas faz requisições HTTP.
 */
export function useRecommendationServer() {
  const [isLoading, setIsLoading] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState(null);
  const [trainingLogs, setTrainingLogs] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [error, setError] = useState(null);
  const [hasModel, setHasModel] = useState(false);

  /**
   * Treinar modelo no servidor com os jogos do usuário
   */
  const train = useCallback(async (playedGames, options = {}) => {
    try {
      setIsTraining(true);
      setTrainingLogs([]);
      setError(null);

      const playedGameIds = playedGames.map(g => g.id);
      
      if (playedGameIds.length < 3) {
        setError('Selecione pelo menos 3 jogos para treinar o modelo');
        setIsTraining(false);
        return null;
      }

      // Simular progresso enquanto treina no servidor
      const progressInterval = setInterval(() => {
        setTrainingProgress(prev => ({
          epoch: (prev?.epoch || 0) + 1,
          totalEpochs: options.epochs || 30,
          status: 'training',
        }));
      }, 500);

      const response = await fetch('/api/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          playedGameIds,
          epochs: options.epochs || 30,
        }),
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao treinar modelo');
      }

      const result = await response.json();
      
      setTrainingLogs(result.trainingLogs || []);
      setRecommendations(result.recommendations || []);
      setHasModel(true);
      setIsTraining(false);
      setTrainingProgress(null);

      console.log('Modelo treinado no servidor:', result.stats);
      return result;
    } catch (e) {
      setError('Erro ao treinar modelo: ' + e.message);
      setIsTraining(false);
      setTrainingProgress(null);
      return null;
    }
  }, []);

  /**
   * Obter recomendações rápidas (sem treinar modelo)
   * Usa similaridade por cosseno com embeddings pré-calculados
   */
  const getRecommendations = useCallback(async (playedGames, topN = 20) => {
    try {
      setIsLoading(true);
      setError(null);

      const playedGameIds = playedGames.map(g => g.id);
      
      if (playedGameIds.length === 0) {
        setError('Selecione pelo menos 1 jogo');
        setIsLoading(false);
        return [];
      }

      const response = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playedGameIds, topN }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao obter recomendações');
      }

      const result = await response.json();
      setRecommendations(result.recommendations || []);
      setIsLoading(false);

      return result.recommendations;
    } catch (e) {
      setError('Erro ao obter recomendações: ' + e.message);
      setIsLoading(false);
      return [];
    }
  }, []);

  /**
   * Gerar embeddings no servidor (útil para pré-processamento)
   */
  const generateEmbeddings = useCallback(async (gameIds = null) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameIds }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao gerar embeddings');
      }

      const result = await response.json();
      setIsLoading(false);

      console.log('Embeddings gerados:', result);
      return result;
    } catch (e) {
      setError('Erro ao gerar embeddings: ' + e.message);
      setIsLoading(false);
      return null;
    }
  }, []);

  /**
   * Limpar estado
   */
  const reset = useCallback(() => {
    setRecommendations([]);
    setTrainingLogs([]);
    setTrainingProgress(null);
    setError(null);
    setHasModel(false);
  }, []);

  return {
    // Estado
    isLoading,
    isTraining,
    trainingProgress,
    trainingLogs,
    recommendations,
    error,
    hasModel,
    tfBackend: 'server', // Sempre roda no servidor
    
    // Ações
    train,
    getRecommendations,
    generateEmbeddings,
    reset,
    
    // Compatibilidade com hook antigo
    initTensorFlow: async () => 'server',
    loadData: async () => ({}),
  };
}

export default useRecommendationServer;
