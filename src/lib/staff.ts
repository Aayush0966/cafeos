// Who is working. Every kitchen, cashier and team function takes a Staff, and
// looks everything up inside that person's café, whatever the browser asked for.
import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { giveBack, isAllowed } from "./limits";
import { hashPassword, isPassword, MAX_PASSWORD, MIN_PASSWORD } from "./password";
import { prisma } from "./prisma";
import { may, type Role, type Task } from "./roles";

const HOUR = 60 * 60 * 1000;
/** A long shift. Whoever opens the café signs in once that day. */
export const SHIFT = 16 * HOUR;

const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const isKey = (value: unknown): value is string =>
  typeof value === "string" && /^[\w-]{43}$/.test(value);

const sessionInclude = {
  membership: {
    include: {
      user: { select: { id: true, name: true, email: true, mustChoose: true } },
      restaurant: { select: { id: true, name: true, slug: true, timezone: true, isDemo: true } },
    },
  },
} satisfies Prisma.StaffSessionInclude;

export type Staff = {
  sessionId: string;
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: Role;
  restaurantId: string;
  cafe: { name: string; slug: string; timezone: string; isDemo: boolean };
  /** Signed in with a password someone else made, and has to choose one first. */
  mustChoose: boolean;
};

export async function findStaff(key: string | undefined): Promise<Staff | null> {
  if (!isKey(key)) return null;
  const session = await prisma.staffSession.findFirst({
    where: { keyHash: hash(key), expiresAt: { gt: new Date() } },
    include: sessionInclude,
  });
  if (!session) return null;
  const { id: membershipId, role, user, restaurant } = session.membership;
  const { id: restaurantId, ...cafe } = restaurant;
  return {
    sessionId: session.id,
    membershipId,
    userId: user.id,
    name: user.name ?? user.email,
    email: user.email,
    role,
    restaurantId,
    cafe,
    mustChoose: user.mustChoose,
  };
}

/** Thrown when someone reaches for something their role doesn't include. */
export class NotAllowed extends Error {}

/** First line of every function a member of staff can set off. */
export function check(staff: Staff, task: Task) {
  if (staff.mustChoose || !may(staff.role, task))
    throw new NotAllowed(`${staff.role} may not ${task}`);
}

export const cleanEmail = (value: unknown) => {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) ? email : null;
};

const newKey = () => randomBytes(32).toString("base64url");

/** Returns the key this device should keep. */
export async function signIn(
  input: { email: unknown; password: unknown },
  address: string,
): Promise<{ key: string } | { problem: "wrong" | "wait" }> {
  const email = cleanEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";
  // Three counts: one address trying many accounts, one address trying one
  // account, and many addresses trying one account. The last is loose, so that
  // nobody can lock a member of staff out by typing their email.
  const within = [
    await isAllowed("signInFrom", address),
    !email || (await isAllowed("signInAs", `${email} ${address}`)),
    !email || (await isAllowed("signInTo", email)),
  ];
  if (within.includes(false)) return { problem: "wait" };
  const user =
    email && password.length <= MAX_PASSWORD
      ? await prisma.user.findUnique({
          where: { email },
          include: { memberships: { orderBy: { restaurant: { name: "asc" } }, take: 1 } },
        })
      : null;
  const right = await isPassword(password.slice(0, MAX_PASSWORD), user?.passwordHash);
  const membership = user?.memberships[0];
  // One answer for every kind of wrong, so it can't be used to find accounts.
  if (!email || !right || !membership) return { problem: "wrong" };
  // Only wrong passwords count. A busy counter signs in and out all day.
  await giveBack("signInFrom", address);
  await giveBack("signInAs", `${email} ${address}`);
  await giveBack("signInTo", email);
  const key = newKey();
  await prisma.staffSession.create({
    data: {
      keyHash: hash(key),
      membershipId: membership.id,
      expiresAt: new Date(Date.now() + SHIFT),
    },
  });
  return { key };
}

export const signOut = ({ sessionId }: Staff) =>
  prisma.staffSession.deleteMany({ where: { id: sessionId } });

