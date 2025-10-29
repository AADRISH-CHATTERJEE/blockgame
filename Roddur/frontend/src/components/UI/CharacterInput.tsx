/**
 * CharacterInput Component
 * 
 * Modal for inputting characters into grid cells
 */

import React, { useState, useEffect, useRef } from 'react';
import type { CharacterInputProps } from '../../../../shared/types';
import { MAX_CHARACTER_LENGTH, ALLOWED_CHARACTERS } from '../../../../shared/constants';
import { gameLogger } from '../../services/logger';

const CharacterInput: React.FC<CharacterInputProps> = ({
  isOpen,
  cellPosition,
  currentCharacter = '',
  onSubmit,
  onClose,
  isSubmitting = false,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setInputValue(currentCharacter);
      setError('');
      // Focus input after modal animation
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 150);
    } else {
      setInputValue('');
      setError('');
    }
  }, [isOpen, currentCharacter]);

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    
    // Validate character length
    if (value.length > MAX_CHARACTER_LENGTH) {
      setError(`Maximum ${MAX_CHARACTER_LENGTH} characters allowed`);
      return;
    }
    
    // Validate allowed characters
    if (value && !ALLOWED_CHARACTERS.test(value)) {
      setError('Invalid characters. Use letters, numbers, or common symbols.');
      return;
    }
    
    setError('');
    setInputValue(value);
  };

  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isSubmitting) return;
    
    // Validate input
    if (inputValue.length === 0) {
      setError('Please enter a character');
      return;
    }
    
    if (inputValue.length > MAX_CHARACTER_LENGTH) {
      setError(`Maximum ${MAX_CHARACTER_LENGTH} characters allowed`);
      return;
    }
    
    if (!ALLOWED_CHARACTERS.test(inputValue)) {
      setError('Invalid characters. Use letters, numbers, or common symbols.');
      return;
    }
    
    gameLogger.info('Submitting character input', { 
      cellPosition, 
      character: inputValue,
      isSubmitting 
    });
    
    onSubmit(inputValue);
  };

  // Handle escape key
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  // Handle backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="character-input-overlay"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
    >
      <div className="character-input-modal">
        <div className="modal-header">
          <h3 className="modal-title">
            {cellPosition 
              ? `Edit Cell (${cellPosition.x}, ${cellPosition.y})`
              : 'Edit Cell'
            }
          </h3>
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="input-group">
            <label htmlFor="character-input" className="input-label">
              Character or text:
            </label>
            <input
              ref={inputRef}
              id="character-input"
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Enter character or text..."
              maxLength={MAX_CHARACTER_LENGTH}
              className={`character-input ${error ? 'error' : ''}`}
              disabled={isSubmitting}
              autoComplete="off"
            />
            <div className="input-help">
              {inputValue.length}/{MAX_CHARACTER_LENGTH} characters
            </div>
          </div>
          
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}
          
          <div className="modal-actions">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || !!error || inputValue.length === 0}
            >
              {isSubmitting ? 'Updating...' : 'Update Cell'}
            </button>
          </div>
        </form>
        
        <div className="modal-footer">
          <p className="help-text">
            You can use letters, numbers, and common symbols. 
            Maximum {MAX_CHARACTER_LENGTH} characters.
          </p>
        </div>
      </div>
    </div>
  );
};

export default CharacterInput;
