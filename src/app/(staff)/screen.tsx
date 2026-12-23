import { Suspense } from "react";
import type { Task } from "@/lib/roles";
import { cafesOf, type Staff } from "@/lib/staff";
import { Bar } from "./bar";
import { Waiting } from "./parts";
import { enter } from "./session";

/** A staff screen: who may open it, the bar across the top, and what it shows. */
export const Screen = (props: Parameters<typeof Inside>[0]) => (
  <Suspense fallback={<Waiting />}>
    <Inside {...props} />
  </Suspense>
);

async function Inside({
  task,
  children,
}: {
  task: Task;
  children: (staff: Staff) => Promise<React.ReactNode>;
}) {
  const staff = await enter(task);
  return (
    <>
      <Bar
        name={staff.name}
        role={staff.role}
        cafe={staff.cafe.name}
        membershipId={staff.membershipId}
        cafes={await cafesOf(staff)}
      />
      {await children(staff)}
    </>
  );
}
