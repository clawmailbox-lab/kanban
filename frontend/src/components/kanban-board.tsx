"use client";

import { startTransition, useEffect, useEffectEvent, useMemo, useState } from "react";
import {
  closestCorners,
  pointerWithin,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import { createInitialBoard } from "@/lib/board-data";
import {
  addCard,
  deleteCard,
  editCard,
  findCardLocation,
  moveCard,
  renameColumn,
  type Board,
  type Card,
  type CardDraft,
  type Column,
  type MoveCardInput,
} from "@/lib/board";
import styles from "./kanban-board.module.css";

type ColumnDrafts = Record<string, CardDraft>;
type ActiveComposer = {
  columnId: string;
  columnName: string;
} | null;
type ActiveEditor = {
  cardId: string;
  columnName: string;
} | null;

type KanbanBoardProps = {
  initialBoard?: Board;
  username?: string;
  statusMessage?: string | null;
  onRefreshBoard?: () => Promise<Board>;
  onRenameColumn?: (columnId: string, name: string) => Promise<Board>;
  onCreateCard?: (columnId: string, draft: CardDraft) => Promise<Board>;
  onEditCard?: (cardId: string, draft: CardDraft) => Promise<Board>;
  onDeleteCard?: (cardId: string) => Promise<Board>;
  onMoveCard?: (input: MoveCardInput) => Promise<Board>;
  onLogout?: () => Promise<void> | void;
};

const columnAccents = [
  "var(--accent-yellow)",
  "var(--blue-primary)",
  "var(--purple-secondary)",
  "var(--dark-navy)",
  "color-mix(in srgb, var(--blue-primary) 58%, var(--accent-yellow))",
];

function createEmptyDrafts(board: Board): ColumnDrafts {
  return Object.fromEntries(
    board.columns.map((column) => [
      column.id,
      {
        title: "",
        details: "",
      },
    ]),
  );
}

function createCardDraft(card: Card): CardDraft {
  return {
    title: card.title,
    details: card.details,
  };
}

function getColumnName(board: Board, columnId: string) {
  return board.columns.find((column) => column.id === columnId)?.name.trim() || "Untitled";
}

function getCardById(board: Board, cardId: string) {
  return board.columns.flatMap((column) => column.cards).find((card) => card.id === cardId) ?? null;
}

function isSameMove(board: Board, input: MoveCardInput) {
  const source = findCardLocation(board, input.cardId);

  if (!source) {
    return true;
  }

  if (source.columnId !== input.toColumnId) {
    return false;
  }

  const adjustedIndex = input.toIndex > source.cardIndex ? input.toIndex - 1 : input.toIndex;
  return adjustedIndex === source.cardIndex;
}

function resolveMoveInput(
  board: Board,
  cardId: string,
  overData: Record<string, unknown> | undefined,
) {
  const activeLocation = findCardLocation(board, cardId);

  if (!activeLocation || !overData) {
    return null;
  }

  if (overData.type === "card" && typeof overData.cardId === "string") {
    const overLocation = findCardLocation(board, overData.cardId);

    if (!overLocation) {
      return null;
    }

    return {
      cardId,
      toColumnId: overLocation.columnId,
      toIndex: overLocation.cardIndex,
    } satisfies MoveCardInput;
  }

  if (overData.type === "column" && typeof overData.columnId === "string") {
    const destinationColumn = board.columns.find((column) => column.id === overData.columnId);

    if (!destinationColumn) {
      return null;
    }

    return {
      cardId,
      toColumnId: destinationColumn.id,
      toIndex: destinationColumn.cards.length,
    } satisfies MoveCardInput;
  }

  return null;
}

function CardShell({
  card,
  className,
  deleteLabel,
  editLabel,
  handleLabel,
  onDelete,
  onEdit,
  attributes,
  listeners,
  setNodeRef,
  activatorRef,
  style,
  testId,
}: {
  card: Card;
  className?: string;
  deleteLabel: string;
  editLabel?: string;
  handleLabel?: string;
  onDelete?: () => void;
  onEdit?: () => void;
  attributes?: ReturnType<typeof useSortable>["attributes"];
  listeners?: ReturnType<typeof useSortable>["listeners"];
  setNodeRef?: ReturnType<typeof useSortable>["setNodeRef"];
  activatorRef?: ReturnType<typeof useSortable>["setActivatorNodeRef"];
  style?: React.CSSProperties;
  testId?: string;
}) {
  return (
    <article ref={setNodeRef} className={className} style={style} data-testid={testId}>
      {listeners && attributes && handleLabel ? (
        <button
          ref={activatorRef}
          type="button"
          className={styles.cardHandle}
          aria-label={handleLabel}
          {...attributes}
          {...listeners}
        >
          <span />
          <span />
          <span />
        </button>
      ) : (
        <div className={styles.cardGrip} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
      <div>
        <h3 className={styles.cardTitle}>{card.title}</h3>
      </div>
      <p className={styles.cardDetails}>{card.details}</p>
      {onDelete || onEdit ? (
        <div className={styles.cardActions}>
          {onEdit && editLabel ? (
            <button
              type="button"
              className={styles.editButton}
              aria-label={editLabel}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onEdit}
            >
              Edit
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              className={styles.deleteButton}
              aria-label={deleteLabel}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onDelete}
            >
              Delete
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function SortableCard({
  card,
  onDelete,
  onEdit,
}: {
  card: Card;
  onDelete: (cardId: string) => void;
  onEdit: (cardId: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `card:${card.id}`,
    data: {
      type: "card",
      cardId: card.id,
    },
  });

  return (
    <CardShell
      card={card}
      className={`${styles.card} ${isDragging ? styles.cardDragging : ""}`}
      deleteLabel={`Delete ${card.title}`}
      editLabel={`Edit ${card.title}`}
      handleLabel={`Move ${card.title}`}
      onDelete={() => onDelete(card.id)}
      onEdit={() => onEdit(card.id)}
      setNodeRef={setNodeRef}
      activatorRef={setActivatorNodeRef}
      attributes={attributes}
      listeners={listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      testId={`card-${card.id}`}
    />
  );
}

function ColumnDropzone({
  column,
  index,
  onRename,
  onRenameCommit,
  onOpenComposer,
  onDeleteCard,
  onEditCard,
}: {
  column: Column;
  index: number;
  onRename: (columnId: string, name: string) => void;
  onRenameCommit: (columnId: string, name: string) => void;
  onOpenComposer: (columnId: string, columnName: string) => void;
  onDeleteCard: (cardId: string) => void;
  onEditCard: (cardId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${column.id}`,
    data: {
      type: "column",
      columnId: column.id,
    },
  });

  const columnName = column.name.trim() || "Untitled";

  return (
    <section
      className={styles.column}
      data-testid={`column-${column.id}`}
      data-column-id={column.id}
      style={
        {
          "--column-accent": columnAccents[index % columnAccents.length],
        } as React.CSSProperties
      }
    >
      <header className={styles.columnHeader}>
        <div className={styles.columnHeaderTop}>
          <input
            className={styles.columnInput}
            value={column.name}
            placeholder="Untitled"
            aria-label={`Column name ${index + 1}`}
            data-testid={`column-name-${column.id}`}
            onChange={(event) => onRename(column.id, event.target.value)}
            onBlur={(event) => onRenameCommit(column.id, event.target.value)}
          />
          <span className={styles.columnCount} aria-label={`${column.cards.length} cards`}>
            {column.cards.length}
          </span>
        </div>
        <div className={styles.columnAccent} />
      </header>

      <div
        ref={setNodeRef}
        className={`${styles.dropzone} ${isOver ? styles.dropzoneActive : ""}`}
        data-testid={`column-dropzone-${column.id}`}
      >
        <SortableContext
          items={column.cards.map((card) => `card:${card.id}`)}
          strategy={verticalListSortingStrategy}
        >
          {column.cards.map((card) => (
            <SortableCard key={card.id} card={card} onDelete={onDeleteCard} onEdit={onEditCard} />
          ))}
        </SortableContext>

        {column.cards.length === 0 ? (
          <div className={styles.emptyState}>
            {columnName} is clear. Add a card or drop one here to keep work moving.
          </div>
        ) : null}
      </div>

      <div className={styles.composer}>
        <button
          type="button"
          className={styles.addCardTrigger}
          onClick={() => onOpenComposer(column.id, columnName)}
        >
          Add task
        </button>
      </div>
    </section>
  );
}

export function KanbanBoard({
  initialBoard,
  username,
  statusMessage,
  onRefreshBoard,
  onRenameColumn,
  onCreateCard,
  onEditCard,
  onDeleteCard,
  onMoveCard,
  onLogout,
}: KanbanBoardProps) {
  const [board, setBoard] = useState(() => initialBoard ?? createInitialBoard());
  const [drafts, setDrafts] = useState<ColumnDrafts>(() =>
    createEmptyDrafts(initialBoard ?? createInitialBoard()),
  );
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [activeComposer, setActiveComposer] = useState<ActiveComposer>(null);
  const [activeEditor, setActiveEditor] = useState<ActiveEditor>(null);
  const [editorDraft, setEditorDraft] = useState<CardDraft>({
    title: "",
    details: "",
  });
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  useEffect(() => {
    if (!initialBoard) {
      return;
    }

    startTransition(() => {
      setBoard(initialBoard);
      setDrafts(createEmptyDrafts(initialBoard));
    });
  }, [initialBoard]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const collisionDetection = useMemo(
    () => (args: Parameters<typeof closestCorners>[0]) => {
      const pointerCollisions = pointerWithin(args);

      if (pointerCollisions.length > 0) {
        return pointerCollisions;
      }

      return closestCorners(args);
    },
    [],
  );

  const totalCards = useMemo(
    () => board.columns.reduce((count, column) => count + column.cards.length, 0),
    [board],
  );

  const activeCard = activeCardId ? getCardById(board, activeCardId) : null;
  const activeEditorCard = activeEditor ? getCardById(board, activeEditor.cardId) : null;

  async function recoverBoard(message: string) {
    setFeedbackMessage(message);

    if (!onRefreshBoard) {
      return;
    }

    try {
      const refreshedBoard = await onRefreshBoard();
      startTransition(() => setBoard(refreshedBoard));
    } catch (refreshError) {
      setFeedbackMessage(
        refreshError instanceof Error ? refreshError.message : message,
      );
    }
  }

  async function syncBoard(request: Promise<Board>, fallbackMessage: string) {
    setIsWorking(true);
    setFeedbackMessage(null);

    try {
      const nextBoard = await request;
      startTransition(() => setBoard(nextBoard));
      return nextBoard;
    } catch (error) {
      const message = error instanceof Error ? error.message : fallbackMessage;
      await recoverBoard(message);
      return null;
    } finally {
      setIsWorking(false);
    }
  }

  const moveCardToColumnForTests = useEffectEvent(async (cardTitle: string, toColumnId: string) => {
    const card = board.columns.flatMap((column) => column.cards).find((item) => item.title === cardTitle);
    const destinationColumn = board.columns.find((column) => column.id === toColumnId);

    if (!card || !destinationColumn) {
      return;
    }

    const nextMove = {
      cardId: card.id,
      toColumnId,
      toIndex: destinationColumn.cards.length,
    } satisfies MoveCardInput;

    if (isSameMove(board, nextMove)) {
      return;
    }

    startTransition(() => setBoard(moveCard(board, nextMove)));

    if (onMoveCard) {
      await syncBoard(onMoveCard(nextMove), "Card move failed.");
    }
  });

  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      return;
    }

    window.__kanbanTestApi = {
      moveCardToColumn: (cardTitle, toColumnId) => moveCardToColumnForTests(cardTitle, toColumnId),
    };

    return () => {
      delete window.__kanbanTestApi;
    };
  }, []);

  function handleRename(columnId: string, name: string) {
    setBoard((currentBoard) => renameColumn(currentBoard, columnId, name));
  }

  async function handleRenameCommit(columnId: string, name: string) {
    const nextName = name.trim() || "Untitled";
    setBoard((currentBoard) => renameColumn(currentBoard, columnId, nextName));

    if (onRenameColumn) {
      await syncBoard(onRenameColumn(columnId, nextName), "Column rename failed.");
    }
  }

  function handleDraftChange(columnId: string, field: keyof CardDraft, value: string) {
    setDrafts((currentDrafts) => ({
      ...currentDrafts,
      [columnId]: {
        ...currentDrafts[columnId],
        [field]: value,
      },
    }));
  }

  function handleEditorDraftChange(field: keyof CardDraft, value: string) {
    setEditorDraft((currentDraft) => ({
      ...currentDraft,
      [field]: value,
    }));
  }

  async function handleAddCard(columnId: string) {
    const draft = drafts[columnId];

    if (!draft.title.trim()) {
      return;
    }

    if (onCreateCard) {
      const nextBoard = await syncBoard(onCreateCard(columnId, draft), "Card creation failed.");

      if (nextBoard) {
        setDrafts((currentDrafts) => ({
          ...currentDrafts,
          [columnId]: {
            title: "",
            details: "",
          },
        }));
        setActiveComposer(null);
      }

      return;
    }

    setBoard((currentBoard) => addCard(currentBoard, columnId, draft));
    setDrafts((currentDrafts) => ({
      ...currentDrafts,
      [columnId]: {
        title: "",
        details: "",
      },
    }));
    setActiveComposer(null);
  }

  async function handleDeleteCard(cardId: string) {
    if (onDeleteCard) {
      await syncBoard(onDeleteCard(cardId), "Card deletion failed.");
      return;
    }

    setBoard((currentBoard) => deleteCard(currentBoard, cardId));
  }

  function handleOpenComposer(columnId: string, columnName: string) {
    setActiveComposer({
      columnId,
      columnName,
    });
  }

  function handleCloseComposer() {
    setActiveComposer(null);
  }

  function handleOpenEditor(cardId: string) {
    const location = findCardLocation(board, cardId);
    const card = getCardById(board, cardId);

    if (!location || !card) {
      return;
    }

    setActiveEditor({
      cardId,
      columnName: getColumnName(board, location.columnId),
    });
    setEditorDraft(createCardDraft(card));
  }

  function handleCloseEditor() {
    setActiveEditor(null);
  }

  async function handleSaveEditor() {
    if (!activeEditor || !editorDraft.title.trim()) {
      return;
    }

    if (onEditCard) {
      const nextBoard = await syncBoard(
        onEditCard(activeEditor.cardId, editorDraft),
        "Card update failed.",
      );

      if (nextBoard) {
        setActiveEditor(null);
      }

      return;
    }

    setBoard((currentBoard) => editCard(currentBoard, activeEditor.cardId, editorDraft));
    setActiveEditor(null);
  }

  function handleDragStart(event: DragStartEvent) {
    const activeData = event.active.data.current;

    if (activeData?.type === "card") {
      setActiveCardId(activeData.cardId);
    }
  }

  function handleDragOver(event: DragOverEvent) {
    const activeData = event.active.data.current;
    const overData = event.over?.data.current;

    if (activeData?.type !== "card" || !overData) {
      return;
    }

    setBoard((currentBoard) => {
      const nextMove = resolveMoveInput(currentBoard, activeData.cardId, overData);

      if (!nextMove) {
        return currentBoard;
      }

      const source = findCardLocation(currentBoard, activeData.cardId);

      if (!source || source.columnId === nextMove.toColumnId) {
        return currentBoard;
      }

      return moveCard(currentBoard, nextMove);
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveCardId(null);

    const activeData = event.active.data.current;
    const overData = event.over?.data.current;

    if (activeData?.type !== "card" || !overData) {
      return;
    }

    let persistedMove: MoveCardInput | null = null;

    setBoard((currentBoard) => {
      const nextMove = resolveMoveInput(currentBoard, activeData.cardId, overData);

      if (!nextMove || isSameMove(currentBoard, nextMove)) {
        return currentBoard;
      }

      persistedMove = nextMove;
      return moveCard(currentBoard, nextMove);
    });

    if (persistedMove && onMoveCard) {
      void syncBoard(onMoveCard(persistedMove), "Card move failed.");
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <section className={styles.hero}>
          <div className={styles.heroMeta}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowDot} />
              Single-board MVP
            </span>
            <div className={styles.sessionMeta}>
              {username ? <span className={styles.sessionBadge}>Signed in as {username}</span> : null}
              {onLogout ? (
                <button
                  type="button"
                  className={styles.logoutButton}
                  disabled={isWorking}
                  onClick={() => void onLogout()}
                >
                  Logout
                </button>
              ) : null}
            </div>
          </div>
          <div>
            <h1 className={styles.heroTitle}>Momentum Board</h1>
            <p className={styles.heroText}>
              A focused five-column Kanban board with polished drag-and-drop,
              editable lane names, and just enough structure to keep a team in
              motion.
            </p>
          </div>
          <div className={styles.heroStats}>
            <div className={styles.stat}>
              <p className={styles.statLabel}>Columns</p>
              <p className={styles.statValue}>{board.columns.length}</p>
            </div>
            <div className={styles.stat}>
              <p className={styles.statLabel}>Open Cards</p>
              <p className={styles.statValue}>{totalCards}</p>
            </div>
            <div className={styles.stat}>
              <p className={styles.statLabel}>Board Type</p>
              <p className={styles.statValue}>Single</p>
            </div>
          </div>
          {statusMessage || feedbackMessage ? (
            <div
              className={`${styles.notice} ${feedbackMessage ? styles.noticeError : ""}`}
              role={feedbackMessage ? "alert" : "status"}
            >
              {feedbackMessage ?? statusMessage}
            </div>
          ) : null}
        </section>

        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          modifiers={[restrictToWindowEdges]}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveCardId(null)}
        >
          <div className={styles.boardScroller}>
            <div className={styles.board}>
              {board.columns.map((column, index) => (
                <ColumnDropzone
                  key={column.id}
                  column={column}
                  index={index}
                  onRename={handleRename}
                  onRenameCommit={(columnId, name) => void handleRenameCommit(columnId, name)}
                  onOpenComposer={handleOpenComposer}
                  onDeleteCard={(cardId) => void handleDeleteCard(cardId)}
                  onEditCard={handleOpenEditor}
                />
              ))}
            </div>
          </div>

          <DragOverlay>
            {activeCard ? (
              <CardShell
                card={activeCard}
                deleteLabel={`Delete ${activeCard.title}`}
                className={`${styles.card} ${styles.cardOverlay}`}
              />
            ) : null}
          </DragOverlay>
        </DndContext>

        {activeComposer ? (
          <div
            className={styles.modalBackdrop}
            role="presentation"
            onClick={handleCloseComposer}
          >
            <div
              className={styles.modal}
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-task-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className={styles.modalHeader}>
                <div>
                  <p className={styles.modalEyebrow}>New task</p>
                  <h2 id="add-task-title" className={styles.modalTitle}>
                    Add a task to {activeComposer.columnName}
                  </h2>
                </div>
                <button
                  type="button"
                  className={styles.modalClose}
                  aria-label="Close add task dialog"
                  onClick={handleCloseComposer}
                >
                  Close
                </button>
              </div>

              <form
                className={styles.modalForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleAddCard(activeComposer.columnId);
                }}
              >
                <div>
                  <label className={styles.label} htmlFor="modal-card-title">
                    Task title
                  </label>
                  <input
                    id="modal-card-title"
                    className={styles.input}
                    value={drafts[activeComposer.columnId]?.title ?? ""}
                    data-testid="modal-card-title"
                    placeholder={`Add a task in ${activeComposer.columnName}`}
                    onChange={(event) =>
                      handleDraftChange(activeComposer.columnId, "title", event.target.value)
                    }
                  />
                </div>
                <div>
                  <label className={styles.label} htmlFor="modal-card-details">
                    Task description
                  </label>
                  <textarea
                    id="modal-card-details"
                    className={styles.textarea}
                    value={drafts[activeComposer.columnId]?.details ?? ""}
                    data-testid="modal-card-details"
                    placeholder="Keep the brief short and clear."
                    onChange={(event) =>
                      handleDraftChange(activeComposer.columnId, "details", event.target.value)
                    }
                  />
                </div>
                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.modalSecondaryButton}
                    onClick={handleCloseComposer}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={styles.addButton}
                    disabled={isWorking || !drafts[activeComposer.columnId]?.title.trim()}
                  >
                    Create task
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {activeEditor && activeEditorCard ? (
          <div className={styles.modalBackdrop} role="presentation" onClick={handleCloseEditor}>
            <div
              className={styles.modal}
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-task-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className={styles.modalHeader}>
                <div>
                  <p className={styles.modalEyebrow}>Edit task</p>
                  <h2 id="edit-task-title" className={styles.modalTitle}>
                    Edit {activeEditorCard.title}
                  </h2>
                  <p className={styles.modalMeta}>Currently in {activeEditor.columnName}</p>
                </div>
                <button
                  type="button"
                  className={styles.modalClose}
                  aria-label="Close edit task dialog"
                  onClick={handleCloseEditor}
                >
                  Close
                </button>
              </div>

              <form
                className={styles.modalForm}
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSaveEditor();
                }}
              >
                <div>
                  <label className={styles.label} htmlFor="edit-card-title">
                    Task title
                  </label>
                  <input
                    id="edit-card-title"
                    className={styles.input}
                    value={editorDraft.title}
                    onChange={(event) => handleEditorDraftChange("title", event.target.value)}
                  />
                </div>
                <div>
                  <label className={styles.label} htmlFor="edit-card-details">
                    Task description
                  </label>
                  <textarea
                    id="edit-card-details"
                    className={styles.textarea}
                    value={editorDraft.details}
                    onChange={(event) => handleEditorDraftChange("details", event.target.value)}
                  />
                </div>
                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.modalSecondaryButton}
                    onClick={handleCloseEditor}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={styles.addButton}
                    disabled={isWorking || !editorDraft.title.trim()}
                  >
                    Save changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
