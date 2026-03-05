import { Game } from '@/lib/db/models';
import connectDB from '@/lib/db/mongoose';
import { GameEncoder } from '@/lib/tensorflow/encoder';
import { NextResponse } from 'next/server';

// TensorFlow.js - Usar apenas tfjs (compatível com serverless)
import * as tf from '@tensorflow/tfjs';

export const dynamic = 'force-dynamic';
export const maxDuration = 120; // Até 2 minutos para treinamento

// Fallback para JSON
import gamesJson from '../../../../public/data/games.json';
import metadataJson from '../../../../public/data/metadata.json';

/**
 * POST - Treinar modelo com jogos do usuário
 * 
 * Body: { playedGameIds: number[], epochs?: number }
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { playedGameIds, epochs = 30 } = body;
    
    if (!playedGameIds?.length || playedGameIds.length < 3) {
      return NextResponse.json(
        { error: 'É necessário pelo menos 3 jogos para treinar o modelo' },
        { status: 400 }
      );
    }
    
    let games, metadata, source;
    
    // Buscar dados
    try {
      await connectDB();
      
      // Buscar jogos
      const allGames = await Game.find().limit(5000).lean();
      
      // Criar metadata para encoder
      const categoryIds = [...new Set(allGames.flatMap(g => g.categoryIds || []))];
      const mechanicIds = [...new Set(allGames.flatMap(g => g.mechanicIds || []))];
      
      const categoryIndex = {};
      categoryIds.forEach((id, idx) => { categoryIndex[id] = idx; });
      
      const mechanicIndex = {};
      mechanicIds.forEach((id, idx) => { mechanicIndex[id] = idx; });
      
      const stats = calculateStats(allGames);
      
      metadata = {
        totalCategories: categoryIds.length,
        totalMechanics: mechanicIds.length,
        featureDimensions: categoryIds.length + mechanicIds.length + 6,
        categoryIndex,
        mechanicIndex,
        stats,
      };
      
      games = allGames.map(g => ({
        id: g.bgg_id,
        categoryIds: g.categoryIds || [],
        mechanicIds: g.mechanicIds || [],
        complexity: g.complexity,
        avgRating: g.avg_rating,
        minPlayers: g.min_players,
        maxPlayers: g.max_players,
        minTime: g.min_time,
        maxTime: g.max_time,
        year: g.year,
        cooperative: g.cooperative,
        name: g.name,
      }));
      
      source = 'mongodb';
    } catch (error) {
      console.warn('Usando fallback JSON para treinamento:', error.message);
      games = gamesJson.slice(0, 5000);
      metadata = metadataJson;
      source = 'json';
    }
    
    // Preparar dados de treinamento
    const encoder = new GameEncoder(metadata);
    const playedGames = games.filter(g => playedGameIds.includes(g.id));
    
    if (playedGames.length < 3) {
      return NextResponse.json(
        { error: `Encontrados apenas ${playedGames.length} jogos válidos` },
        { status: 400 }
      );
    }
    
    // Criar dados de treino com pares positivos/negativos
    const { inputs, labels, inputDimension } = encoder.createTrainingData(
      [{ id: 1, playedGames }],
      games
    );
    
    console.log('Dados de treino:', {
      amostras: inputs.length,
      positivas: labels.filter(l => l === 1).length,
      dimensão: inputDimension,
    });
    
    // Criar modelo
    const model = tf.sequential();
    
    model.add(tf.layers.dense({
      inputShape: [inputDimension],
      units: 128,
      activation: 'relu',
      kernelInitializer: 'glorotUniform',
    }));
    model.add(tf.layers.dropout({ rate: 0.2 }));
    model.add(tf.layers.dense({ units: 64, activation: 'relu' }));
    model.add(tf.layers.dropout({ rate: 0.2 }));
    model.add(tf.layers.dense({ units: 32, activation: 'relu' }));
    model.add(tf.layers.dense({ units: 1, activation: 'sigmoid' }));
    
    model.compile({
      optimizer: tf.train.adam(0.001),
      loss: 'binaryCrossentropy',
      metrics: ['accuracy'],
    });
    
    // Treinar
    const xs = tf.tensor2d(inputs);
    const ys = tf.tensor2d(labels, [labels.length, 1]);
    
    const trainingLogs = [];
    
    await model.fit(xs, ys, {
      epochs,
      batchSize: 32,
      shuffle: true,
      validationSplit: 0.2,
      callbacks: {
        onEpochEnd: (epoch, logs) => {
          trainingLogs.push({
            epoch: epoch + 1,
            loss: logs.loss.toFixed(4),
            accuracy: (logs.acc * 100).toFixed(1),
            valLoss: logs.val_loss?.toFixed(4),
            valAccuracy: logs.val_acc ? (logs.val_acc * 100).toFixed(1) : null,
          });
        },
      },
    });
    
    // Limpar tensores
    xs.dispose();
    ys.dispose();
    
    // Gerar perfil do usuário
    const userVector = encoder.encodeUserProfile(playedGames);
    
    // Calcular scores para todos os jogos
    const gameVectors = games.map(g => encoder.encodeGame(g));
    const combinedInputs = gameVectors.map(gv => [...userVector, ...gv]);
    
    const inputTensor = tf.tensor2d(combinedInputs);
    const predictions = model.predict(inputTensor);
    const scores = Array.from(predictions.dataSync());
    
    inputTensor.dispose();
    predictions.dispose();
    model.dispose();
    
    // Criar lista de recomendações
    const playedIdsSet = new Set(playedGameIds);
    const recommendations = games
      .map((game, idx) => ({
        id: game.id,
        name: game.name,
        score: scores[idx],
      }))
      .filter(g => !playedIdsSet.has(g.id))
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
    
    return NextResponse.json({
      success: true,
      trainingLogs,
      recommendations,
      stats: {
        playedGames: playedGames.length,
        totalGames: games.length,
        trainingExamples: inputs.length,
        epochs,
        finalAccuracy: trainingLogs[trainingLogs.length - 1]?.accuracy,
      },
      source,
    });
  } catch (error) {
    console.error('Error training model:', error);
    return NextResponse.json(
      { error: 'Failed to train model', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Calcula estatísticas para normalização
 */
function calculateStats(games) {
  const stats = {
    minComplexity: 1,
    maxComplexity: 5,
    minRating: 0,
    maxRating: 10,
    minPlayers: 1,
    maxPlayers: 20,
    minTime: 0,
    maxTime: 600,
    minYear: 1950,
    maxYear: new Date().getFullYear(),
  };

  for (const game of games) {
    const complexity = game.complexity;
    const rating = game.avg_rating || game.avgRating;
    
    if (complexity) {
      stats.minComplexity = Math.min(stats.minComplexity, complexity);
      stats.maxComplexity = Math.max(stats.maxComplexity, complexity);
    }
    if (rating) {
      stats.minRating = Math.min(stats.minRating, rating);
      stats.maxRating = Math.max(stats.maxRating, rating);
    }
  }

  return stats;
}
