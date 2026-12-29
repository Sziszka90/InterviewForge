export interface Technology {
  id: string;
  name: string;
  available: boolean;
}

export interface Question {
  id: number;
  technology: string;
  section: string;
  question: string;
  answer: string;
}

export interface NewQuestion {
  technology: string;
  section: string;
  question: string;
  answer: string;
}
