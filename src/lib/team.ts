// The people who work at a café.
import { Prisma } from "@prisma/client";
import { firstPassword, hashPassword } from "./password";
import { prisma } from "./prisma";
import { mayGive, ROLES, type Role } from "./roles";
import { check, cleanEmail, type Staff } from "./staff";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Hasn't signed in and chosen a password yet. */
  waiting: boolean;
  isMe: boolean;
  /** Whether the person looking may change them. */
  editable: boolean;
};
export type TeamProblem = "invalid" | "there" | "refused" | "elsewhere" | "gone";

const isRole = (value: unknown): value is Role => ROLES.includes(value as Role);

export async function listTeam(staff: Staff): Promise<Member[]> {
  check(staff, "team");
  const members = await prisma.membership.findMany({
    where: { restaurantId: staff.restaurantId },
    include: { user: { select: { name: true, email: true, mustChoose: true } } },
  });
  return members
    .map(({ id, role, user }) => ({
      id,
      role,
      name: user.name ?? user.email,
      email: user.email,
      waiting: user.mustChoose,
      isMe: id === staff.membershipId,
      editable: id !== staff.membershipId && mayGive(staff.role, role),
    }))
    .sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.name.localeCompare(b.name));
}

/** Returns the password to pass on, or null for someone who already has one. */
export async function addMember(
  staff: Staff,
  input: { name: unknown; email: unknown; role: unknown },
): Promise<{ password: string | null } | { problem: TeamProblem }> {
  check(staff, "team");
  const email = cleanEmail(input.email);
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 60) : "";
  if (!email || !name || !isRole(input.role)) return { problem: "invalid" };
  if (!mayGive(staff.role, input.role)) return { problem: "refused" };
  const { role } = input;
  const { restaurantId } = staff;
  const password = firstPassword();
  const passwordHash = await hashPassword(password);
  try {
    return await prisma.$transaction(async (tx) => {
      const known = await tx.user.findUnique({
        where: { email },
        include: { memberships: { select: { restaurantId: true } } },
      });
      if (known?.memberships.some((other) => other.restaurantId === restaurantId))
        return { problem: "there" as const };
      // Someone who works at another café keeps the password they have. One who
      // was taken off every team starts again with a new one.
      const keeps = !!known?.memberships.length;
      const user = !known
        ? await tx.user.create({ data: { email, name, passwordHash, mustChoose: true } })
        : keeps
          ? known
          : await tx.user.update({
              where: { id: known.id },
              data: { name, passwordHash, recoveryHash:null, mustChoose: true },
            });
      await tx.membership.create({ data: { userId: user.id, restaurantId, role } });
      await tx.cafeEvent.create({data:{actorId:staff.userId,restaurantId,action:"Joined team",detail:name+" · "+role}});
      return { password: keeps ? null : password };
    });
  } catch (error) {
    // Added twice at the same moment.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return { problem: "there" };
    throw error;
  }
}

/** Someone on this café's team whom this person may change, never themselves. */
async function findMember(staff: Staff, id: unknown) {
  check(staff, "team");
  if (typeof id !== "string" || id === staff.membershipId) return null;
  const member = await prisma.membership.findFirst({
    where: { id, restaurantId: staff.restaurantId },
    include: { user: { select: { memberships: { select: { id: true } } } } },
  });
  return member && mayGive(staff.role, member.role) ? member : null;
}

export async function setRole(
  staff: Staff,
  id: unknown,
  role: unknown,
): Promise<TeamProblem | null> {
  const member = await findMember(staff, id);
  if (!member) return "gone";
  if (!isRole(role) || !mayGive(staff.role, role)) return "refused";
  await prisma.$transaction([
    prisma.membership.update({where:{id:member.id,role:member.role,restaurantId:staff.restaurantId},data:{role}}),
    prisma.cafeEvent.create({data:{actorId:staff.userId,restaurantId:staff.restaurantId,action:"Role changed",detail:member.userId+" · "+member.role+" → "+role}}),
  ]);
  return null;
}

/** Taking someone off the team signs them out at once. What they did stays on record. */
export async function removeMember(staff: Staff, id: unknown): Promise<TeamProblem | null> {
  const member = await findMember(staff, id);
  if (!member) return "gone";
  await prisma.$transaction([
    prisma.membership.delete({where:{id:member.id,role:member.role,restaurantId:staff.restaurantId}}),
    prisma.cafeEvent.create({data:{actorId:staff.userId,restaurantId:staff.restaurantId,action:"Left team",detail:member.userId}}),
  ]);
  return null;
}

export async function resetPassword(
  staff: Staff,
  id: unknown,
): Promise<{ password: string } | { problem: TeamProblem }> {
  const member = await findMember(staff, id);
  if (!member) return { problem: "gone" };
  // It would open the other café too, which isn't this manager's to give away.
  if (member.user.memberships.length > 1) return { problem: "elsewhere" };
  const password = firstPassword();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: member.userId },
      data: { passwordHash: await hashPassword(password), recoveryHash:null, mustChoose: true },
    }),
    prisma.staffSession.deleteMany({ where: { membershipId: member.id } }),
  ]);
  return { password };
}