/** Opens a staff session without a password. Used only for the public demo café. */
export async function openSession(membershipId: string) {
  const key = newKey();
  await prisma.staffSession.create({
    data: {
      keyHash: hash(key),
      membershipId,
      expiresAt: new Date(Date.now() + SHIFT),
    },
  });
  return key;
}

export type PasswordProblem = "wrong" | "short" | "same" | "wait";
/** Changes someone's own password, and signs them out everywhere else. */
export async function choosePassword(
  staff: Staff,
  input: { current: unknown; next: unknown },
): Promise<PasswordProblem | null> {
  const current = typeof input.current === "string" ? input.current.slice(0, MAX_PASSWORD) : "";
  const next = typeof input.next === "string" ? input.next : "";
  if (next.length < MIN_PASSWORD || next.length > MAX_PASSWORD) return "short";
  if (next === current || next.toLowerCase() === staff.email) return "same";
  if (!(await isAllowed("signInTo", staff.email))) return "wait";
  const user = await prisma.user.findUniqueOrThrow({ where: { id: staff.userId } });
  if (!(await isPassword(current, user.passwordHash))) return "wrong";
  await prisma.$transaction([
    prisma.user.update({
      where: { id: staff.userId },
      data: { passwordHash: await hashPassword(next), recoveryHash:null, mustChoose: false },
    }),
    prisma.staffSession.deleteMany({
      where: { membership: { userId: staff.userId }, id: { not: staff.sessionId } },
    }),
  ]);
  return null;
}

/** The cafés someone works at, for people with more than one. */
export const cafesOf = async ({ userId }: Staff) =>
  (
    await prisma.membership.findMany({
      where: { userId },
      orderBy: { restaurant: { name: "asc" } },
      select: { id: true, restaurant: { select: { name: true } } },
    })
  ).map(({ id, restaurant }) => ({ id, name: restaurant.name }));

export async function switchCafe(staff: Staff, membershipId: unknown) {
  if (typeof membershipId !== "string") return;
  const to = await prisma.membership.findFirst({
    where: { id: membershipId, userId: staff.userId },
    select: { id: true },
  });
  if (to)
    await prisma.staffSession.update({
      where: { id: staff.sessionId },
      data: { membershipId: to.id },
    });
}

/** A staff member can store one offline recovery code. Issue it only after
 * checking the current password. A replacement supersedes the previous one. */
export async function makeRecovery(staff:Staff,password:unknown){
  if(staff.mustChoose||typeof password!=="string"||password.length>MAX_PASSWORD)return null;
  if(!await isAllowed("signInTo",staff.email))return null;
  const user=await prisma.user.findUniqueOrThrow({where:{id:staff.userId}});
  if(!await isPassword(password,user.passwordHash))return null;
  const code=newKey();
  const {count}=await prisma.user.updateMany({
    where:{id:user.id,passwordHash:user.passwordHash,mustChoose:false},
    data:{recoveryHash:hash(code)},
  });
  return count===1?code:null;
}

export async function recoverAccount(address:string,emailInput:unknown,code:unknown,password:unknown){
  if(!await isAllowed("recover",address))return false;
  const email=cleanEmail(emailInput);
  if(!email||typeof code!=="string"||!isKey(code.trim())||typeof password!=="string"||
    password.trim().length<MIN_PASSWORD||password.length>MAX_PASSWORD||password.toLowerCase()===email)return false;
  const recoveryHash=hash(code.trim());
  const user=await prisma.user.findFirst({
    where:{email,recoveryHash,mustChoose:false,memberships:{some:{}}},
    select:{id:true},
  });
  if(!user)return false;
  const passwordHash=await hashPassword(password);
  return prisma.$transaction(async tx=>{
    const {count}=await tx.user.updateMany({
      where:{id:user.id,recoveryHash},data:{passwordHash,recoveryHash:null},
    });
    if(!count)return false;
    await tx.staffSession.deleteMany({where:{membership:{userId:user.id}}});
    return true;
  });
}
