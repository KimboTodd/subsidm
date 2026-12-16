import { type UIMessage } from 'ai';

export interface Chat extends Record<string, any> {
  id: string;
  title: string;
  createdAt: Date;
  userId: string;
  path: string;
  messages: UIMessage[];
  sharePath?: string;
}
