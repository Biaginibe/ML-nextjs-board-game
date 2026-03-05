'use client';


/**
 * Sidebar com jogos marcados
 */
export function PlayedGamesSidebar({ playedGames, onRemove, onClear, profileName }) {
  const title = profileName ? `Jogos de ${profileName}` : 'Meus Jogos';

  if (playedGames.length === 0) {
    return (
      <div className="panel">
        <div className="panel-header">
          <span>📚</span>
          <span>{title}</span>
        </div>
        <div className="text-center py-6 text-gray-400">
          <p className="mb-2">Nenhum jogo marcado</p>
          <p className="text-sm">Clique em "Marcar como jogado" nos jogos que você já jogou</p>
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <span>📚</span>
        <span>{title}</span>
        <span className="text-sm text-gray-400 font-normal ml-auto">
          {playedGames.length} jogos
        </span>
      </div>

      {/* Lista de jogos */}
      <div className="space-y-2 max-h-96 overflow-y-auto mb-4">
        {playedGames.map(game => (
          <div 
            key={game.id}
            className="flex items-center gap-3 p-2 bg-gray-800 rounded-lg"
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white truncate">{game.name}</p>
              <p className="text-xs text-gray-400">
                {game.year} • ⭐ {game.avgRating?.toFixed(1)}
              </p>
            </div>
            <button
              onClick={() => onRemove(game.id)}
              className="text-gray-400 hover:text-red-400 transition-colors p-1"
              title="Remover"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {/* Botão limpar */}
      <button
        onClick={onClear}
        className="w-full py-2 px-4 text-sm text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded-lg transition-colors"
      >
        🗑️ Limpar todos
      </button>
    </div>
  );
}

export default PlayedGamesSidebar;
