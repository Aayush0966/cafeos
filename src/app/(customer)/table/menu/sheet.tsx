"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  defaultOptions,
  MAX_NOTE,
  MAX_QUANTITY,
  money,
  priceItem,
  type Option,
  type OptionGroup,
} from "@/lib/menu";
import { Face, Icon, Marks, Stepper } from "../parts";
import { useTable, type Dish } from "../provider";

/**
 * One dish, close up. On a phone it comes up from the bottom with its plate; on
 * a wide screen it lies over the list, and the plate is already on the table.
 */
export function Sheet({ dish }: { dish: Dish }) {
  const { addToCart, closeDish, seat } = useTable();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // Closing it, rather than only taking it away, puts the focus back on its dish.
    return () => element.close();
  }, []);
  const [picked, setPicked] = useState(() => defaultOptions(dish));
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  // The menu can change while it is open; forget options it no longer has.
  const offered = dish.groups.flatMap((group) => group.options.map(({ id }) => id));
  const optionIds = picked.filter((id) => offered.includes(id));
  const priced = priceItem(dish, optionIds);
  const canOrder = seat === "new" || seat === "here";

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="dish-name"
      // Escape. Closing goes through the browser's history, like the back button.
      onCancel={(event) => {
        event.preventDefault();
        closeDish();
      }}
      onClick={(event) => event.target === event.currentTarget && closeDish()}
    >
      <form
        className="sheet-in"
        onSubmit={(event) => {
          event.preventDefault();
          if (!priced) return;
          addToCart({
            itemId: dish.id,
            // Menu order, so the same choices always make the same line.
            optionIds: priced.options.map(({ id }) => id),
            note: note.trim(),
            quantity,
          });
          closeDish();
        }}
      >
        <button
          type="button"
          className="sheet-close"
          aria-label="Back to the menu"
          onClick={closeDish}
        >
          <Icon name="close" />
        </button>
        <div className="sheet-photo" data-out={!dish.isAvailable}>
          <div>
            <Face
              name={dish.name}
              image={dish.image}
              sizes="(max-width: 759px) 64vw, 40vw"
              alt={`${dish.name}, from above`}
            />
          </div>
        </div>
        <div className="sheet-words">
          <h2 id="dish-name">{dish.name}</h2>
          <p className="sheet-price">
            {money(dish.price)}
            <Marks {...dish} />
          </p>
          {dish.description && <p className="lead">{dish.description}</p>}
          {!dish.isAvailable ? (
            <p className="out">Sold out for now. Have a look at what else there is.</p>
          ) : (
            <>
              {dish.groups.map((group) => (
                <Group
                  key={group.id}
                  group={group}
                  chosen={optionIds}
                  onToggle={(option) => setPicked(toggle(optionIds, group, option))}
                />
              ))}
              {canOrder && (
                <label className="note">
                  Note for the kitchen
                  <input
                    className="field"
                    placeholder="No sugar, extra hot, allergies"
                    value={note}
                    maxLength={MAX_NOTE}
                    enterKeyHint="done"
                    // "Done" on the keyboard puts it away, and doesn't order.
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      event.currentTarget.blur();
                    }}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </label>
              )}
            </>
          )}
        </div>
        <div className="sheet-foot">
          {!canOrder ? (
            <p>
              {seat === "over"
                ? "Your bill is settled. Scan the code on your table to order again."
                : "Sitting in the café? Scan the code on your table to order."}
            </p>
          ) : dish.isAvailable ? (
            <>
              <Stepper
                value={quantity}
                min={1}
                max={MAX_QUANTITY}
                less="One fewer"
                more="One more"
                onChange={setQuantity}
              />
              <button className="do" disabled={!priced}>
                <span>{priced ? "Add to table" : "Choose your options"}</span>
                {priced && <span>{money(priced.unit * quantity)}</span>}
              </button>
            </>
          ) : (
            <button type="button" className="do do-line" onClick={closeDish}>
              Back to the menu
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

function toggle(chosen: string[], group: OptionGroup, option: Option) {
  const ids = group.options.map(({ id }) => id);
  if (group.max === 1 && group.min === 1)
    return [...chosen.filter((id) => !ids.includes(id)), option.id];
  if (chosen.includes(option.id)) return chosen.filter((id) => id !== option.id);
  const kept = chosen.filter((id) => ids.includes(id));
  // At the limit, the newest choice replaces the oldest.
  const dropped = kept.length >= group.max ? kept[0] : null;
  return [...chosen.filter((id) => id !== dropped), option.id];
}

/** Under "Milk", "Oat milk" is just "Oat". */
const withoutGroup = (option: string, group: string) =>
  option.toLowerCase().endsWith(` ${group.toLowerCase()}`)
    ? option.slice(0, -group.length - 1)
    : option;

function Group({
  group,
  chosen,
  onToggle,
}: {
  group: OptionGroup;
  chosen: string[];
  onToggle: (option: Option) => void;
}) {
  const one = group.min === 1 && group.max === 1;
  const limit = group.max > 1 && group.max < group.options.length && `up to ${group.max}`;
  return (
    <fieldset>
      <legend>
        {group.name}
        {(limit || !group.min) && <small>{limit || "if you like"}</small>}
      </legend>
      <div className="pills">
        {group.options.map((option) => (
          <label key={option.id} className="pill">
            <input
              type={one ? "radio" : "checkbox"}
              name={group.id}
              checked={chosen.includes(option.id)}
              disabled={!option.isAvailable}
              onChange={() => onToggle(option)}
            />
            {withoutGroup(option.name, group.name)}
            {(!option.isAvailable || option.price > 0 || option.hint) && (
              <span>
                {!option.isAvailable
                  ? "Sold out"
                  : option.price
                    ? `+${(option.price / 100).toLocaleString("en-IN")}`
                    : option.hint}
              </span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
