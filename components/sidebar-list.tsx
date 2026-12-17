import { getChats, removeChat, shareChat } from '@/app/actions/chatActions';
import { SidebarActions } from '@/components/sidebar-actions';
import { SidebarItem } from '@/components/sidebar-item';

export interface SidebarListProps {
  userId?: string;
}

export async function SidebarList({ userId }: SidebarListProps) {
  const chats = await getChats(userId);

  return (
    <div className="flex-1 overflow-auto">
      <h2 className="px-3 py-4 text-sm font-semibold">Chat history</h2>
      {chats?.length ? (
        <div className="space-y-2 px-2">
          {chats.map(
            chat =>
              chat && (
                <SidebarItem key={chat?.id} chat={chat}>
                  <SidebarActions
                    chat={chat}
                    removeChat={removeChat}
                    shareChat={shareChat}
                  />
                </SidebarItem>
              ),
          )}
        </div>
      ) : (
        <div className="p-8 text-center">
          <p className="text-sm text-muted-foreground">No chat history</p>
        </div>
      )}
    </div>
  );
}
