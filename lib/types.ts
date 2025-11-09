export type ScheduleEntry = {
  id: string;
  time: string;
  title: string;
  details?: string;
  category?: "work" | "study" | "personal";
};

export type Goal = {
  id: string;
  title: string;
  description?: string;
  deadline?: string;
  completed: boolean;
  progress: number;
};

export type Assignment = {
  id: string;
  course: string;
  title: string;
  dueDate: string;
  status: "not-started" | "in-progress" | "done";
  notes?: string;
};

export type Reminder = {
  id: string;
  title: string;
  dueDate?: string;
  course?: string;
  source?: "manual" | "canvas";
  link?: string;
  completed: boolean;
};

export type CanvasEvent = {
  uid: string;
  title: string;
  start: string;
  end?: string;
  course?: string;
  description?: string;
  url?: string;
};
