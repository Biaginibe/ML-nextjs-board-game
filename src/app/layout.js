import './globals.css';

export const metadata = {
  title: 'Boardgames Recommendation | TensorFlow.js',
  description: 'Sistema de recomendação de jogos de tabuleiro usando TensorFlow.js e Machine Learning',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body className="bg-boardgame-bg min-h-screen text-white">
        <header className="bg-boardgame-card border-b border-gray-700 sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                🎲 Boardgames Recommendation
              </h1>
            </div>
          </div>
        </header>
        <main className="container mx-auto px-4 py-6">
          {children}
        </main>
        <footer className="bg-boardgame-card border-t border-gray-700 mt-auto">
          <div className="container mx-auto px-4 py-4 text-center text-gray-400 text-sm">
            Sistema de Recomendação com Machine Learning | TensorFlow.js + Next.js <br/> 
            Desenvolvido por: <span> </span>
            <a href="https://www.linkedin.com/in/beatriz-biagini/?skipRedirect=true" target="_blank" rel="noopener noreferrer">Beatriz Biagini</a> | Dados de jogos: <a href="https://www.kaggle.com/" target="_blank" rel="noopener noreferrer">Kaggle</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
