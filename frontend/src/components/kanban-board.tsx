"use client";

import { useEffect, useMemo, useState } from "react";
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
  findCardLocation,
  moveCard,
  renameColumn,
  type Board,
  type Card,
  type CardDraft,
  type Column,
} from "@/lib/board";
import styles from "./kanban-board.module.css";

type ColumnDrafts = Record<string, CardDraft>;
type ActiveComposer = {
  columnId: string;
  columnName: string;
} | null;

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

function CardShell({
  card,
  className,
  deleteLabel,
  handleLabel,
  onDelete,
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
  handleLabel?: string;
  onDelete?: () => void;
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
      {onDelete ? (
        <div className={styles.cardActions}>
          <button
            type="button"
            className={styles.deleteButton}
            aria-label={deleteLabel}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
      ) : null}
    </article>
  );
}

function SortableCard({
  card,
  onDelete,
}: {
  card: Card;
  onDelete: (cardId: string) => void;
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
      handleLabel={`Move ${card.title}`}
      onDelete={() => onDelete(card.id)}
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
}: {
  column: Column;
  index: number;
  onRename: (columnId: string, name: string) => void;
  onRenameCommit: (columnId: string, name: string) => void;
  onOpenComposer: (columnId: string, columnName: string) => void;
  onDeleteCard: (cardId: string) => void;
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
            <SortableCard
              key={card.id}
              card={card}
              onDelete={onDeleteCard}
            />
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

export function KanbanBoard() {
  const [board, setBoard] = useState(createInitialBoard);
  const [drafts, setDrafts] = useState<ColumnDrafts>(() =>
    createEmptyDrafts(createInitialBoard()),
  );
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [activeComposer, setActiveComposer] = useState<ActiveComposer>(null);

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

  const activeCard = activeCardId
    ? board.columns.flatMap((column) => column.cards).find((card) => card.id === activeCardId) ??
      null
    : null;

  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      return;
    }

    window.__kanbanTestApi = {
      moveCardToColumn: (cardTitle, toColumnId) => {
        setBoard((currentBoard) => {
          const card = currentBoard.columns
            .flatMap((column) => column.cards)
            .find((item) => item.title === cardTitle);
          const destinationColumn = currentBoard.columns.find(
            (column) => column.id === toColumnId,
          );

          if (!card || !destinationColumn) {
            return currentBoard;
          }

          return moveCard(currentBoard, {
            cardId: card.id,
            toColumnId,
            toIndex: destinationColumn.cards.length,
          });
        });
      },
    };

    return () => {
      delete window.__kanbanTestApi;
    };
  }, []);

  function handleRename(columnId: string, name: string) {
    setBoard((currentBoard) => renameColumn(currentBoard, columnId, name));
  }

  function handleRenameCommit(columnId: string, name: string) {
    const nextName = name.trim() || "Untitled";
    setBoard((currentBoard) => renameColumn(currentBoard, columnId, nextName));
  }

  function handleDraftChange(
    columnId: string,
    field: keyof CardDraft,
    value: string,
  ) {
    setDrafts((currentDrafts) => ({
      ...currentDrafts,
      [columnId]: {
        ...currentDrafts[columnId],
        [field]: value,
      },
    }));
  }

  function handleAddCard(columnId: string) {
    setDrafts((currentDrafts) => ({
      ...currentDrafts,
      [columnId]: {
        title: "",
        details: "",
      },
    }));

    setBoard((currentBoard) => addCard(currentBoard, columnId, drafts[columnId]));
    setActiveComposer(null);
  }

  function handleDeleteCard(cardId: string) {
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
      const activeLocation = findCardLocation(currentBoard, activeData.cardId);

      if (!activeLocation) {
        return currentBoard;
      }

      if (overData.type === "card") {
        const overLocation = findCardLocation(currentBoard, overData.cardId);

        if (!overLocation || overLocation.columnId === activeLocation.columnId) {
          return currentBoard;
        }

        return moveCard(currentBoard, {
          cardId: activeData.cardId,
          toColumnId: overLocation.columnId,
          toIndex: overLocation.cardIndex,
        });
      }

      if (
        overData.type === "column" &&
        overData.columnId !== activeLocation.columnId
      ) {
        const destinationColumn = currentBoard.columns.find(
          (column) => column.id === overData.columnId,
        );

        if (!destinationColumn) {
          return currentBoard;
        }

        return moveCard(currentBoard, {
          cardId: activeData.cardId,
          toColumnId: destinationColumn.id,
          toIndex: destinationColumn.cards.length,
        });
      }

      return currentBoard;
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveCardId(null);

    const activeData = event.active.data.current;
    const overData = event.over?.data.current;

    if (activeData?.type !== "card" || !event.over) {
      return;
    }

    setBoard((currentBoard) => {
      const activeLocation = findCardLocation(currentBoard, activeData.cardId);

      if (!activeLocation) {
        return currentBoard;
      }

      if (overData?.type === "card") {
        const overLocation = findCardLocation(currentBoard, overData.cardId);

        if (!overLocation) {
          return currentBoard;
        }

        return moveCard(currentBoard, {
          cardId: activeData.cardId,
          toColumnId: overLocation.columnId,
          toIndex: overLocation.cardIndex,
        });
      }

      if (overData?.type === "column") {
        const destinationColumn = currentBoard.columns.find(
          (column) => column.id === overData.columnId,
        );

        if (!destinationColumn) {
          return currentBoard;
        }

        const toIndex = destinationColumn.cards.length;

        return moveCard(currentBoard, {
          cardId: activeData.cardId,
          toColumnId: destinationColumn.id,
          toIndex,
        });
      }

      return currentBoard;
    });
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
                  onRenameCommit={handleRenameCommit}
                  onOpenComposer={handleOpenComposer}
                  onDeleteCard={handleDeleteCard}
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
                  handleAddCard(activeComposer.columnId);
                }}
              >
                <div>
                  <label className={styles.label} htmlFor="modal-card-title">
                    Task title
                  </label>
                  <input
                    id="modal-card-title"
                    className={styles.input}
                    value={drafts[activeComposer.columnId].title}
                    data-testid="modal-card-title"
                    placeholder={`Add a task in ${activeComposer.columnName}`}
                    onChange={(event) =>
                      handleDraftChange(
                        activeComposer.columnId,
                        "title",
                        event.target.value,
                      )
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
                    value={drafts[activeComposer.columnId].details}
                    data-testid="modal-card-details"
                    placeholder="Keep the brief short and clear."
                    onChange={(event) =>
                      handleDraftChange(
                        activeComposer.columnId,
                        "details",
                        event.target.value,
                      )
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
                    disabled={!drafts[activeComposer.columnId].title.trim()}
                  >
                    Create task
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
