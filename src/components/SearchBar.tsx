'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';

interface SearchBarProps {
  placeholder?: string;
  className?: string;
  onSearch?: (query: string) => void;
  showSuggestions?: boolean;
}

interface SearchSuggestion {
  text: string;
  type: 'product' | 'category' | 'term';
}

export function SearchBar({ 
  placeholder = "Search artworks by title, medium, or category…",
  className = "",
  onSearch,
  showSuggestions = true
}: SearchBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestionsList, setShowSuggestionsList] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Debounced suggestions fetch
  useEffect(() => {
    if (!showSuggestions || query.length < 2) {
      setSuggestions([]);
      setShowSuggestionsList(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(query)}&limit=5`);
        const data = await response.json();
        
        if (data.success) {
          setSuggestions(data.suggestions);
          setShowSuggestionsList(data.suggestions.length > 0);
        }
      } catch (error) {
        console.error('Error fetching suggestions:', error);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query, showSuggestions]);

  // Handle clicks outside to close suggestions
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        suggestionsRef.current && 
        !suggestionsRef.current.contains(event.target as Node) &&
        !searchInputRef.current?.contains(event.target as Node)
      ) {
        setShowSuggestionsList(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(query);
  };

  // Keep input in sync when the URL query changes (back/forward, clear, external filters).
  useEffect(() => {
    setQuery(searchParams.get('q') || '');
  }, [searchParams]);

  const applySearchToUrl = (searchQuery: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const trimmed = searchQuery.trim();
    if (trimmed) {
      params.set('q', trimmed);
    } else {
      params.delete('q');
    }
    params.delete('page');
    const query = params.toString();
    router.push(query ? `/shop?${query}` : '/shop');
  };

  const performSearch = (searchQuery: string) => {
    if (!searchQuery.trim()) return;

    setShowSuggestionsList(false);
    
    if (onSearch) {
      onSearch(searchQuery);
    } else {
      applySearchToUrl(searchQuery);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setQuery(suggestion);
    performSearch(suggestion);
  };

  const clearSearch = () => {
    setQuery('');
    setSuggestions([]);
    setShowSuggestionsList(false);
    if (onSearch) {
      onSearch('');
    } else {
      applySearchToUrl('');
    }
    searchInputRef.current?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <form onSubmit={handleSubmit} className="relative">
        <div className="relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-ink-subtle" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => suggestions.length > 0 && setShowSuggestionsList(true)}
            placeholder={placeholder}
            className="w-full pl-10 pr-12 py-3 border border-theme-border rounded-input focus:ring-2 focus:ring-primary focus:border-primary bg-surface-elevated text-ink placeholder:text-ink-subtle"
          />
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 text-ink-subtle hover:text-ink"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      {/* Search Suggestions */}
      {showSuggestionsList && (
        <div
          ref={suggestionsRef}
          className="absolute top-full left-0 right-0 mt-1 bg-surface-elevated border border-theme-border rounded-input shadow-lg z-50 max-h-60 overflow-y-auto"
        >
          {isLoading ? (
            <div className="p-4 text-center text-ink-muted">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-ink-muted mx-auto"></div>
            </div>
          ) : (
            suggestions.map((suggestion, index) => (
              <button
                key={index}
                onClick={() => handleSuggestionClick(suggestion)}
                className="w-full text-left px-4 py-3 hover:bg-surface-muted flex items-center space-x-3 border-b border-theme-border last:border-b-0"
              >
                <MagnifyingGlassIcon className="h-4 w-4 text-ink-subtle flex-shrink-0" />
                <span className="text-ink">{suggestion}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default SearchBar;