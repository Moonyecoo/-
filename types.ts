
export enum GameLevel {
  Start = 0,
  Noun = 1,
  Adjective = 2,
  Location = 3,
  Action = 4,
  Time = 5,
  Rhetoric = 6,
  Finished = 7
}

export type ArtStyle = 'Cartoon' | 'Watercolor' | 'Crayon' | '3D Clay' | 'Pixel Art';

export type Language = 'en' | 'zh';

export interface BilingualText {
  en: string;
  zh: string;
}

export interface StoryPagePlan {
  pageNumber: number;
  title: BilingualText;
  plot: BilingualText; // The planned content for this page
  keySubject: BilingualText; // The suggested main subject
}

export interface StoryState {
  keyword: string; // Keeps the raw input
  fullSentence: BilingualText;
  level: GameLevel;
  currentImage: string | null; // Base64 data
  referenceImage: string | null; // The initial character image for consistency
  artStyle: ArtStyle;
  history: PageData[];
  currentPage: number;
  totalPages: number;
  storyPlan: StoryPagePlan[]; // The master plan for the 10 pages
}

export interface PageData {
  sentence: BilingualText;
  image: string;
}

export interface OptionPayload {
  options: BilingualText[];
  question: BilingualText;
}

export interface GenerateResult {
  image: string; // Base64
  nextOptions: OptionPayload;
}
