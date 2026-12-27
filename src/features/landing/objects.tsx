import { SmallCrow } from "@/features/sample/pictures";

export type ObjectName = "headphones" | "cards" | "phone" | "pencil" | "book" | "microphone" | "food";

/** The four objects of public/nearhome/icons.webp, and the dish, cut from faces.webp. */
const cut: Partial<Record<ObjectName, string>> = {
  microphone: "obj-microphone",
  headphones: "obj-headphones",
  phone: "obj-phone",
  pencil: "obj-pencil",
  food: "obj-food",
};

/** A small round picture beside a step or a tile. Decoration only: the words beside it say the same. */
export function RoundObject({ name, className = "" }: { name: ObjectName; className?: string }) {
  if (name === "cards") {
    return (
      <span aria-hidden="true" className={`obj ${className}`}>
        <span className="obj-card obj-card-back" />
        <span className="obj-card">
          <SmallCrow card={1} className="size-full rounded-[inherit]" />
        </span>
      </span>
    );
  }
  if (name === "book") {
    return (
      <span aria-hidden="true" className={`obj ${className}`}>
        <span className="obj-book" />
      </span>
    );
  }
  return <span aria-hidden="true" className={`obj ${cut[name]} ${className}`} />;
}
