'use client';

import EmbeddingsStats from '@/components/EmbeddingsStats';
import GameList from '@/components/GameList';
import PlayedGamesSidebar from '@/components/PlayedGamesSidebar';
import ProfileSelector from '@/components/ProfileSelector';
import RecommendationsPanel from '@/components/RecommendationsPanel';
import TrainingPanel from '@/components/TrainingPanel';
import usePlayedGames from '@/hooks/usePlayedGames';
import useProfiles from '@/hooks/useProfiles';
import useRecommendation from '@/hooks/useRecommendation';
import { useEffect, useState } from 'react';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState('catalog');
  
  // Hook de perfis
  const {
    profiles,
    activeProfile,
    activeProfileId,
    isLoaded: profilesLoaded,
    createProfile,
    selectProfile,
    updateProfile,
    deleteProfile,
  } = useProfiles();

  // Hook de jogos jogados (localStorage) - agora por perfil
  const {
    playedGames,
    playedIds,
    toggleGame,
    removeGame,
    clearAll,
    isLoaded: gamesLoaded,
  } = usePlayedGames(activeProfileId);

  // Hook de recomendação (TensorFlow.js)
  const {
    isLoading,
    isTraining,
    trainingProgress,
    trainingLogs,
    recommendations,
    error,
    tfBackend,
    cacheStatus,
    initTensorFlow,
    loadData,
    train,
    getRecommendations,
    hasModel,
  } = useRecommendation();

  // Inicializar TensorFlow.js e carregar dados
  useEffect(() => {
    const init = async () => {
      await initTensorFlow();
      await loadData();
    };
    init();
  }, [initTensorFlow, loadData]);

  // Handlers
  const handleTrain = async () => {
    await train(playedGames);
  };

  const handleRecommend = async () => {
    await getRecommendations(playedGames);
    setActiveTab('recommendations');
  };

  // Tabs
  const tabs = [
    { id: 'catalog', label: '📖 Catálogo', count: null },
    { id: 'recommendations', label: '🎯 Recomendações', count: recommendations.length },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Sidebar Esquerda */}
      <aside className="lg:w-80 flex-shrink-0 space-y-6">
        {/* Seletor de Perfil */}
        {profilesLoaded && (
          <ProfileSelector
            profiles={profiles}
            activeProfile={activeProfile}
            onSelectProfile={selectProfile}
            onCreateProfile={createProfile}
            onDeleteProfile={deleteProfile}
            onUpdateProfile={updateProfile}
          />
        )}

        {/* Jogos marcados */}
        <PlayedGamesSidebar
          playedGames={playedGames}
          onRemove={removeGame}
          onClear={clearAll}
          profileName={activeProfile?.name}
        />

        {/* Painel de treinamento */}
        <TrainingPanel
          playedCount={playedGames.length}
          isTraining={isTraining}
          trainingProgress={trainingProgress}
          trainingLogs={trainingLogs}
          error={error}
          tfBackend={tfBackend}
          cacheStatus={cacheStatus}
          onTrain={handleTrain}
          onRecommend={handleRecommend}
          hasModel={hasModel}
        />

        {/* Estatísticas de Embeddings */}
        <EmbeddingsStats />
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 min-w-0">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              {tab.label}
              {tab.count !== null && tab.count > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-white/20 rounded-full text-sm">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab: Catálogo */}
        {activeTab === 'catalog' && gamesLoaded && (
          <GameList
            playedIds={playedIds}
            onToggleGame={toggleGame}
          />
        )}

        {/* Tab: Recomendações */}
        {activeTab === 'recommendations' && (
          <RecommendationsPanel
            recommendations={recommendations}
            playedIds={playedIds}
            onToggleGame={toggleGame}
            isLoading={isLoading}
          />
        )}
      </main>
    </div>
  );
}
