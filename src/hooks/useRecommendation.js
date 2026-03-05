'use client';

import { useEmbeddingsDB } from '@/hooks/useEmbeddingsDB';
import { GameEncoder } from '@/lib/tensorflow/encoder';
import { useCallback, useRef, useState } from 'react';

// Cache para módulos importados dinamicamente
let tfModule = null;
let modelModule = null;

// Carregar TensorFlow.js dinamicamente (só no browser)
async function loadTF() {
  if (!tfModule && typeof window !== 'undefined') {
    tfModule = await import('@tensorflow/tfjs');
  }
  return tfModule;
}

// Carregar módulo do modelo dinamicamente
async function loadModelUtils() {
  if (!modelModule && typeof window !== 'undefined') {
    modelModule = await import('@/lib/tensorflow/model');
  }
  return modelModule;
}

/**
 * Hook para gerenciar recomendações com TensorFlow.js
 */
export function useRecommendation() {
  const [isLoading, setIsLoading] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState(null);
  const [trainingLogs, setTrainingLogs] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [error, setError] = useState(null);
  const [tfBackend, setTfBackend] = useState(null);
  const [cacheStatus, setCacheStatus] = useState(null); // 'loading' | 'cached' | 'computed' | null
  
  const modelRef = useRef(null);
  const encoderRef = useRef(null);
  const gameVectorsRef = useRef(null);
  const gamesRef = useRef(null);

  // Hook para persistir embeddings no IndexedDB
  const { saveGameEmbeddings, loadGameEmbeddings, hasEmbeddings } = useEmbeddingsDB();

  // Inicializar TensorFlow.js
  const initTensorFlow = useCallback(async () => {
    try {
      await loadTF();
      const utils = await loadModelUtils();
      const backend = await utils.ensureTfReady();
      setTfBackend(backend);
      console.log('TensorFlow.js backend:', backend);
      return backend;
    } catch (e) {
      setError('Erro ao inicializar TensorFlow.js: ' + e.message);
      return null;
    }
  }, []);

  // Carregar dados e preparar encoder
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setCacheStatus('loading');
      
      // Carregar metadados e jogos
      const [metaRes, gamesRes] = await Promise.all([
        fetch('/api/metadata'),
        fetch('/api/games?limit=1000'),
      ]);

      const { metadata } = await metaRes.json();
      const { data: games } = await gamesRes.json();

      // Criar encoder
      const encoder = new GameEncoder(metadata);
      encoderRef.current = encoder;
      gamesRef.current = games;

      // Tentar carregar embeddings do IndexedDB
      let gameVectors = null;
      let usedCache = false;
      const hasCachedEmbeddings = await hasEmbeddings();
      
      if (hasCachedEmbeddings) {
        const cachedEmbeddings = await loadGameEmbeddings();
        
        // Verificar se cache está completo e corresponde aos jogos atuais
        if (cachedEmbeddings.length === games.length) {
          // Criar mapa id -> embedding
          const embeddingsMap = new Map(cachedEmbeddings.map(e => [e.id, e.embedding]));
          
          // Reconstruir vetores na mesma ordem dos jogos
          gameVectors = games.map(game => embeddingsMap.get(game.id));
          
          // Verificar se todos os jogos têm embedding
          if (gameVectors.every(v => v !== undefined)) {
            console.log('⚡ Embeddings carregados do IndexedDB (cache):', cachedEmbeddings.length);
            usedCache = true;
          } else {
            gameVectors = null; // Invalidar cache incompleto
          }
        }
      }

      // Se não tem cache válido, calcular e salvar
      if (!gameVectors) {
        console.log('🔄 Calculando embeddings (primeira vez)...');
        gameVectors = games.map(game => encoder.encodeGame(game));
        
        // Salvar no IndexedDB
        const embeddingsToSave = games.map((game, idx) => ({
          id: game.id,
          name: game.name,
          embedding: gameVectors[idx],
        }));
        
        await saveGameEmbeddings(embeddingsToSave);
        console.log('💾 Embeddings salvos no IndexedDB:', embeddingsToSave.length);
      }

      gameVectorsRef.current = gameVectors;
      setCacheStatus(usedCache ? 'cached' : 'computed');

      console.log('Dados carregados:', {
        jogos: games.length,
        dimensões: metadata.featureDimensions,
        usouCache: usedCache,
      });

      setIsLoading(false);
      return { encoder, games, gameVectors, metadata, usedCache };
    } catch (e) {
      setError('Erro ao carregar dados: ' + e.message);
      setIsLoading(false);
      return null;
    }
  }, [hasEmbeddings, loadGameEmbeddings, saveGameEmbeddings]);

  // Treinar modelo com jogos do usuário
  const train = useCallback(async (playedGames, allGames = null) => {
    try {
      setIsTraining(true);
      setTrainingLogs([]);
      setError(null);

      // Garantir TensorFlow.js inicializado
      if (!tfBackend) {
        await initTensorFlow();
      }

      const utils = await loadModelUtils();

      // Carregar dados se necessário
      if (!encoderRef.current || !gamesRef.current) {
        await loadData();
      }

      const encoder = encoderRef.current;
      const games = allGames || gamesRef.current;

      if (playedGames.length < 3) {
        setError('Selecione pelo menos 3 jogos para treinar o modelo');
        setIsTraining(false);
        return null;
      }

      // Criar dados de treino
      // Simulamos múltiplos usuários criando variações
      const users = [
        { id: 1, playedGames },
        // Criar usuários sintéticos removendo um jogo cada
        ...playedGames.slice(0, Math.min(5, playedGames.length)).map((_, idx) => ({
          id: idx + 2,
          playedGames: playedGames.filter((_, i) => i !== idx),
        })),
      ];

      const { inputs, labels, inputDimension } = encoder.createTrainingData(users, games);

      console.log('Dados de treino:', {
        amostras: inputs.length,
        positivas: labels.filter(l => l === 1).length,
        dimensãoInput: inputDimension,
      });

      // Criar modelo
      const model = utils.createModel(inputDimension);
      modelRef.current = model;

      // Treinar
      await utils.trainModel(model, inputs, labels, (progress) => {
        setTrainingProgress(progress);
        setTrainingLogs(current => [...current, {
          ...progress,
          timestamp: Date.now(),
        }].slice(-50)); // Manter últimos 50 logs
      });

      // Salvar modelo no IndexedDB
      await utils.saveModel(model);

      setIsTraining(false);
      setTrainingProgress(null);

      console.log('Modelo treinado e salvo!');
      return model;
    } catch (e) {
      setError('Erro ao treinar modelo: ' + e.message);
      setIsTraining(false);
      return null;
    }
  }, [tfBackend, initTensorFlow, loadData]);

  // Gerar recomendações
  const getRecommendations = useCallback(async (playedGames, topN = 15) => {
    try {
      setIsLoading(true);
      setError(null);

      const utils = await loadModelUtils();

      // Verificar se modelo existe
      let model = modelRef.current;
      
      if (!model) {
        // Tentar carregar do cache
        model = await utils.loadModel();
        if (model) {
          modelRef.current = model;
        } else {
          // Treinar novo modelo
          model = await train(playedGames);
        }
      }

      if (!model) {
        setError('Modelo não disponível');
        setIsLoading(false);
        return [];
      }

      // Carregar dados se necessário
      if (!encoderRef.current || !gamesRef.current) {
        await loadData();
      }

      const encoder = encoderRef.current;
      const games = gamesRef.current;
      const gameVectors = gameVectorsRef.current;
      const playedIds = new Set(playedGames.map(g => g.id));

      // Calcular vetor do usuário
      const userVector = encoder.encodeUserProfile(playedGames);

      // Gerar recomendações
      const recs = utils.recommend(model, userVector, games, gameVectors, playedIds, topN);
      
      setRecommendations(recs);
      setIsLoading(false);

      return recs;
    } catch (e) {
      setError('Erro ao gerar recomendações: ' + e.message);
      setIsLoading(false);
      return [];
    }
  }, [train, loadData]);

  // Limpar estado
  const reset = useCallback(() => {
    if (modelRef.current && modelRef.current.dispose) {
      modelRef.current.dispose();
      modelRef.current = null;
    }
    setRecommendations([]);
    setTrainingLogs([]);
    setTrainingProgress(null);
    setError(null);
    setCacheStatus(null);
  }, []);

  return {
    // Estado
    isLoading,
    isTraining,
    trainingProgress,
    trainingLogs,
    recommendations,
    error,
    tfBackend,
    cacheStatus,
    
    // Ações
    initTensorFlow,
    loadData,
    train,
    getRecommendations,
    reset,
    
    // Utilitários
    hasModel: !!modelRef.current,
  };
}

export default useRecommendation;
