// What each member of staff may do. The browser uses it to decide what to show,
// and the server checks it again before doing anything. Keep it free of imports.

export type Role = "OWNER" | "MANAGER" | "KITCHEN" | "CASHIER";
export const ROLES: Role[] = ["OWNER", "MANAGER", "KITCHEN", "CASHIER"];
export const ROLE_NAMES: Record<Role, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  KITCHEN: "Kitchen",
  CASHIER: "Cashier",
};

const MAY = {
  /** Work the kitchen board, and say what is sold out. */
  cook: ["OWNER", "MANAGER", "KITCHEN"],
  /** Carry an order out, or cancel one. */
  serve: ["OWNER", "MANAGER", "KITCHEN", "CASHIER"],
  /** See tables' bills, take payments and read the ledger. */
  settle: ["OWNER", "MANAGER", "CASHIER"],
  /** Undo a payment, or close a table that hasn't paid. */
  correct: ["OWNER", "MANAGER"],
  /** Add people, change what they do and take them off. */
  team: ["OWNER", "MANAGER"],
} satisfies Record<string, Role[]>;
export type Task = keyof typeof MAY;

export const may = (role: Role, task: Task) => (MAY[task] as Role[]).includes(role);

/** Where someone starts after signing in. */
export const home = (role: Role) => (role === "KITCHEN" ? "/kitchen" : may(role,"team") ? "/manage" : "/cashier");

/** Managers run the team, but only an owner decides who the owners are. */
export const mayGive = (giver: Role, role: Role) =>
  may(giver, "team") && (role !== "OWNER" || giver === "OWNER");
