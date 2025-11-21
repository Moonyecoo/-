import React from 'react';
import { Language } from '../types';

interface Props {
  src: string | null;
  isLoading: boolean;
  alt: string;
  language: Language;
}

export const StoryImage: React.FC<Props> = ({ src, isLoading, alt, language }) => {
  const loadingText = language === 'en' ? 'Painting your story...' : '正在绘制你的故事...';
  const emptyText = language === 'en' ? 'No image generated yet' : '暂无图片';

  return (
    <div className="relative w-full aspect-square max-w-md mx-auto bg-white rounded-2xl shadow-xl border-8 border-white overflow-hidden group transform transition-all duration-500 hover:scale-[1.02]">
      {isLoading ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 z-10 animate-pulse">
          <div className="text-6xl mb-4 animate-bounce">🎨</div>
          <p className="text-slate-400 font-medium">{loadingText}</p>
        </div>
      ) : src ? (
        <img 
          src={src} 
          alt={alt} 
          className="w-full h-full object-cover animate-in fade-in duration-700"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-slate-400">
          <p>{emptyText}</p>
        </div>
      )}
      
      {/* Decorative Tape corners */}
      <div className="absolute top-0 left-0 w-16 h-16 border-t-4 border-l-4 border-yellow-400/20 rounded-tl-xl -translate-x-2 -translate-y-2"></div>
      <div className="absolute bottom-0 right-0 w-16 h-16 border-b-4 border-r-4 border-yellow-400/20 rounded-br-xl translate-x-2 translate-y-2"></div>
    </div>
  );
};