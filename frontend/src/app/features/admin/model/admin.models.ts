export interface AdminTechnology {
  id: string;
  name: string;
  available: boolean;
}

export interface AdminQuestion {
  id: number;
  technology: string;
  section: string;
  question: string;
  answer: string;
  is_user_created: boolean;
}
