import { Category, Game, Mechanic } from '@/lib/db/models';
import connectDB from '@/lib/db/mongoose';
import { NextResponse } from 'next/server';

// Fallback para JSON estático
import categoriesJson from '../../../../public/data/categories.json';
import mechanicsJson from '../../../../public/data/mechanics.json';
import metadataJson from '../../../../public/data/metadata.json';

export const dynamic = 'force-dynamic';

/**
 * Calcula estatísticas dos jogos para normalização
 */
async function calculateStats(games) {
  const stats = {
    minComplexity: Infinity,
    maxComplexity: -Infinity,
    minRating: Infinity,
    maxRating: -Infinity,
    minPlayers: Infinity,
    maxPlayers: -Infinity,
    minTime: Infinity,
    maxTime: -Infinity,
    minYear: Infinity,
    maxYear: -Infinity,
  };

  for (const game of games) {
    if (game.complexity) {
      stats.minComplexity = Math.min(stats.minComplexity, game.complexity);
      stats.maxComplexity = Math.max(stats.maxComplexity, game.complexity);
    }
    if (game.avgRating || game.avg_rating) {
      const rating = game.avgRating || game.avg_rating;
      stats.minRating = Math.min(stats.minRating, rating);
      stats.maxRating = Math.max(stats.maxRating, rating);
    }
    if (game.minPlayers || game.min_players) {
      stats.minPlayers = Math.min(stats.minPlayers, game.minPlayers || game.min_players);
    }
    if (game.maxPlayers || game.max_players) {
      stats.maxPlayers = Math.max(stats.maxPlayers, game.maxPlayers || game.max_players);
    }
    if (game.minTime || game.min_time) {
      stats.minTime = Math.min(stats.minTime, game.minTime || game.min_time);
    }
    if (game.maxTime || game.max_time) {
      stats.maxTime = Math.max(stats.maxTime, game.maxTime || game.max_time);
    }
    if (game.year) {
      stats.minYear = Math.min(stats.minYear, game.year);
      stats.maxYear = Math.max(stats.maxYear, game.year);
    }
  }

  // Fallback para valores padrão se não houver dados
  Object.keys(stats).forEach(key => {
    if (stats[key] === Infinity || stats[key] === -Infinity) {
      stats[key] = key.startsWith('min') ? 0 : 10;
    }
  });

  return stats;
}

/**
 * Busca metadados do MongoDB
 */
async function getMetadataFromDB() {
  try {
    await connectDB();
    
    // Buscar categorias e mecânicas
    const [categories, mechanics, gamesSample] = await Promise.all([
      Category.find().lean(),
      Mechanic.find().lean(),
      Game.find().limit(5000).lean(), // Amostra para calcular stats
    ]);
    
    // Criar índices para encoding
    const categoryIndex = {};
    categories.forEach((cat, idx) => {
      categoryIndex[cat.bgg_id] = idx;
    });
    
    const mechanicIndex = {};
    mechanics.forEach((mech, idx) => {
      mechanicIndex[mech.bgg_id] = idx;
    });
    
    // Calcular stats
    const stats = await calculateStats(gamesSample);
    
    // Calcular dimensões do vetor de features
    const featureDimensions = categories.length + mechanics.length + 6; // +6 para features numéricas
    
    return {
      metadata: {
        totalCategories: categories.length,
        totalMechanics: mechanics.length,
        totalGames: await Game.countDocuments(),
        featureDimensions,
        categoryIndex,
        mechanicIndex,
        stats,
        encoderVersion: process.env.ENCODER_VERSION || '1.0.0',
      },
      categories: categories.map(c => ({ id: c.bgg_id, name: c.name })),
      mechanics: mechanics.map(m => ({ id: m.bgg_id, name: m.name })),
      source: 'mongodb',
    };
  } catch (error) {
    console.warn('MongoDB não disponível para metadata:', error.message);
    return null;
  }
}

export async function GET() {
  try {
    // Tentar MongoDB primeiro
    const dbResult = await getMetadataFromDB();
    
    if (dbResult) {
      return NextResponse.json(dbResult);
    }
    
    // Fallback para JSON estático
    return NextResponse.json({
      metadata: metadataJson,
      categories: categoriesJson,
      mechanics: mechanicsJson,
      source: 'json',
    });
  } catch (error) {
    console.error('Error fetching metadata:', error);
    return NextResponse.json(
      { error: 'Failed to fetch metadata' },
      { status: 500 }
    );
  }
}
