import { describe, expect, it } from "vitest";
import { createInitialBoard } from "@/lib/board-data";
import { addCard, deleteCard, editCard, moveCard, renameColumn } from "@/lib/board";

describe("board helpers", () => {
  it("renames a column", () => {
    const board = renameColumn(createInitialBoard(), "backlog", "Research");

    expect(board.columns[0]?.name).toBe("Research");
  });

  it("adds a card to the target column", () => {
    const board = addCard(
      createInitialBoard(),
      "planning",
      {
        title: "Launch checklist",
        details: "Keep the final verification short and sharp.",
      },
      "launch-checklist",
    );

    expect(board.columns[1]?.cards.at(-1)).toEqual({
      id: "launch-checklist",
      title: "Launch checklist",
      details: "Keep the final verification short and sharp.",
    });
  });

  it("deletes a card from the target column", () => {
    const board = deleteCard(createInitialBoard(), "stakeholder-interviews");

    expect(
      board.columns[0]?.cards.find((card) => card.id === "stakeholder-interviews"),
    ).toBeUndefined();
  });

  it("edits a card in place", () => {
    const board = editCard(createInitialBoard(), "stakeholder-interviews", {
      title: "Stakeholder sync",
      details: "Confirm scope and delivery expectations.",
    });

    expect(board.columns[0]?.cards[0]).toEqual({
      id: "stakeholder-interviews",
      title: "Stakeholder sync",
      details: "Confirm scope and delivery expectations.",
    });
  });

  it("moves a card between columns", () => {
    const board = moveCard(createInitialBoard(), {
      cardId: "stakeholder-interviews",
      toColumnId: "design",
      toIndex: 1,
    });

    expect(
      board.columns[0]?.cards.find((card) => card.id === "stakeholder-interviews"),
    ).toBeUndefined();
    expect(board.columns[2]?.cards[1]?.id).toBe("stakeholder-interviews");
  });

  it("reorders a card within the same column", () => {
    const board = moveCard(createInitialBoard(), {
      cardId: "stakeholder-interviews",
      toColumnId: "backlog",
      toIndex: 2,
    });

    expect(board.columns[0]?.cards.map((card) => card.id)).toEqual([
      "experience-audit",
      "stakeholder-interviews",
    ]);
  });
});
