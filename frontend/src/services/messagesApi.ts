import api from './api';
export interface Chat {
  id: string;
  title: string;
  unread: number;
}
export interface Message {
  id: number;
  is_read: boolean;
  text: string;
  sender: string;
  created_at: string;
}
export interface Notice {
  id: number;
  title: string;
  event: string;
  target: string;
  is_read: boolean;
}
export const messagesApi = {
  start: async (property_id: string) => (await api.post<Chat>('/conversations/', { property_id })).data,
  chats: async () => (await api.get<Chat[]>('/conversations/')).data,
  messages: async (id: string) => (await api.get<Message[]>('/conversations/' + id + '/messages/')).data,
  send: (id: string, text: string) => api.post('/conversations/' + id + '/messages/', { text }),
  read: (id: string) => api.patch('/conversations/' + id + '/read/'),
  notices: async () => (await api.get<Notice[]>('/notifications/')).data,
  markRead: () => api.patch('/notifications/read/'),
};
