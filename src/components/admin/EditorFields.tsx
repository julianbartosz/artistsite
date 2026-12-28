'use client';

import React from 'react';
import RichTextEditor, { type RichTextMergeField } from '@/components/RichTextEditor';
import {
  normalizeHexColor,
  PHOTO_FRAME_OVERRIDE_OPTIONS,
  PHOTO_SHAPE_OVERRIDE_OPTIONS,
  type PhotoFrameOverride,
  type PhotoShapeOverride,
} from '@/lib/site-content-shared';

const FIELD_BASE_CLASS = 'mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-normal text-gray-900 disabled:bg-gray-50 disabled:text-gray-500';
const INPUT_CLASS = `${FIELD_BASE_CLASS} h-10`;
const TEXTAREA_CLASS = FIELD_BASE_CLASS;

type TextInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
};

export function reorder<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = items.slice();
  const current = next[index];
  next[index] = next[target];
  next[target] = current;
  return next;
}

/** Up/Down pair for reordering one row of a list; `name` describes the row for screen readers. */
export function ReorderButtons({ name, index, count, onMove }: {
  name: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
}) {
  const buttonClass = 'inline-flex min-h-9 items-center rounded border border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent';
  return (
    <>
      <button type="button" className={buttonClass} disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>
        Up
      </button>
      <button type="button" className={buttonClass} disabled={index >= count - 1} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>
        Down
      </button>
    </>
  );
}

export function TextField({
  label, value, onChange, help, placeholder, disabled, type = 'text', maxLength,
}: TextInputProps & { type?: 'text' | 'email' | 'url'; maxLength?: number }) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} disabled={disabled} maxLength={maxLength} className={INPUT_CLASS} />
      {help && <p className="mt-1 text-xs text-gray-500">{help}</p>}
    </label>
  );
}

export function TextAreaField({ label, value, onChange, rows = 4, help, placeholder, disabled }: TextInputProps & { rows?: number }) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={rows} placeholder={placeholder} disabled={disabled} className={TEXTAREA_CLASS} />
      {help && <p className="mt-1 text-xs text-gray-500">{help}</p>}
    </label>
  );
}

export function SelectField({ label, value, onChange, options, help, disabled }: Omit<TextInputProps, 'placeholder'> & { options: Array<{ value: string; label: string }> }) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} className={INPUT_CLASS}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      {help && <p className="mt-1 text-xs text-gray-500">{help}</p>}
    </label>
  );
}

export function CheckboxField({ label, checked, onChange, help }: { label: string; checked: boolean; onChange: (value: boolean) => void; help?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm font-medium text-gray-700">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1 h-4 w-4 rounded border-gray-300" />
      <span>
        {label}
        {help && <span className="block text-xs font-normal text-gray-500">{help}</span>}
      </span>
    </label>
  );
}

export function HtmlField({
  label, value, onChange, help, mergeFields,
}: { label: string; value: string; onChange: (value: string) => void; help?: string; mergeFields?: RichTextMergeField[] }) {
  return (
    <div>
      <span className="block text-sm font-medium text-gray-700">{label}</span>
      {help && <p className="mt-1 mb-2 text-xs text-gray-500">{help}</p>}
      <div className="mt-1">
        <RichTextEditor value={value} onChange={onChange} mergeFields={mergeFields} />
      </div>
    </div>
  );
}

export function EditorSection({
  title,
  description,
  children,
  defaultOpen = false,
  id,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  id?: string;
}) {
  const [isOpen, setIsOpen] = React.useState(defaultOpen);

  return (
    <details
      id={id}
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className="scroll-mt-28 rounded-md border border-gray-200 p-4"
    >
      <summary className="cursor-pointer font-semibold text-gray-900">{title}</summary>
      {description && <p className="mt-1 text-xs text-gray-600">{description}</p>}
      {isOpen && <div className="mt-4 space-y-4">{children}</div>}
    </details>
  );
}

