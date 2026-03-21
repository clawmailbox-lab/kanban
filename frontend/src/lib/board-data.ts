import type { Board } from "@/lib/board";

const initialBoard: Board = {
  columns: [
    {
      id: "backlog",
      name: "Backlog",
      cards: [
        {
          id: "stakeholder-interviews",
          title: "Stakeholder interviews",
          details:
            "Collect product goals, constraints, and launch expectations from the core team.",
        },
        {
          id: "experience-audit",
          title: "Experience audit",
          details:
            "Review the current workflow and capture the friction points we want this board to calm down.",
        },
      ],
    },
    {
      id: "planning",
      name: "Planning",
      cards: [
        {
          id: "mvp-scope",
          title: "MVP scope pass",
          details:
            "Lock the five-column structure and strip away every non-essential workflow.",
        },
      ],
    },
    {
      id: "design",
      name: "Design",
      cards: [
        {
          id: "surface-system",
          title: "Surface system",
          details:
            "Shape the premium board look with layered panels, warm highlights, and sharp typography.",
        },
      ],
    },
    {
      id: "build",
      name: "Build",
      cards: [
        {
          id: "drag-flow",
          title: "Drag flow",
          details:
            "Wire card movement between columns and keep the interactions smooth on desktop and mobile.",
        },
      ],
    },
    {
      id: "launch",
      name: "Launch",
      cards: [
        {
          id: "qa-signoff",
          title: "QA signoff",
          details:
            "Run the smoke pass and make sure the handoff feels ready for a live demo.",
        },
      ],
    },
  ],
};

export function createInitialBoard(): Board {
  return {
    columns: initialBoard.columns.map((column) => ({
      ...column,
      cards: column.cards.map((card) => ({ ...card })),
    })),
  };
}
