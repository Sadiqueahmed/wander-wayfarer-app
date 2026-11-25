import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AnswerCard } from "../ThreadCards";

const render = (text: string, status: "done" | "stopped" = "done") =>
  renderToStaticMarkup(
    <AnswerCard
      entry={{ id: "a1", kind: "answer", text, suggestions: [], status }}
      onAddStop={async () => undefined}
      onSplitDay={() => undefined}
    />,
  );

describe("AnswerCard", () => {
  it("renders the co-pilot's markdown instead of showing asterisks", () => {
    const html = render("Go for the **Hornbill Festival**.\n\n* **Arrive:** by *30 Nov*\n* Leave by 6 AM");
    expect(html).toContain("<strong>Hornbill Festival</strong>");
    expect(html).toContain("<li><strong>Arrive:</strong> by <em>30 Nov</em></li>");
    expect(html).not.toContain("**");
  });

  it("never injects raw HTML from the answer", () => {
    const html = render('Hi <img src=x onerror="alert(1)">');
    expect(html).not.toContain("<img");
  });

  it("still marks a stopped answer", () => {
    expect(render("Partial answer", "stopped")).toContain("(stopped)");
  });
});
