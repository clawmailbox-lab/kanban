import type { Board, CardDraft, MoveCardInput } from "@/lib/board";

type SessionResponse = {
  authenticated: boolean;
  username: string | null;
};

type ApiCard = {
  id: string;
  title: string;
  details: string;
  position: number;
};

type ApiColumn = {
  id: string;
  name: string;
  position: number;
  cards: ApiCard[];
};

type ApiBoard = {
  id: string;
  columns: ApiColumn[];
};

type ApiErrorPayload = {
  detail?: string;
  message?: string;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function getDefaultApiBaseUrl() {
  if (typeof window === "undefined") {
    return "";
  }

  if (window.location.port === "3000") {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }

  return "";
}

function getApiBaseUrl() {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? getDefaultApiBaseUrl();
}

async function parseErrorMessage(response: Response) {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    return payload.detail ?? payload.message ?? `Request failed with ${response.status}`;
  } catch {
    return `Request failed with ${response.status}`;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);

  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }

  return (await response.json()) as T;
}

function toBoard(payload: ApiBoard): Board {
  return {
    columns: payload.columns
      .slice()
      .sort((left, right) => left.position - right.position)
      .map((column) => ({
        id: column.id,
        name: column.name,
        cards: column.cards
          .slice()
          .sort((left, right) => left.position - right.position)
          .map((card) => ({
            id: card.id,
            title: card.title,
            details: card.details,
          })),
      })),
  };
}

export function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong.";
}

export async function readSession() {
  return apiFetch<SessionResponse>("/api/auth/session");
}

export async function login(username: string, password: string) {
  return apiFetch<SessionResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function logout() {
  return apiFetch<{ message: string }>("/api/auth/logout", {
    method: "POST",
  });
}

export async function fetchBoard() {
  return toBoard(await apiFetch<ApiBoard>("/api/board"));
}

export async function renameBoardColumn(columnId: string, name: string) {
  return toBoard(
    await apiFetch<ApiBoard>(`/api/columns/${columnId}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  );
}

export async function createBoardCard(columnId: string, draft: CardDraft) {
  return toBoard(
    await apiFetch<ApiBoard>("/api/cards", {
      method: "POST",
      body: JSON.stringify({
        column_id: columnId,
        title: draft.title,
        details: draft.details,
      }),
    }),
  );
}

export async function editBoardCard(cardId: string, draft: CardDraft) {
  return toBoard(
    await apiFetch<ApiBoard>(`/api/cards/${cardId}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: draft.title,
        details: draft.details,
      }),
    }),
  );
}

export async function deleteBoardCard(cardId: string) {
  return toBoard(
    await apiFetch<ApiBoard>(`/api/cards/${cardId}`, {
      method: "DELETE",
    }),
  );
}

export async function moveBoardCard(input: MoveCardInput) {
  return toBoard(
    await apiFetch<ApiBoard>(`/api/cards/${input.cardId}/move`, {
      method: "POST",
      body: JSON.stringify({
        to_column_id: input.toColumnId,
        position: input.toIndex,
      }),
    }),
  );
}
