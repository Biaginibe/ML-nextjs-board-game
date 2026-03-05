'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY_PREFIX = 'boardgames-played';

/**
 * Gera a chave de storage para um perfil específico
 */
function getStorageKey(profileId) {
  return profileId ? `${STORAGE_KEY_PREFIX}-${profileId}` : STORAGE_KEY_PREFIX;
}

/**
 * Hook para gerenciar jogos marcados como "já joguei"
 * Agora suporta múltiplos perfis
 * @param {string} profileId - ID do perfil ativo
 */
export function usePlayedGames(profileId = 'default') {
  const [playedGames, setPlayedGames] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Carregar do localStorage quando o perfil mudar
  useEffect(() => {
    setIsLoaded(false);
    try {
      const storageKey = getStorageKey(profileId);
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        setPlayedGames(JSON.parse(stored));
      } else {
        setPlayedGames([]);
      }
    } catch (e) {
      console.error('Erro ao carregar jogos jogados:', e);
      setPlayedGames([]);
    }
    setIsLoaded(true);
  }, [profileId]);

  // Salvar no localStorage quando mudar
  useEffect(() => {
    if (isLoaded) {
      try {
        const storageKey = getStorageKey(profileId);
        localStorage.setItem(storageKey, JSON.stringify(playedGames));
      } catch (e) {
        console.error('Erro ao salvar jogos jogados:', e);
      }
    }
  }, [playedGames, isLoaded, profileId]);

  // Adicionar jogo
  const addGame = useCallback((game) => {
    setPlayedGames(current => {
      if (current.some(g => g.id === game.id)) {
        return current; // Já existe
      }
      return [...current, game];
    });
  }, []);

  // Remover jogo
  const removeGame = useCallback((gameId) => {
    setPlayedGames(current => current.filter(g => g.id !== gameId));
  }, []);

  // Verificar se jogou
  const hasPlayed = useCallback((gameId) => {
    return playedGames.some(g => g.id === gameId);
  }, [playedGames]);

  // Toggle
  const toggleGame = useCallback((game) => {
    if (hasPlayed(game.id)) {
      removeGame(game.id);
    } else {
      addGame(game);
    }
  }, [hasPlayed, addGame, removeGame]);

  // Limpar todos
  const clearAll = useCallback(() => {
    setPlayedGames([]);
  }, []);

  return {
    playedGames,
    playedIds: new Set(playedGames.map(g => g.id)),
    addGame,
    removeGame,
    hasPlayed,
    toggleGame,
    clearAll,
    isLoaded,
    count: playedGames.length,
  };
}

export default usePlayedGames;
