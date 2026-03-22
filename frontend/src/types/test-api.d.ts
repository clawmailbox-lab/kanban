export {};

declare global {
  interface Window {
    __kanbanTestApi?: {
      moveCardToColumn: (cardTitle: string, toColumnId: string) => void | Promise<void>;
    };
  }
}
