export type Card = {
  id: string;
  title: string;
  details: string;
};

export type Column = {
  id: string;
  name: string;
  cards: Card[];
};

export type Board = {
  columns: Column[];
};

export type CardDraft = {
  title: string;
  details: string;
};

export type CardLocation = {
  columnId: string;
  columnIndex: number;
  cardIndex: number;
};

export type MoveCardInput = {
  cardId: string;
  toColumnId: string;
  toIndex: number;
};

export const createCardId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function renameColumn(
  board: Board,
  columnId: string,
  name: string,
): Board {
  return {
    columns: board.columns.map((column) =>
      column.id === columnId ? { ...column, name } : column,
    ),
  };
}

export function addCard(
  board: Board,
  columnId: string,
  draft: CardDraft,
  id = createCardId(),
): Board {
  const title = draft.title.trim();
  const details = draft.details.trim();

  if (!title) {
    return board;
  }

  return {
    columns: board.columns.map((column) =>
      column.id === columnId
        ? {
            ...column,
            cards: [
              ...column.cards,
              {
                id,
                title,
                details,
              },
            ],
          }
        : column,
    ),
  };
}

export function deleteCard(board: Board, cardId: string): Board {
  return {
    columns: board.columns.map((column) => ({
      ...column,
      cards: column.cards.filter((card) => card.id !== cardId),
    })),
  };
}

export function editCard(
  board: Board,
  cardId: string,
  draft: CardDraft,
): Board {
  const title = draft.title.trim();
  const details = draft.details.trim();

  if (!title) {
    return board;
  }

  return {
    columns: board.columns.map((column) => ({
      ...column,
      cards: column.cards.map((card) =>
        card.id === cardId
          ? {
              ...card,
              title,
              details,
            }
          : card,
      ),
    })),
  };
}

export function findCardLocation(
  board: Board,
  cardId: string,
): CardLocation | null {
  for (const [columnIndex, column] of board.columns.entries()) {
    const cardIndex = column.cards.findIndex((card) => card.id === cardId);

    if (cardIndex !== -1) {
      return {
        columnId: column.id,
        columnIndex,
        cardIndex,
      };
    }
  }

  return null;
}

export function moveCard(board: Board, input: MoveCardInput): Board {
  const source = findCardLocation(board, input.cardId);
  const destinationColumnIndex = board.columns.findIndex(
    (column) => column.id === input.toColumnId,
  );

  if (!source || destinationColumnIndex === -1) {
    return board;
  }

  const sourceColumn = board.columns[source.columnIndex];
  const card = sourceColumn.cards[source.cardIndex];

  if (!card) {
    return board;
  }

  const nextColumns = board.columns.map((column) => ({
    ...column,
    cards: [...column.cards],
  }));

  nextColumns[source.columnIndex].cards.splice(source.cardIndex, 1);

  const adjustedIndex =
    source.columnId === input.toColumnId && input.toIndex > source.cardIndex
      ? input.toIndex - 1
      : input.toIndex;

  const boundedIndex = Math.max(
    0,
    Math.min(adjustedIndex, nextColumns[destinationColumnIndex].cards.length),
  );

  nextColumns[destinationColumnIndex].cards.splice(boundedIndex, 0, card);

  return {
    columns: nextColumns,
  };
}
