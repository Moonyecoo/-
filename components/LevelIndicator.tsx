
import React from 'react';
import { GameLevel, Language } from '../types';

interface Props {
  currentLevel: GameLevel;
  language: Language;
  currentPage: number;
  totalPages: number;
}

const steps = [
  { level: GameLevel.Noun, label: { en: "Keyword", zh: "关键词" } },
  { level: GameLevel.Adjective, label: { en: "Look", zh: "外貌" } },
  { level: GameLevel.Location, label: { en: "Where", zh: "地点" } },
  { level: GameLevel.Action, label: { en: "Action", zh: "动作" } },
  { level: GameLevel.Time, label: { en: "Time", zh: "时间" } },
  { level: GameLevel.Rhetoric, label: { en: "Magic", zh: "结局" } },
];

export const LevelIndicator: React.FC<Props> = ({ currentLevel, language, currentPage, totalPages }) => {
  return (
    <div className="w-full max-w-2xl mx-auto mb-6 flex flex-col gap-2">
      {/* Page Counter */}
      <div className="flex justify-between items-center px-2">
         <span className="text-xs font-bold text-yellow-600 bg-yellow-100 px-2 py-1 rounded-full">
           {language === 'en' ? `Page ${currentPage} of ${totalPages}` : `第 ${currentPage} / ${totalPages} 页`}
         </span>
         <span className="text-xs font-bold text-slate-400">
           {language === 'en' ? `Step ${currentLevel === 0 ? 1 : currentLevel} of 6` : `第 ${currentLevel === 0 ? 1 : currentLevel}/6 步`}
         </span>
      </div>

      <div className="flex justify-between items-center relative">
        {/* Connecting Line */}
        <div className="absolute top-1/2 left-0 w-full h-1 bg-slate-200 -z-10 rounded-full"></div>
        
        {steps.map((step) => {
          // Handling logic:
          // If currentLevel is Start (0), Step 1 (Noun) should be highlighted as "Current" (Active), but not "Completed".
          // If currentLevel is Noun (1), Step 1 is Completed, Step 2 is Current.
          
          const isCompleted = currentLevel >= step.level && currentLevel !== GameLevel.Start;
          const isCurrent = (currentLevel === GameLevel.Start && step.level === GameLevel.Noun) || (currentLevel === step.level - 1 && currentLevel !== GameLevel.Start);
          // Correction: 
          // Level 1 (Noun done) -> Working on 2. 2 should be current.
          // Level 0 (Start) -> Working on 1. 1 should be current.
          
          const isActive = isCurrent && !isCompleted;

          return (
            <div key={step.level} className="flex flex-col items-center gap-1 bg-slate-50 px-1">
              <div 
                className={`
                  w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 border-2
                  ${isCompleted ? 'bg-yellow-400 border-yellow-500 text-white' : ''}
                  ${isActive ? 'bg-white border-yellow-400 text-yellow-600 scale-110 ring-4 ring-yellow-100' : ''}
                  ${!isCompleted && !isActive ? 'bg-white border-slate-300 text-slate-300' : ''}
                `}
              >
                {isCompleted ? '✓' : step.level}
              </div>
              <span className={`text-[10px] font-medium uppercase tracking-wider ${isActive || isCompleted ? 'text-yellow-600' : 'text-slate-300'}`}>
                {step.label[language]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
