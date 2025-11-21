import React, { useState } from 'react';
import { BilingualText, Language } from '../types';

interface Props {
  question: BilingualText;
  options: BilingualText[];
  onSelect: (choice: BilingualText) => void;
  isLoading: boolean;
  language: Language;
}

export const OptionPanel: React.FC<Props> = ({ question, options, onSelect, isLoading, language }) => {
  const [customInput, setCustomInput] = useState("");

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customInput.trim()) {
      // For custom input, we just use the string for both languages unless we want to translate on the fly.
      // Simplicity: use same string.
      onSelect({ en: customInput.trim(), zh: customInput.trim() });
      setCustomInput("");
    }
  };

  const placeholder = language === 'en' ? "Or write your own idea..." : "或者写下你的想法...";
  const goBtn = language === 'en' ? "Go!" : "出发！";

  if (isLoading) {
    return (
      <div className="w-full max-w-2xl mx-auto bg-white/50 backdrop-blur-sm rounded-2xl p-6 border border-slate-200 shadow-sm opacity-50 pointer-events-none">
        <div className="h-6 w-3/4 bg-slate-200 rounded mb-6 animate-pulse"></div>
        <div className="space-y-3">
          <div className="h-12 w-full bg-slate-200 rounded-xl animate-pulse"></div>
          <div className="h-12 w-full bg-slate-200 rounded-xl animate-pulse"></div>
          <div className="h-12 w-full bg-slate-200 rounded-xl animate-pulse"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto bg-white/80 backdrop-blur-md rounded-2xl p-6 border border-slate-100 shadow-lg transition-all duration-500 translate-y-0">
      <h3 className="text-lg md:text-xl font-bold text-slate-700 mb-4 text-center">
        🌟 {question[language]}
      </h3>
      
      <div className="grid grid-cols-1 gap-3">
        {options.map((option, idx) => (
          <button
            key={idx}
            onClick={() => onSelect(option)}
            className="bg-white hover:bg-yellow-50 border-2 border-slate-100 hover:border-yellow-300 text-slate-600 hover:text-yellow-700 py-3 px-6 rounded-xl font-medium text-lg transition-all duration-200 transform hover:-translate-y-0.5 hover:shadow-md text-left group flex items-center"
          >
            <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 group-hover:bg-yellow-200 group-hover:text-yellow-700 flex items-center justify-center mr-4 text-sm font-bold transition-colors">
              {String.fromCharCode(65 + idx)}
            </span>
            {option[language]}
          </button>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100">
        <form onSubmit={handleCustomSubmit} className="flex gap-2">
          <input 
            type="text" 
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder={placeholder}
            className="flex-1 border-2 border-slate-200 rounded-xl px-4 py-2 focus:outline-none focus:border-yellow-400 focus:ring-2 focus:ring-yellow-100 transition-all bg-slate-50 focus:bg-white"
          />
          <button 
            type="submit"
            disabled={!customInput.trim()}
            className="bg-slate-800 text-white px-6 py-2 rounded-xl font-bold hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-slate-200"
          >
            {goBtn}
          </button>
        </form>
      </div>
    </div>
  );
};