'use client';

import GameCard from './GameCard';

/**
 * Painel de recomendações
 */
export function RecommendationsPanel({ recommendations, playedIds, onToggleGame, isLoading }) {
  if (isLoading) {
    return (
      <div className="panel">
        <div className="panel-header">
          <span>🎯</span>
          <span>Recomendações</span>
        </div>
        <div className="flex justify-center py-8">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div className="panel">
        <div className="panel-header">
          <span>🎯</span>
          <span>Recomendações</span>
        </div>
        <div className="text-center py-8 text-gray-400">
          <p className="mb-2">Nenhuma recomendação ainda</p>
          <p className="text-sm">Marque jogos e treine o modelo para ver recomendações</p>
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <span>🎯</span>
        <span>Recomendações para Você</span>
        <span className="text-sm text-gray-400 font-normal ml-auto">
          {recommendations.length} jogos
        </span>
      </div>

      {/* Explicação */}
      <div className="mb-4 p-3 bg-purple-900/30 border border-purple-700/50 rounded-lg text-sm">
        <p className="text-purple-200">
          ✨ Baseado nos jogos que você jogou, o modelo encontrou estes jogos com características similares.
          <br />
          O score indica a compatibilidade com seu perfil.
        </p>
      </div>

      {/* Grid de recomendações */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {recommendations.map((game, index) => (
          <div key={game.id} className="relative">
            {/* Badge de posição */}
            <div className="absolute -top-2 -left-2 w-8 h-8 bg-gradient-to-br from-purple-500 to-blue-500 rounded-full flex items-center justify-center text-white font-bold text-sm z-10">
              {index + 1}
            </div>
            <GameCard
              game={game}
              isPlayed={playedIds.has(game.id)}
              onToggle={onToggleGame}
              showScore={true}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default RecommendationsPanel;
