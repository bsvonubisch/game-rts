import { AGES } from "../game/ages";
import { GOODS } from "../game/buildings";
import { missingAmount } from "./action-feedback";
import { hudIcon } from "./hud-icons";

// The simulation pays the full price up front. Once an advance starts,
// keep its progress visible without asking for the same resources twice.
export function ageRequirements(
  table: HTMLTableElement,
  format: (n: number) => string,
) {
  const body = table.tBodies[0];
  let shownAge = -1;
  let rows: {
    kind: number;
    price: number;
    balance: HTMLTableCellElement;
    remaining: HTMLTableCellElement;
    value: number;
  }[] = [];
  return (age: number, stock: readonly number[], advancing: boolean) => {
    table.hidden = advancing || age === AGES.length - 1;
    if (table.hidden) return;
    if (shownAge !== age) {
      shownAge = age;
      body.replaceChildren();
      rows = [];
      AGES[age].cost.forEach((price, kind) => {
        if (!price) return;
        const row = body.insertRow();
        const resource = document.createElement("th");
        resource.scope = "row";
        resource.innerHTML = hudIcon(GOODS[kind].toLowerCase()) + GOODS[kind];
        row.append(resource);
        rows.push({
          kind,
          price,
          balance: row.insertCell(),
          remaining: row.insertCell(),
          value: -1,
        });
      });
    }
    for (const row of rows) {
      const amount = stock[row.kind] ?? 0;
      if (row.value === amount) continue;
      row.value = amount;
      const need = missingAmount(row.price, amount);
      row.balance.textContent = format(amount) + " / " + format(row.price);
      row.remaining.classList.toggle("ready", need === 0);
      row.remaining.textContent = need ? format(need) : "✓ Ready";
    }
  };
}
