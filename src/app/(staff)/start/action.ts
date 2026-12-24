"use server";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { inviteMatches } from "@/lib/invite";
import { isAllowed } from "@/lib/limits";
import { required, numberField, explain, Invalid } from "@/lib/operations";
import { hashPassword, MIN_PASSWORD, MAX_PASSWORD } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { cleanEmail } from "@/lib/staff";
import { myAddress } from "../session";
import { enterCafe } from "../actions";

export async function register(_: unknown, form: FormData) {
  if (!inviteMatches(form.get("invite")))
    return "That invite code is missing or wrong. Book a setup if you need CafeOS at your café.";
  if (!(await isAllowed("register", await myAddress()))) return "Too many attempts. Try again in an hour.";
  try {
    const name = required(form, "name"),
      owner = required(form, "owner"),
      slug = required(form, "slug", 60).toLowerCase();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug === "kiln-coffee-house")
      throw new Invalid("Choose a different menu address with letters, numbers and single hyphens.");
    const email = cleanEmail(form.get("email")),
      password = form.get("password");
    if (
      !email ||
      typeof password !== "string" ||
      password.trim().length < MIN_PASSWORD ||
      password.length > MAX_PASSWORD ||
      password.toLowerCase() === email
    )
      throw new Invalid("Use a valid email and a password of 10 to 200 characters.");
    const count = numberField(form, "tables", 1, 80);
    const passwordHash = await hashPassword(password);
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { name: owner, email, passwordHash } });
      await tx.restaurant.create({
        data: {
          name,
          slug,
          memberships: { create: { role: "OWNER", userId: user.id } },
          tables: { create: Array.from({ length: count }, (_, i) => ({ number: i + 1 })) },
          categories: { create: { name: "Menu" } },
          activity: { create: { actorId: user.id, action: "Café created", detail: name } },
        },
      });
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return "That menu address or email is in use. Sign in if you already have an account.";
    return explain(e);
  }
  await enterCafe(null, form);
  redirect("/sign-in");
}
