
import React, { useState, useEffect, useRef } from 'react';
import { GameLevel, StoryState, OptionPayload, ArtStyle, PageData, Language, BilingualText } from './types';
import { generateStoryOptions, generateStoryImage, translateStartWord, generateStoryPlan } from './services/geminiService';
import { LevelIndicator } from './components/LevelIndicator';
import { StoryImage } from './components/StoryImage';
import { OptionPanel } from './components/OptionPanel';

const MAX_PAGES = 10;

const INITIAL_STATE: StoryState = {
  keyword: "",
  fullSentence: { en: "", zh: "" },
  level: GameLevel.Noun,
  currentImage: null,
  referenceImage: null,
  artStyle: 'Cartoon',
  history: [],
  currentPage: 1,
  totalPages: MAX_PAGES,
  storyPlan: []
};

const STYLES: { id: ArtStyle; emoji: string; label: {en: string, zh: string} }[] = [
  { id: 'Cartoon', emoji: '🎨', label: { en: 'Cartoon', zh: '卡通' } },
  { id: 'Watercolor', emoji: '🖌️', label: { en: 'Watercolor', zh: '水彩' } },
  { id: 'Crayon', emoji: '🖍️', label: { en: 'Crayon', zh: '蜡笔' } },
  { id: '3D Clay', emoji: '🧸', label: { en: '3D Clay', zh: '黏土' } },
  { id: 'Pixel Art', emoji: '👾', label: { en: 'Pixel', zh: '像素' } },
];

const UI_TEXT = {
  en: {
    title: "Storybook Builder",
    save: "Save 💾",
    exit: "Exit",
    startTitle: "Storybook Builder",
    startSubtitle: "Create a 10-page story! We will write a full plan first, then you build each page.",
    placeholder: "e.g., Cat, Robot, Dragon...",
    startBtn: "Write Story Plan!",
    loading: "Writing your 10-page story plan...",
    resume: "📂 Resume Saved Story",
    history: "Story So Far",
    page: "Page",
    theEnd: "The End",
    writeNew: "Write Another Story ↺",
    saveStory: "Save Story 💾",
    style: "Style",
    generatedBy: "Powered by Google Gemini",
    errorWand: "Oh no! The magic wand broke temporarily. Please try again.",
    errorLoad: "Could not load saved game.",
    saveSuccess: "Story saved successfully! 💾",
    exitConfirm: "Are you sure you want to exit? Unsaved progress will be lost.",
    current: "Now",
    mode: "Mode",
    building: "Building Page"
  },
  zh: {
    title: "故事创作家",
    save: "保存 💾",
    exit: "退出",
    startTitle: "故事创作家",
    startSubtitle: "创作一本10页的绘本！我们会先写好完整故事，然后由你逐页完成。",
    placeholder: "例如：猫，机器人，龙...",
    startBtn: "生成故事大纲！",
    loading: "正在撰写10页故事大纲...",
    resume: "📂 继续未完成的故事",
    history: "故事进度",
    page: "页",
    theEnd: "全剧终",
    writeNew: "再写一个故事 ↺",
    saveStory: "保存故事 💾",
    style: "风格",
    generatedBy: "由 Google Gemini 提供支持",
    errorWand: "糟糕！魔杖暂时失灵了，请重试。",
    errorLoad: "无法读取存档。",
    saveSuccess: "故事已保存！💾",
    exitConfirm: "确定要退出吗？未保存的进度将丢失。",
    current: "当前",
    mode: "模式",
    building: "正在创作"
  }
};

const STORAGE_KEY = 'storybook_save_data_v3';

