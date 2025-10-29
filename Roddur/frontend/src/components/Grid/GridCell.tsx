/**
 * GridCell Component
 * 
 * Individual grid cell component with click handling and visual states
 */

import React from 'react';
import type { GridCellProps } from '../../../../shared/types';
import { gameLogger } from '../../services/logger';

const GridCell: React.FC<GridCellProps> = ({
  x,
  y,
  character,
  isClickable,
  isSelected,
  lastUpdated,
  lastUpdatedBy,
  onClick,
}) => {
  const handleClick = () => {
    if (!isClickable) return;
    
    gameLogger.debug('Grid cell clicked', { x, y, character });
    onClick();
  };

  const formatLastUpdated = (timestamp?: string): string => {
    if (!timestamp) return '';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  const getCellClasses = (): string => {
    let classes = 'grid-cell';
    
    if (isSelected) {
      classes += ' selected';
    }
    
    if (character) {
      classes += ' occupied';
    }
    
    if (!isClickable) {
      classes += ' disabled';
    }
    
    return classes;
  };

  return (
    <div
      className={getCellClasses()}
      onClick={handleClick}
      title={
        lastUpdated && lastUpdatedBy
          ? `Last updated ${formatLastUpdated(lastUpdated)} by ${lastUpdatedBy}`
          : character
          ? `Cell (${x}, ${y}) - ${character}`
          : `Empty cell (${x}, ${y})`
      }
      role="button"
      tabIndex={isClickable ? 0 : -1}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      aria-label={
        character
          ? `Cell (${x}, ${y}) contains "${character}"`
          : `Empty cell (${x}, ${y})`
      }
    >
      <span className="cell-content">
        {character || ''}
      </span>
      
      {isSelected && (
        <div className="selection-indicator" />
      )}
    </div>
  );
};

export default GridCell;
