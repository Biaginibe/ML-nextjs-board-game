'use client';

/**
 * Card de jogo de tabuleiro
 */
export function GameCard({ game, isPlayed, onToggle, showScore = false }) {
  const getRatingClass = (rating) => {
    if (rating >= 7.5) return 'rating-high';
    if (rating >= 6.5) return 'rating-medium';
    return 'rating-low';
  };

  const getComplexityLabel = (complexity) => {
    if (complexity >= 4) return 'Muito Complexo';
    if (complexity >= 3) return 'Complexo';
    if (complexity >= 2) return 'Médio';
    return 'Simples';
  };

  return (
    <div className={`game-card p-4 ${isPlayed ? 'selected' : ''}`}>
      {/* Header */}
      <div className="flex justify-between items-start mb-2">
        <h3 className="font-semibold text-white leading-tight pr-2 line-clamp-2">
          {game.name}
        </h3>
        <span className={`rating-badge flex-shrink-0 ${getRatingClass(game.avgRating)}`}>
          ⭐ {game.avgRating?.toFixed(1) || 'N/A'}
        </span>
      </div>

      {/* Year */}
      {game.year && (
        <p className="text-gray-400 text-sm mb-2">
          {game.year}
        </p>
      )}

      {/* Score de recomendação */}
      {showScore && game.score !== undefined && (
        <div className="mb-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-purple-300">Match</span>
            <span className="text-purple-400 font-medium">
              {(game.score * 100).toFixed(0)}%
            </span>
          </div>
          <div className="score-bar">
            <div 
              className="score-bar-fill bg-gradient-to-r from-purple-500 to-blue-500"
              style={{ width: `${game.score * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Info básica */}
      <div className="flex flex-wrap gap-2 text-sm text-gray-400 mb-3">
        <span title="Jogadores">
          👥 {game.minPlayers}-{game.maxPlayers}
        </span>
        <span title="Tempo">
          ⏱️ {game.minTime}-{game.maxTime}min
        </span>
        {game.complexity > 0 && (
          <span title={`Complexidade: ${game.complexity.toFixed(1)}/5`}>
            🧠 {getComplexityLabel(game.complexity)}
          </span>
        )}
        {game.cooperative && (
          <span title="Cooperativo" className="text-green-400">
            🤝 Coop
          </span>
        )}
      </div>

      {/* Categorias */}
      {game.categories?.length > 0 && (
        <div className="mb-2">
          {game.categories.slice(0, 3).map(cat => (
            <span key={cat} className="tag tag-category">
              {cat}
            </span>
          ))}
          {game.categories.length > 3 && (
            <span className="tag">+{game.categories.length - 3}</span>
          )}
        </div>
      )}

      {/* Mecânicas */}
      {game.mechanics?.length > 0 && (
        <div className="mb-3">
          {game.mechanics.slice(0, 2).map(mec => (
            <span key={mec} className="tag tag-mechanic">
              {mec}
            </span>
          ))}
          {game.mechanics.length > 2 && (
            <span className="tag">+{game.mechanics.length - 2}</span>
          )}
        </div>
      )}

      {/* Botão de toggle */}
      <button
        onClick={() => onToggle(game)}
        className={`w-full py-2 px-4 rounded-lg text-sm font-medium transition-all ${
          isPlayed
            ? 'bg-green-600 hover:bg-green-700 text-white'
            : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
        }`}
      >
        {isPlayed ? '✓ Já joguei' : 'Marcar como jogado'}
      </button>
    </div>
  );
}

export default GameCard;