export default function App() {
  const [storyState, setStoryState] = useState<StoryState>(INITIAL_STATE);
  const [currentOptions, setCurrentOptions] = useState<OptionPayload>({ 
    options: [], 
    question: { en: "Let's start!", zh: "开始吧！" } 
  });
  const [loading, setLoading] = useState(false);
  const [startInput, setStartInput] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<ArtStyle>('Cartoon');
  const [language, setLanguage] = useState<Language>('en');
  const [hasSave, setHasSave] = useState(false);
  
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const historyScrollRef = useRef<HTMLDivElement>(null);

  // Check for save file on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    setHasSave(!!saved);
  }, []);

  // Scroll to bottom when content updates
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [storyState.fullSentence, currentOptions]);

  // Scroll history to end when updated
  useEffect(() => {
    if (historyScrollRef.current) {
      historyScrollRef.current.scrollLeft = historyScrollRef.current.scrollWidth;
    }
  }, [storyState.history]);

  const handleSave = () => {
    const saveData = {
      storyState,
      currentOptions,
      selectedStyle
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    setHasSave(true);
    alert(UI_TEXT[language].saveSuccess);
  };

  const handleLoad = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    
    try {
      const parsed = JSON.parse(saved);
      if (parsed.storyState && parsed.currentOptions) {
        setStoryState(parsed.storyState);
        setCurrentOptions(parsed.currentOptions);
        if (parsed.selectedStyle) setSelectedStyle(parsed.selectedStyle);
        if (parsed.storyState.keyword) setStartInput(parsed.storyState.keyword);
      }
    } catch (e) {
      console.error("Failed to load save", e);
      alert(UI_TEXT[language].errorLoad);
    }
  };

  const handleStartGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startInput.trim()) return;

    setLoading(true);
    const rawKeyword = startInput.trim();
    
    try {
      // 1. Translate input and Generate Full Story Plan (Parallel if needed, but plan depends on keyword)
      const translatedKeyword = await translateStartWord(rawKeyword);
      
      // This is the main change: Generate the 10-page plan first
      const plan = await generateStoryPlan(translatedKeyword.en);

      // Page 1 Context
      const firstPagePlan = plan[0];
      const firstPageSubject = firstPagePlan.keySubject.en;

      // Reset state for Page 1
      setStoryState({
        ...INITIAL_STATE,
        keyword: rawKeyword,
        fullSentence: translatedKeyword, // Keeps initial context
        artStyle: selectedStyle,
        history: [],
        currentPage: 1,
        level: GameLevel.Noun,
        storyPlan: plan
      });

      // 2. Fetch Image and Options for Page 1, Level 1 (Noun)
      // We use the PLAN to guide the options
      const [img, nextOpts] = await Promise.all([
        generateStoryImage(firstPageSubject, selectedStyle, null),
        generateStoryOptions(
          GameLevel.Noun, 
          firstPageSubject, // Use plan's subject as base
          firstPageSubject, 
          [], 
          firstPagePlan
        )
      ]);

      setStoryState(prev => ({
        ...prev,
        keyword: rawKeyword,
        fullSentence: { en: firstPageSubject, zh: firstPagePlan.keySubject.zh }, // Start with subject
        currentImage: img,
        referenceImage: img, // Save first character as reference
        level: GameLevel.Noun, // Completed Level 1, options are for Level 2
        artStyle: selectedStyle
      }));
      setCurrentOptions(nextOpts);
    } catch (err) {
      console.error(err);
      alert(UI_TEXT[language].errorWand);
    } finally {
      setLoading(false);
    }
  };

  const handleChoice = async (choice: BilingualText) => {
    setLoading(true);
    
    let nextLevel = storyState.level + 1;
    let newEn = storyState.fullSentence.en;
    let newZh = storyState.fullSentence.zh;

    // Get current page plan
    const currentPageIndex = storyState.currentPage - 1;
    const currentPlan = storyState.storyPlan[currentPageIndex];

    // --- LOGIC FOR START OF NEW PAGE (Level 0 -> Level 1) ---
    if (storyState.level === GameLevel.Start) {
        // User selected the keyword/subject for the new page (from Start options)
        newEn = choice.en;
        newZh = choice.zh;
        nextLevel = GameLevel.Noun; // We have completed Step 1 (Keyword)
        
        // Generate the base image for this new page
        const img = await generateStoryImage(newEn, storyState.artStyle, storyState.referenceImage);
        
        // Get options for Level 2 (Adjective), passing the PLAN
        const nextOpts = await generateStoryOptions(
          GameLevel.Noun, 
          newEn, 
          newEn, 
          storyState.history,
          currentPlan
        );
        
        setStoryState(prev => ({
            ...prev,
            level: GameLevel.Noun,
            fullSentence: { en: newEn, zh: newZh },
            currentImage: img,
            keyword: choice.en
        }));
        setCurrentOptions(nextOpts);
        setLoading(false);
        return;
    }

    // --- LOGIC FOR STEPS 1-6 ---
    if (storyState.level === GameLevel.Noun) {
      // Noun -> Adjective
      // Ensure clean spacing
      if (choice.en.toLowerCase().startsWith("a ") || choice.en.toLowerCase().startsWith("the ")) {
          newEn = `${choice.en} ${storyState.fullSentence.en}`;
      } else {
          newEn = `${choice.en} ${storyState.fullSentence.en}`;
      }
      newZh = `${choice.zh}${storyState.fullSentence.zh}`;
    } else {
      // Append text
      newEn = `${newEn} ${choice.en}`;
      newZh = `${newZh}${choice.zh}`;
    }

    const newSentence: BilingualText = { en: newEn, zh: newZh };

    // Check if Page is Finished (Rhetoric Step Done)
    if (nextLevel === GameLevel.Finished) {
      // 1. Finalize Current Page
      const finalImg = await generateStoryImage(newSentence.en, storyState.artStyle, storyState.referenceImage);

      const completedPage: PageData = {
          sentence: newSentence,
          image: finalImg || storyState.currentImage || "" 
      };
      
      const newHistory = [...storyState.history, completedPage];

      // 2. Check if Story is completely finished (10 pages)
      if (storyState.currentPage >= MAX_PAGES) {
         setStoryState(prev => ({
             ...prev,
             history: newHistory,
             fullSentence: newSentence, // Display final sentence
             currentImage: finalImg,
             level: GameLevel.Finished
         }));
         setLoading(false);
         return;
      }

      // 3. Prepare for Next Page
      const nextPageNum = storyState.currentPage + 1;
      const nextPagePlan = storyState.storyPlan[nextPageNum - 1];
      
      // Request Options for START of next page (Keyword/Subject)
      // Pass the NEXT PAGE PLAN to guide the "Start" options
      const startOptions = await generateStoryOptions(
          GameLevel.Start, 
          "", 
          "", 
          newHistory,
          nextPagePlan
      );

      setStoryState(prev => ({
          ...prev,
          history: newHistory,
          currentPage: nextPageNum,
          level: GameLevel.Start, // Reset to Start level
          fullSentence: { en: "", zh: "" }, 
          currentImage: finalImg, // Keep showing last image until new one generates
          keyword: "" 
      }));
      setCurrentOptions(startOptions);
      setLoading(false);
      return;
    }

    // --- NORMAL STEP TRANSITION ---
    // Update state locally first
    setStoryState(prev => ({
      ...prev,
      fullSentence: newSentence,
      level: nextLevel,
      currentImage: null // Clear to show loading
    }));

    try {
      // Pass currentPlan to keep options on track
      const [img, nextOpts] = await Promise.all([
        generateStoryImage(newSentence.en, storyState.artStyle, storyState.referenceImage),
        generateStoryOptions(
          nextLevel as GameLevel, 
          newSentence.en, 
          storyState.keyword, 
          storyState.history,
          currentPlan
        )
      ]);

      setStoryState(prev => ({
        ...prev,
        currentImage: img
      }));
      setCurrentOptions(nextOpts);

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (confirm(UI_TEXT[language].exitConfirm)) {
      setStoryState(INITIAL_STATE);
      setStartInput("");
      setSelectedStyle('Cartoon');
    }
  };

  const toggleLanguage = () => {
    setLanguage(prev => prev === 'en' ? 'zh' : 'en');
  };

  // --- RENDER: INTRO SCREEN ---
  if (!storyState.keyword) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 p-6">
        <div className="absolute top-4 right-4">
          <button onClick={toggleLanguage} className="bg-white/80 backdrop-blur border border-slate-200 px-4 py-2 rounded-full font-bold text-slate-600 shadow-sm hover:bg-white transition-all">
            {language === 'en' ? '中文' : 'English'}
          </button>
        </div>

        <div className="max-w-xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden p-8 md:p-12 text-center border-4 border-white ring-1 ring-slate-100">
          <div className="text-6xl mb-6 animate-bounce">🧙‍♂️✨</div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-800 mb-4 tracking-tight">
            {UI_TEXT[language].startTitle}
          </h1>
          <p className="text-slate-500 text-lg mb-8 leading-relaxed">
            {UI_TEXT[language].startSubtitle}
          </p>
          
          <form onSubmit={handleStartGame} className="relative max-w-sm mx-auto space-y-6">
            
            {/* Style Selector */}
            <div className="flex justify-between gap-2 mb-4 bg-slate-50 p-2 rounded-xl border border-slate-100">
              {STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setSelectedStyle(style.id)}
                  className={`flex-1 flex flex-col items-center p-2 rounded-lg transition-all duration-200 ${
                    selectedStyle === style.id 
                      ? 'bg-white shadow-md border border-yellow-200 scale-105' 
                      : 'hover:bg-slate-100 text-slate-400 grayscale hover:grayscale-0'
                  }`}
                  title={style.label[language]}
                >
                  <span className="text-xl mb-1">{style.emoji}</span>
                  <span className={`text-[10px] font-bold uppercase ${selectedStyle === style.id ? 'text-slate-800' : 'text-slate-400'}`}>
                    {style.label[language]}
                  </span>
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder={UI_TEXT[language].placeholder}
              value={startInput}
              onChange={(e) => setStartInput(e.target.value)}
              disabled={loading}
              className="w-full bg-slate-100 border-2 border-slate-200 text-slate-800 text-xl py-4 px-6 rounded-full focus:outline-none focus:border-yellow-400 focus:bg-white transition-all text-center font-bold placeholder-slate-300"
            />
            <button 
              type="submit"
              disabled={loading || !startInput.trim()}
              className="w-full bg-yellow-400 hover:bg-yellow-300 text-yellow-900 font-bold text-xl py-4 rounded-full shadow-lg shadow-yellow-200 transition-transform transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:scale-100"
            >
              {loading ? UI_TEXT[language].loading : UI_TEXT[language].startBtn}
            </button>
            
            {hasSave && (
              <button 
                type="button"
                onClick={handleLoad}
                className="w-full bg-white border-2 border-slate-200 text-slate-500 hover:text-yellow-600 hover:border-yellow-400 font-bold text-lg py-3 rounded-full transition-all flex items-center justify-center gap-2"
              >
                <span>📂</span> {UI_TEXT[language].resume}
              </button>
            )}
          </form>
        </div>
        
        <div className="mt-8 text-slate-400 text-sm font-medium">
          {UI_TEXT[language].generatedBy}
        </div>
      </div>
    );
  }

  // --- RENDER: FINISHED SCREEN ---
  if (storyState.level === GameLevel.Finished) {
    return (
      <div className="min-h-screen w-full bg-[#fdfbf7] flex flex-col items-center py-12 px-4 overflow-y-auto">
        <div className="max-w-4xl w-full bg-white shadow-2xl rounded-lg p-8 md:p-12 relative border border-slate-200">
           {/* Book binding effect */}
           <div className="absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-slate-300 to-slate-100 rounded-l-lg opacity-50 z-10"></div>
           
           <div className="absolute top-8 right-8 z-20">
             <button onClick={toggleLanguage} className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1 rounded-full text-sm font-bold transition-colors">
               {language === 'en' ? '中文' : 'English'}
             </button>
           </div>

           <div className="text-center mb-12 pl-6">
              <h2 className="text-4xl font-black text-slate-800 mb-2">{storyState.keyword}</h2>
              <div className="inline-block px-3 py-1 bg-slate-100 rounded-full text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
                {storyState.artStyle} {UI_TEXT[language].mode}
              </div>
              <div className="w-24 h-1 bg-yellow-400 mx-auto rounded-full"></div>
           </div>

           {/* Full Story Grid */}
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12 pl-6">
             {storyState.history.map((page, idx) => (
               <div key={idx} className="flex flex-col gap-3 p-4 bg-slate-50 rounded-lg border border-slate-100">
                 <div className="aspect-square rounded-md overflow-hidden bg-white shadow-sm">
                   {page.image && <img src={page.image} alt={`Page ${idx + 1}`} className="w-full h-full object-cover" />}
                 </div>
                 <p className="text-lg font-medium text-slate-700 font-serif leading-relaxed">{page.sentence[language]}</p>
                 <span className="text-xs font-bold text-slate-300 uppercase">{UI_TEXT[language].page} {idx + 1}</span>
               </div>
             ))}
           </div>
            
           <div className="flex justify-center items-center mb-8">
                <span className="text-2xl font-bold text-yellow-400 uppercase tracking-widest">✨ {UI_TEXT[language].theEnd} ✨</span>
           </div>

           <div className="flex justify-center gap-4 flex-wrap pl-6">
              <button 
                onClick={() => setStoryState(INITIAL_STATE)}
                className="bg-slate-800 text-white px-8 py-3 rounded-full font-bold hover:bg-slate-700 transition-colors shadow-lg"
              >
                {UI_TEXT[language].writeNew}
              </button>
              <button 
                onClick={handleSave} 
                className="bg-white text-slate-700 border-2 border-slate-200 px-8 py-3 rounded-full font-bold hover:border-blue-400 hover:text-blue-500 transition-colors shadow-lg"
              >
                {UI_TEXT[language].saveStory}
              </button>
           </div>
        </div>
      </div>
    );
  }

  // --- RENDER: GAMEPLAY SCREEN ---
  return (
    <div className="h-screen w-full flex flex-col bg-slate-50 overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b border-slate-100 p-4 flex items-center justify-between shadow-sm z-20 shrink-0">
        <div className="font-bold text-slate-700 text-lg flex items-center gap-2">
          <span>📖</span> {UI_TEXT[language].title}
          <span className="text-xs font-normal bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full ml-2 hidden md:inline-block">
            {storyState.artStyle} {UI_TEXT[language].mode}
          </span>
        </div>
        <div className="flex gap-3">
          <button onClick={toggleLanguage} className="text-sm bg-slate-100 text-slate-600 hover:bg-slate-200 px-3 py-2 rounded-full font-bold transition-colors">
             {language === 'en' ? '中文' : 'English'}
          </button>
          <button 
            onClick={handleSave} 
            className="text-sm bg-blue-50 text-blue-600 hover:bg-blue-100 px-4 py-2 rounded-full font-bold transition-colors flex items-center gap-1"
          >
            {UI_TEXT[language].save}
          </button>
          <button 
            onClick={handleReset} 
            className="text-sm text-slate-400 hover:text-red-400 transition-colors font-medium px-2"
          >
            {UI_TEXT[language].exit}
          </button>
        </div>
      </header>

      {/* Main Content Area - Scrollable */}
      <main className="flex-1 overflow-y-auto relative">
        <div className="max-w-3xl mx-auto p-6 pb-32">
          {/* Show Current Chapter Title from Plan */}
          {storyState.storyPlan.length > 0 && (
            <div className="text-center mb-4">
               <h3 className="text-sm font-bold text-yellow-600 uppercase tracking-wider mb-1">
                 {UI_TEXT[language].building} {storyState.currentPage}:
               </h3>
               <h2 className="text-xl font-bold text-slate-800">
                 {storyState.storyPlan[storyState.currentPage - 1]?.title[language]}
               </h2>
               <p className="text-xs text-slate-400 mt-1 px-8 line-clamp-1">
                  {storyState.storyPlan[storyState.currentPage - 1]?.plot[language]}
               </p>
            </div>
          )}

          <LevelIndicator 
             currentLevel={storyState.level} 
             language={language} 
             currentPage={storyState.currentPage}
             totalPages={MAX_PAGES}
          />
          
          <div className="space-y-8">
            {/* Current Image */}
            <StoryImage 
              src={storyState.currentImage} 
              isLoading={loading} 
              alt={storyState.fullSentence.en || "New Page"} 
              language={language}
            />

            {/* Current Story Text */}
            <div className="text-center space-y-2">
              {storyState.fullSentence.en ? (
                  <>
                      <div className="inline-block px-4 py-1 bg-yellow-100 text-yellow-800 text-xs font-bold uppercase tracking-wider rounded-full mb-2">
                        {UI_TEXT[language].page} {storyState.currentPage}
                      </div>
                      <p className="text-2xl md:text-3xl font-medium text-slate-800 leading-relaxed transition-all duration-300 min-h-[3rem]">
                        {storyState.fullSentence[language]}
                        <span className="inline-block w-2 h-2 bg-yellow-400 rounded-full ml-2 animate-ping"></span>
                      </p>
                  </>
              ) : (
                  <p className="text-xl text-slate-400 italic animate-pulse">
                    {language === 'en' ? "What happens next?" : "这一页会发生什么呢？"}
                  </p>
              )}
            </div>
          </div>
          <div ref={scrollEndRef} />
        </div>
      </main>

      {/* Footer: History Strip + Controls */}
      <footer className="bg-white/90 backdrop-blur-lg border-t border-slate-200 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] z-30 flex flex-col">
        
        {/* History Strip (Only if history exists) */}
        {storyState.history.length > 0 && (
          <div className="w-full max-w-3xl mx-auto px-4 pt-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{UI_TEXT[language].history}</span>
              <div className="h-px bg-slate-100 flex-1"></div>
            </div>
            <div 
              ref={historyScrollRef}
              className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x" 
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
              {storyState.history.map((page, idx) => (
                <div 
                  key={idx} 
                  className="flex-shrink-0 w-20 h-20 relative group rounded-lg overflow-hidden border-2 border-slate-100 snap-start"
                >
                  {page.image ? (
                    <img src={page.image} alt="" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                  ) : (
                    <div className="w-full h-full bg-slate-100 flex items-center justify-center text-lg">📄</div>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[8px] p-1 truncate">
                    {page.sentence[language]}
                  </div>
                  <div className="absolute top-0 left-0 bg-white/80 text-slate-800 text-[8px] px-1 rounded-br font-bold">
                    {idx + 1}
                  </div>
                </div>
              ))}
              {/* Placeholder for current page being built */}
               <div className="flex-shrink-0 w-20 h-20 rounded-lg border-2 border-yellow-200 bg-yellow-50 flex items-center justify-center text-yellow-400 animate-pulse snap-start">
                 <span className="text-xs font-bold">{UI_TEXT[language].current}</span>
               </div>
            </div>
          </div>
        )}

        <div className="p-6 pt-2">
          <div className="max-w-3xl mx-auto">
            <OptionPanel 
              question={currentOptions.question} 
              options={currentOptions.options} 
              onSelect={handleChoice}
              isLoading={loading}
              language={language}
            />
          </div>
        </div>
      </footer>
    </div>
  );
}
