"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, ViewTransition } from "react";
import {
  defaultOptions,
  MAX_NOTE,
  MAX_QUANTITY,
  money,
  priceItem,
  type Item,
  type Option,
  type OptionGroup,
} from "@/lib/menu";
import { Icon, Photo, Stepper } from "../../parts";
import { useTable } from "../../provider";

export function ItemScreen() {
  const { itemId } = useParams<{ itemId: string }>();
  const { cafe, base } = useTable();
  const item = cafe.categories
    .flatMap((category) => category.items)
    .find(({ id }) => id === itemId);
  if (!item)
    return (
      <main className="notice">
        <h1>That’s not on the menu any more</h1>
        <Link className="action" href={`${base}/menu`}>
          Back to the menu
        </Link>
      </main>
    );
  return <Choose key={item.id} item={item} />;
}

function Choose({ item }: { item: Item }) {
  const router = useRouter();
  const { base, addToCart } = useTable();
  const [chosen, setChosen] = useState(() => defaultOptions(item));
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);
  const priced = priceItem(item, chosen);

  function toggle(group: OptionGroup, option: Option) {
    const ids = group.options.map(({ id }) => id);
    setChosen((now) => {
      if (group.max === 1 && group.min === 1)
        return [...now.filter((id) => !ids.includes(id)), option.id];
      if (now.includes(option.id)) return now.filter((id) => id !== option.id);
      const kept = now.filter((id) => ids.includes(id));
      // At the limit, the newest choice replaces the oldest.
      const dropped = kept.length >= group.max ? kept[0] : null;
      return [...now.filter((id) => id !== dropped), option.id];
    });
  }

  return (
    <main className="item" data-photo={!!item.image}>
      <Link className="round item-back" href={`${base}/menu`} scroll={false} aria-label="Back to the menu">
        <Icon name="back" />
      </Link>
      {item.image && (
        <ViewTransition name={`dish-${item.id}`} share="dish" default="none">
          <div className="item-photo">
            <Photo src={item.image} alt="" sizes="(min-width: 1000px) 600px, 100vw" eager />
          </div>
        </ViewTransition>
      )}
      <form
        className="item-text"
        onSubmit={(event) => {
          event.preventDefault();
          if (!priced) return;
          addToCart({
            itemId: item.id,
            // Menu order, so the same choices always make the same line.
            optionIds: priced.options.map(({ id }) => id),
            note: note.trim(),
            quantity,
          });
          router.push(`${base}/menu`, { scroll: false });
        }}
      >
        <h1>{item.name}</h1>
        {item.description && <p className="desc">{item.description}</p>}
        {item.groups.map((group) => (
          <Group key={group.id} group={group} chosen={chosen} onToggle={toggle} />
        ))}
        <label className="note">
          Anything we should know?
          <input
            className="field"
            value={note}
            maxLength={MAX_NOTE}
            placeholder="No sugar, extra hot, allergies"
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <div className="dock item-dock">
          <Stepper value={quantity} max={MAX_QUANTITY} what={item.name} onChange={setQuantity} />
          <button className="action" disabled={!priced}>
            {!item.isAvailable
              ? "Sold out"
              : priced
                ? `Add for ${money(priced.unit * quantity)}`
                : "Choose your options"}
          </button>
        </div>
      </form>
    </main>
  );
}

function Group({
  group,
  chosen,
  onToggle,
}: {
  group: OptionGroup;
  chosen: string[];
  onToggle: (group: OptionGroup, option: Option) => void;
}) {
  const one = group.min === 1 && group.max === 1;
  const look = one ? (group.options.length === 2 ? "pair" : "list") : "extras";
  return (
    <fieldset className={look}>
      <legend>
        {group.name}
        {!one && group.max > 1 && <span>, up to {group.max}</span>}
      </legend>
      {group.options.map((option) => (
        <label key={option.id}>
          <input
            type={one ? "radio" : "checkbox"}
            name={group.id}
            checked={chosen.includes(option.id)}
            disabled={!option.isAvailable}
            onChange={() => onToggle(group, option)}
          />
          <span className="mark" aria-hidden="true" />
          <span className="option-name">{option.name}</span>
          <span className="option-extra">
            {!option.isAvailable
              ? "Sold out"
              : option.price
                ? `+ ${money(option.price)}`
                : option.hint}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