/**
 * Shared optional hex color override field used across built-in pages, custom pages, and blocks.
 * Empty string means "inherit from site theme / automatic contrast".
 */
export function OptionalColorField({
  label,
  value,
  onChange,
  placeholder = 'Inherit site color',
  fallback = '#f5f0e8',
  help,
  size = 'md',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  fallback?: string;
  help?: string;
  size?: 'sm' | 'md';
}) {
  const normalized = normalizeHexColor(value, '');
  const isCustom = Boolean(normalized);
  const pickerHex = normalized || normalizeHexColor(fallback, '#f5f0e8');
  const controlHeight = size === 'sm' ? 'h-9' : 'h-10';
  const swatchSize = size === 'sm' ? 'h-9 w-9' : 'h-10 w-10';
  const labelClass = size === 'sm' ? 'text-xs font-medium text-gray-700' : 'text-sm font-medium text-gray-700';

  return (
    <div>
      <span className={`block ${labelClass}`}>{label}</span>
      <div className="mt-1 flex items-center gap-1.5">
        <div className={`relative ${swatchSize} shrink-0 overflow-hidden rounded-md border border-gray-300 bg-white`}>
          <input
            type="color"
            value={pickerHex}
            onChange={(event) => onChange(event.target.value)}
            aria-label={`${label} picker`}
            className={`absolute inset-0 h-full w-full cursor-pointer border-0 bg-transparent p-0.5 ${isCustom ? 'opacity-100' : 'opacity-0'}`}
          />
          {!isCustom && (
            <span
              aria-hidden="true"
              className="pointer-events-none flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#f3f4f6_45%,#d1d5db_45%,#d1d5db_55%,#f3f4f6_55%)] text-[9px] font-semibold uppercase text-gray-600"
            >
              Auto
            </span>
          )}
        </div>
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => {
            const trimmed = value.trim();
            if (!trimmed) {
              if (value !== '') onChange('');
              return;
            }
            const cleaned = normalizeHexColor(trimmed, '');
            if (cleaned) onChange(cleaned);
          }}
          placeholder={placeholder}
          spellCheck={false}
          aria-label={label}
          className={`${controlHeight} min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-2.5 font-mono text-xs text-gray-900 placeholder:font-sans placeholder:text-gray-400`}
        />
        {value.trim() && (
          <button
            type="button"
            onClick={() => onChange('')}
            className={`${controlHeight} shrink-0 rounded-md border border-gray-300 bg-white px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50`}
          >
            Reset
          </button>
        )}
      </div>
      {help && <p className="mt-1 text-xs text-gray-500">{help}</p>}
    </div>
  );
}

/** Shared section/page photo corner-shape & border/frame override pair. */
export function PhotoStyleFields({
  imageShape,
  photoFrame,
  onShapeChange,
  onFrameChange,
  inheritLabel = 'Match site',
  help,
}: {
  imageShape: PhotoShapeOverride;
  photoFrame: PhotoFrameOverride;
  onShapeChange: (value: PhotoShapeOverride) => void;
  onFrameChange: (value: PhotoFrameOverride) => void;
  inheritLabel?: string;
  help?: string;
}) {
  const shapeOptions = PHOTO_SHAPE_OVERRIDE_OPTIONS.map((opt) => (
    opt.value === 'inherit' ? { ...opt, label: inheritLabel } : opt
  ));
  const frameOptions = PHOTO_FRAME_OVERRIDE_OPTIONS.map((opt) => (
    opt.value === 'inherit' ? { ...opt, label: inheritLabel } : opt
  ));

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          label="Photo shape"
          value={imageShape}
          onChange={(value) => onShapeChange(value as PhotoShapeOverride)}
          options={shapeOptions}
        />
        <SelectField
          label="Photo border"
          value={photoFrame}
          onChange={(value) => onFrameChange(value as PhotoFrameOverride)}
          options={frameOptions}
        />
      </div>
      {help && <p className="text-xs text-gray-500">{help}</p>}
    </div>
  );
}
