/**
 * PlayerCount Component
 * 
 * Displays real-time online player count with connection status
 */

import React from 'react';
import type { PlayerCountProps } from '../../../../shared/types';

const PlayerCount: React.FC<PlayerCountProps> = ({ count, isConnected }) => {
  const getStatusColor = (): string => {
    if (!isConnected) return 'text-red-500';
    if (count === 0) return 'text-gray-500';
    if (count < 5) return 'text-yellow-500';
    return 'text-green-500';
  };

  const getStatusText = (): string => {
    if (!isConnected) return 'Disconnected';
    if (count === 0) return 'No players online';
    if (count === 1) return '1 player online';
    return `${count} players online`;
  };

  const getStatusIcon = (): string => {
    if (!isConnected) return '🔴';
    if (count === 0) return '⚪';
    if (count < 5) return '🟡';
    return '🟢';
  };

  return (
    <div className="player-count">
      <div className="player-count-header">
        <h3 className="player-count-title">Players Online</h3>
        <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
          <span className="status-icon">{getStatusIcon()}</span>
          <span className="status-text">
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </div>
      
      <div className="player-count-content">
        <div className="player-count-number">
          <span className={`count ${getStatusColor()}`}>
            {count}
          </span>
        </div>
        
        <div className="player-count-status">
          <span className={`status ${getStatusColor()}`}>
            {getStatusText()}
          </span>
        </div>
      </div>
      
      {!isConnected && (
        <div className="connection-warning">
          <p className="warning-text">
            Unable to connect to game server. 
            Some features may not work properly.
          </p>
        </div>
      )}
    </div>
  );
};

export default PlayerCount;
