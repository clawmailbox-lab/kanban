import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { KanbanBoard } from "@/components/kanban-board";

describe("KanbanBoard", () => {
  it("renders five columns with starter content", () => {
    render(<KanbanBoard />);

    expect(screen.getAllByRole("textbox", { name: /column name/i })).toHaveLength(5);
    expect(screen.getByText("Stakeholder interviews")).toBeInTheDocument();
  });

  it("supports renaming, creating, and deleting cards", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard />);

    const columnName = screen.getByTestId("column-name-backlog");
    await user.clear(columnName);
    await user.type(columnName, "Research");
    columnName.blur();

    expect(columnName).toHaveValue("Research");

    await user.click(
      within(screen.getByTestId("column-backlog")).getByRole("button", {
        name: "Add task",
      }),
    );

    expect(
      screen.getByRole("dialog", { name: "Add a task to Research" }),
    ).toBeInTheDocument();

    await user.type(screen.getByTestId("modal-card-title"), "Launch checklist");
    await user.type(
      screen.getByTestId("modal-card-details"),
      "Confirm the final board walkthrough.",
    );
    await user.click(screen.getByRole("button", { name: "Create task" }));

    expect(screen.getByText("Launch checklist")).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Add a task to Research" }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Delete Launch checklist" }),
    );

    expect(screen.queryByText("Launch checklist")).not.toBeInTheDocument();
  });
});
