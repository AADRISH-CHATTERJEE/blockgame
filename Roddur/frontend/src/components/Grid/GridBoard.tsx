/**
 * GridBoard Component
 * 
 * Main 10x10 grid display with real-time updates
 */

import React from 'react';
import GridCell from './GridCell';
import type { GridBoardProps } from '../../../../shared/types';
import { GRID_SIZE } from '../../../../shared/constants';

const GridBoard: React.FC<GridBoardProps> = ({
  gridState,
  onCellClick,
  userCanUpdate,
  selectedCell,
  lastUpdate,
}) => {
  // Generate grid cells
  const renderGrid = () => {
    const cells = [];
    
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const key = `${x},${y}`;
        const character = gridState[key];
        const isSelected = selectedCell?.x === x && selectedCell?.y === y;
        
        cells.push(
          <GridCell
            key={key}
            x={x}
            y={y}
            character={character}
            isClickable={userCanUpdate}
            isSelected={isSelected}
            onClick={() => onCellClick(x, y)}
          />
        );
      }
    }
    
    return cells;
  };

  // Handle grid click is handled by onCellClick prop

  return (
    <div className="grid-board">
      <div className="grid-header">
        <h2 className="grid-title">Collaborative Grid</h2>
        <div className="grid-info">
          <span className="grid-size">{GRID_SIZE}×{GRID_SIZE}</span>
          {lastUpdate && (
            <span className="last-update">
              Last update: {new Date(lastUpdate.timestamp).toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>
      
      <div className="grid-container">
        <div className="grid-coordinates">
          {/* Y-axis labels */}
          <div className="y-labels">
            {Array.from({ length: GRID_SIZE }, (_, i) => (
              <div key={`y-${i}`} className="coordinate-label y-label">
                {i}
              </div>
            ))}
          </div>
          
          {/* X-axis labels */}
          <div className="x-labels">
            {Array.from({ length: GRID_SIZE }, (_, i) => (
              <div key={`x-${i}`} className="coordinate-label x-label">
                {i}
              </div>
            ))}
          </div>
          
          {/* Grid cells */}
          <div className="grid-cells">
            {renderGrid()}
          </div>
        </div>
      </div>
      
      <div className="grid-footer">
        <div className="grid-instructions">
          {userCanUpdate ? (
            <p>Click on any cell to add or edit content</p>
          ) : (
            <p>Sign in to edit the grid</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default GridBoard;
