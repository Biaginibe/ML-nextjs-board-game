'use client';

/**
 * Painel de treinamento do modelo ML
 */
export function TrainingPanel({
  playedCount,
  isTraining,
  trainingProgress,
  trainingLogs,
  error,
  tfBackend,
  cacheStatus,
  onTrain,
  onRecommend,
  hasModel,
}) {
  const canTrain = playedCount >= 3 && !isTraining;
  const canRecommend = playedCount >= 3 && hasModel && !isTraining;

  return (
    <div className="panel">
      <div className="panel-header">
        <span>🧠</span>
        <span>Modelo de Recomendação</span>
      </div>

      {/* Status TensorFlow e Cache */}
      <div className="mb-4 text-sm space-y-1">
        <div>
          <span className="text-gray-400">Backend: </span>
          <span className="text-purple-400">{tfBackend || 'Carregando...'}</span>
        </div>
        {cacheStatus && (
          <div>
            <span className="text-gray-400">Embeddings: </span>
            {cacheStatus === 'loading' && (
              <span className="text-yellow-400">⏳ Carregando...</span>
            )}
            {cacheStatus === 'cached' && (
              <span className="text-green-400">⚡ Cache (rápido)</span>
            )}
            {cacheStatus === 'computed' && (
              <span className="text-blue-400">✓ Calculados e salvos</span>
            )}
          </div>
        )}
      </div>

      {/* Instruções */}
      <div className="mb-4 p-3 bg-gray-800 rounded-lg text-sm">
        <p className="text-gray-300 mb-2">
          <strong>Como funciona:</strong>
        </p>
        <ol className="text-gray-400 space-y-1 list-decimal list-inside">
          <li>Marque jogos que você já jogou ({playedCount} selecionados)</li>
          <li>Treine o modelo com suas preferências</li>
          <li>Receba recomendações personalizadas</li>
        </ol>
      </div>

      {/* Contador de jogos */}
      <div className="mb-4">
        <div className="flex justify-between text-sm mb-1">
          <span className="text-gray-400">Jogos marcados</span>
          <span className={playedCount >= 3 ? 'text-green-400' : 'text-yellow-400'}>
            {playedCount} / mín. 3
          </span>
        </div>
        <div className="progress-bar">
          <div 
            className="progress-bar-fill"
            style={{ width: `${Math.min(100, (playedCount / 10) * 100)}%` }}
          />
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="bg-red-900/50 text-red-300 p-3 rounded-lg mb-4 text-sm">
          {error}
        </div>
      )}

      {/* Progresso do treinamento */}
      {isTraining && trainingProgress && (
        <div className="mb-4">
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-400">Treinando...</span>
            <span className="text-purple-400">
              Época {trainingProgress.epoch}/{trainingProgress.totalEpochs}
            </span>
          </div>
          <div className="progress-bar">
            <div 
              className="progress-bar-fill"
              style={{ width: `${(trainingProgress.epoch / trainingProgress.totalEpochs) * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>Loss: {trainingProgress.loss}</span>
            <span>Acc: {trainingProgress.accuracy}%</span>
          </div>
        </div>
      )}

      {/* Logs de treinamento */}
      {trainingLogs.length > 0 && (
        <div className="training-log mb-4">
          {trainingLogs.slice(-10).map((log, idx) => (
            <div key={idx} className="training-log-entry">
              Época {log.epoch}: loss={log.loss}, acc={log.accuracy}%
              {log.valLoss && `, val_loss=${log.valLoss}`}
            </div>
          ))}
        </div>
      )}

      {/* Botões */}
      <div className="flex gap-3">
        <button
          onClick={onTrain}
          disabled={!canTrain}
          className="btn-primary flex-1"
        >
          {isTraining ? (
            <>
              <span className="spinner inline-block mr-2" style={{ width: 16, height: 16 }} />
              Treinando...
            </>
          ) : (
            '🎓 Treinar Modelo'
          )}
        </button>

        <button
          onClick={onRecommend}
          disabled={!canRecommend}
          className="btn-secondary flex-1"
        >
          🔮 Recomendar
        </button>
      </div>

      {/* Aviso se poucos jogos */}
      {playedCount < 3 && (
        <p className="text-yellow-400 text-sm text-center mt-3">
          Selecione pelo menos 3 jogos para treinar
        </p>
      )}
    </div>
  );
}

export default TrainingPanel;
