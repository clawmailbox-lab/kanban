"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Board, CardDraft, MoveCardInput } from "@/lib/board";
import {
  createBoardCard,
  deleteBoardCard,
  editBoardCard,
  fetchBoard,
  getErrorMessage,
  logout,
  moveBoardCard,
  readSession,
  renameBoardColumn,
} from "@/lib/api";
import { KanbanBoard } from "@/components/kanban-board";
import styles from "./board-app.module.css";

type SessionState = {
  authenticated: boolean;
  username: string | null;
};

export function BoardApp() {
  const router = useRouter();
  const [board, setBoard] = useState<Board | null>(null);
  const [session, setSession] = useState<SessionState | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadBoard() {
      try {
        const nextSession = await readSession();

        if (cancelled) {
          return;
        }

        if (!nextSession.authenticated) {
          router.replace("/login");
          return;
        }

        const nextBoard = await fetchBoard();

        if (cancelled) {
          return;
        }

        setSession(nextSession);
        setBoard(nextBoard);
        setStatus("ready");
      } catch (nextError) {
        if (cancelled) {
          return;
        }

        setStatus("error");
        setError(getErrorMessage(nextError));
      }
    }

    void loadBoard();

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function refreshBoard() {
    const nextBoard = await fetchBoard();
    setBoard(nextBoard);
    return nextBoard;
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  async function handleRenameColumn(columnId: string, name: string) {
    const nextBoard = await renameBoardColumn(columnId, name);
    setBoard(nextBoard);
    return nextBoard;
  }

  async function handleCreateCard(columnId: string, draft: CardDraft) {
    const nextBoard = await createBoardCard(columnId, draft);
    setBoard(nextBoard);
    return nextBoard;
  }

  async function handleEditCard(cardId: string, draft: CardDraft) {
    const nextBoard = await editBoardCard(cardId, draft);
    setBoard(nextBoard);
    return nextBoard;
  }

  async function handleDeleteCard(cardId: string) {
    const nextBoard = await deleteBoardCard(cardId);
    setBoard(nextBoard);
    return nextBoard;
  }

  async function handleMoveCard(input: MoveCardInput) {
    const nextBoard = await moveBoardCard(input);
    setBoard(nextBoard);
    return nextBoard;
  }

  if (status === "loading") {
    return (
      <main className={styles.page}>
        <section className={styles.panel}>
          <span className={styles.eyebrow}>Board Session</span>
          <h1 className={styles.title}>Loading your board</h1>
          <p className={styles.text}>
            Checking the local session and pulling the latest state from FastAPI.
          </p>
        </section>
      </main>
    );
  }

  if (status === "error" || !board || !session) {
    return (
      <main className={styles.page}>
        <section className={styles.panel}>
          <span className={styles.eyebrow}>Board Session</span>
          <h1 className={styles.title}>Board connection failed</h1>
          <p className={styles.error}>
            {error ?? "The frontend could not reach the backend."}
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.button}
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <KanbanBoard
      initialBoard={board}
      username={session.username ?? "user"}
      statusMessage="Connected to the local FastAPI board API."
      onRefreshBoard={refreshBoard}
      onRenameColumn={handleRenameColumn}
      onCreateCard={handleCreateCard}
      onEditCard={handleEditCard}
      onDeleteCard={handleDeleteCard}
      onMoveCard={handleMoveCard}
      onLogout={handleLogout}
    />
  );
}
