import React from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { GameProvider, useGame } from './contexts/GameContext';
import { useErrorHandler } from './hooks/useErrorHandler';
import { useLoading } from './hooks/useLoading';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import GoogleSignIn from './components/Auth/GoogleSignIn';
import UserProfile from './components/Auth/UserProfile';
import GridBoard from './components/Grid/GridBoard';
import CharacterInput from './components/UI/CharacterInput';
import PlayerCount from './components/UI/PlayerCount';
import ErrorBoundary from './components/UI/ErrorBoundary';

const AppContent: React.FC = () => {
  const { user, loading, error, logout, clearError } = useAuth();
  const { 
    gameState, 
    selectCell, 
    clearSelection, 
    updateGridCell, 
    getCellCharacter, 
    canUserUpdate
  } = useGame();
  const { errors, clearAllErrors } = useErrorHandler();
  const { globalLoading, getActiveOperations } = useLoading();
  const { shouldShowOfflineIndicator, shouldShowReconnectingIndicator } = useOnlineStatus();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-bold text-gray-900">Grid Multiplayer Game</h1>
            {user ? (
              <UserProfile user={user} onLogout={logout} />
            ) : (
              <div className="text-sm text-gray-500">Not signed in</div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Status Indicators */}
        {shouldShowOfflineIndicator && (
          <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-md p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-yellow-800">You're offline</h3>
                <p className="text-sm text-yellow-700">Some features may not work properly. Check your connection.</p>
              </div>
            </div>
          </div>
        )}

        {shouldShowReconnectingIndicator && (
          <div className="mb-6 bg-blue-50 border border-blue-200 rounded-md p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-blue-800">Reconnecting...</h3>
                <p className="text-sm text-blue-700">Attempting to restore connection to the server.</p>
              </div>
            </div>
          </div>
        )}

        {/* Loading Indicator */}
        {globalLoading && (
          <div className="mb-6 bg-gray-50 border border-gray-200 rounded-md p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-600"></div>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-gray-800">Loading...</h3>
                <p className="text-sm text-gray-700">
                  {getActiveOperations().map(op => op.name).join(', ')}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Authentication Error */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Authentication Error</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>{error}</p>
                </div>
                <div className="mt-4">
                  <button
                    onClick={clearError}
                    className="bg-red-100 px-3 py-2 rounded-md text-sm font-medium text-red-800 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* App Errors */}
        {errors.length > 0 && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex justify-between items-start">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">Application Errors</h3>
                  <div className="mt-2 text-sm text-red-700">
                    {errors.map((err, index) => (
                      <p key={err.id} className={index > 0 ? 'mt-1' : ''}>
                        {err.message}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
              <button
                onClick={clearAllErrors}
                className="bg-red-100 px-3 py-2 rounded-md text-sm font-medium text-red-800 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
              >
                Dismiss All
              </button>
            </div>
          </div>
        )}

               {user ? (
                 <div className="space-y-8">
                   {/* Game Layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                     {/* Main Game Area */}
                    <div className="lg:col-span-3 flex justify-center">
                       <GridBoard
                         gridState={gameState.grid}
                         onCellClick={selectCell}
                         userCanUpdate={canUserUpdate()}
                         selectedCell={gameState.selectedCell}
                       />
                     </div>

                     {/* Sidebar */}
                     <div className="space-y-6">
                       {/* Welcome Header moved to sidebar */}
                       <div>
                         <h2 className="text-2xl font-bold text-gray-900">
                           Welcome back, {user.username}!
                         </h2>
                         <p className="text-gray-600">
                           Collaborate with others in real-time on the shared grid.
                         </p>
                       </div>
                       <PlayerCount
                         count={gameState.playerCount}
                         isConnected={gameState.isConnected}
                       />
                       
                       {/* Game Info */}
                      <div className="bg-white rounded-xl shadow-lg p-6">
                         <h3 className="text-lg font-semibold text-gray-900 mb-3">
                           Game Info
                         </h3>
                         <div className="space-y-2 text-sm text-gray-600">
                           <div className="flex justify-between">
                             <span>Status:</span>
                             <span className={gameState.isConnected ? 'text-green-600' : 'text-red-600'}>
                               {gameState.isConnected ? 'Connected' : 'Disconnected'}
                             </span>
                           </div>
                           <div className="flex justify-between">
                             <span>Can Update:</span>
                             <span className={canUserUpdate() ? 'text-green-600' : 'text-red-600'}>
                               {canUserUpdate() ? 'Yes' : 'No'}
                             </span>
                           </div>
                           {gameState.lastUpdate && (
                             <div className="flex justify-between">
                               <span>Last Update:</span>
                               <span className="text-xs">
                                 {new Date(gameState.lastUpdate).toLocaleTimeString()}
                               </span>
                             </div>
                           )}
                         </div>
                       </div>

                       {/* Instructions */}
                      <div className="bg-blue-50 rounded-xl p-5">
                         <h4 className="text-sm font-semibold text-blue-900 mb-2">
                           How to Play
                         </h4>
                         <ul className="text-xs text-blue-800 space-y-1">
                           <li>• Click any cell to edit it</li>
                           <li>• Type characters or text</li>
                           <li>• Updates sync in real-time</li>
                           <li>• 1-minute cooldown between updates</li>
                         </ul>
                       </div>
                     </div>
                   </div>

                   {/* Character Input Modal */}
                   <CharacterInput
                     isOpen={gameState.isCharacterModalOpen}
                     cellPosition={gameState.selectedCell}
                     currentCharacter={gameState.selectedCell ? getCellCharacter(gameState.selectedCell.x, gameState.selectedCell.y) : undefined}
                     onSubmit={updateGridCell}
                     onClose={clearSelection}
                   />
                 </div>
               ) : (
          <div className="flex flex-col items-center justify-center min-h-96 space-y-4">
            <GoogleSignIn />
          </div>
        )}
      </main>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <GameProvider>
          <AppContent />
        </GameProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
