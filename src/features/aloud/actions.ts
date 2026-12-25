"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverClient } from "@/lib/supabase/server";

/** A parent's yes to having a child's drawings described, or taking it back. The database lets only a parent do it. */
export async function setDrawingConsent(childId: string, agreed: boolean): Promise<boolean> {
  if (!z.uuid().safeParse(childId).success || typeof agreed !== "boolean") return false;
  const db = await serverClient();
  const { error } = await db.rpc("set_drawing_consent", { kid: childId, agreed });
  if (error) return false;
  revalidatePath("/", "layout");
  return true;
}
