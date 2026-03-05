'use client';

import { useState, useEffect, useCallback } from 'react';
import GameCard from './GameCard';

/**
 * Lista de jogos com busca e filtros
 */
export function GameList({ playedIds, onToggleGame }) {
  const [games, setGames] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [sortBy, setSortBy] = useState('avgRating');

  // Buscar jogos
  const fetchGames = useCallback(async (pageNum = 1, append = false) => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: '24',
        sortBy,
        sortOrder: 'desc',
      });
      
      if (search) {
        params.set('search', search);
      }

      const res = await fetch(`/api/games?${params}`);
      const data = await res.json();

      if (append) {
        setGames(current => [...current, ...data.data]);
      } else {
        setGames(data.data);
      }
      
      setHasMore(data.pagination.hasMore);
      setPage(pageNum);
      setIsLoading(false);
    } catch (e) {
      setError('Erro ao carregar jogos');
      setIsLoading(false);
    }
  }, [search, sortBy]);

  // Busca inicial e quando mudar filtros
  useEffect(() => {
    fetchGames(1, false);
  }, [search, sortBy]); // eslint-disable-line react-hooks/exhaustive-deps

  // Carregar mais
  const loadMore = () => {
    if (!isLoading && hasMore) {
      fetchGames(page + 1, true);
    }
  };

  // Debounce para busca
  const [searchInput, setSearchInput] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  return (
    <div className="panel">
      <div className="panel-header">
        <span>🎮</span>
        <span>Catálogo de Jogos</span>
        <span className="text-sm text-gray-400 font-normal ml-auto">
          {games.length} jogos
        </span>
      </div>

      {/* Controles */}
      <div className="flex flex-wrap gap-4 mb-4">
        {/* Busca */}
        <div className="flex-1 min-w-[200px]">
          <input
            type="text"
            placeholder="Buscar jogos..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-purple-500"
          />
        </div>

        {/* Ordenação */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-purple-500"
        >
          <option value="avgRating">Rating</option>
          <option value="numVotes">Popularidade</option>
          <option value="complexity">Complexidade</option>
          <option value="year">Ano</option>
          <option value="name">Nome</option>
        </select>
      </div>

      {/* Erro */}
      {error && (
        <div className="bg-red-900/50 text-red-300 p-3 rounded-lg mb-4">
          {error}
        </div>
      )}

      {/* Grid de jogos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {games.map(game => (
          <GameCard
            key={game.id}
            game={game}
            isPlayed={playedIds.has(game.id)}
            onToggle={onToggleGame}
          />
        ))}
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex justify-center py-8">
          <div className="spinner" />
        </div>
      )}

      {/* Carregar mais */}
      {!isLoading && hasMore && (
        <div className="flex justify-center mt-6">
          <button
            onClick={loadMore}
            className="btn-secondary"
          >
            Carregar mais
          </button>
        </div>
      )}

      {/* Fim da lista */}
      {!isLoading && !hasMore && games.length > 0 && (
        <p className="text-center text-gray-400 py-4">
          Fim da lista
        </p>
      )}

      {/* Sem resultados */}
      {!isLoading && games.length === 0 && (
        <p className="text-center text-gray-400 py-8">
          Nenhum jogo encontrado
        </p>
      )}
    </div>
  );
}

export default GameList;
