import { createElement as h, useEffect, useId, useRef, useState } from "react";

export function CustomSelect({
  id,
  name,
  options = [],
  defaultValue,
  value,
  onChange,
  placeholder = "Select an option",
  className = "",
}) {
  const normalized = options.map((opt) =>
    typeof opt === "string"
      ? { value: opt, label: opt }
      : { value: String(opt.value), label: String(opt.label) }
  );

  const isControlled = value !== undefined;
  const initialValue = isControlled
    ? String(value)
    : defaultValue !== undefined
      ? String(defaultValue)
      : normalized[0]?.value ?? "";

  const [internalValue, setInternalValue] = useState(initialValue);
  const currentValue = isControlled ? String(value) : internalValue;
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!isControlled && defaultValue !== undefined) {
      setInternalValue(String(defaultValue));
    }
  }, [defaultValue, isControlled]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const selected = normalized.find((item) => item.value === currentValue);

  const selectOption = (nextValue) => {
    if (!isControlled) setInternalValue(nextValue);
    setOpen(false);
    if (onChange) onChange(nextValue);
  };

  return h(
    "div",
    { ref: rootRef, className: `wg-select${open ? " is-open" : ""}${className ? ` ${className}` : ""}` },
    name ? h("input", { type: "hidden", name, value: currentValue }) : null,
    h(
      "button",
      {
        type: "button",
        id,
        className: "wg-select__trigger",
        "aria-haspopup": "listbox",
        "aria-expanded": open,
        "aria-controls": listId,
        onClick: () => setOpen((prev) => !prev),
      },
      h("span", { className: "wg-select__value" }, selected ? selected.label : placeholder),
      h(
        "svg",
        {
          className: "wg-select__chevron",
          width: 14,
          height: 14,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 2.2,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true",
        },
        h("polyline", { points: "6 9 12 15 18 9" })
      )
    ),
    open
      ? h(
          "div",
          { id: listId, className: "wg-select__menu", role: "listbox" },
          normalized.map((opt) => {
            const isSelected = opt.value === currentValue;
            return h(
              "button",
              {
                key: opt.value,
                type: "button",
                role: "option",
                "aria-selected": isSelected,
                className: `wg-select__option${isSelected ? " is-selected" : ""}`,
                onClick: () => selectOption(opt.value),
              },
              h("span", null, opt.label),
              isSelected
                ? h(
                    "svg",
                    {
                      width: 14,
                      height: 14,
                      viewBox: "0 0 24 24",
                      fill: "none",
                      stroke: "currentColor",
                      strokeWidth: 2.5,
                      strokeLinecap: "round",
                      strokeLinejoin: "round",
                      "aria-hidden": "true",
                    },
                    h("polyline", { points: "20 6 9 17 4 12" })
                  )
                : null
            );
          })
        )
      : null
  );
}
