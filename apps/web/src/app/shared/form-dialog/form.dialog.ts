/**
 * The one form dialog for admin screens (Plan, Users and later tabs): a list of fields, checked
 * here for shape (whole numbers, amounts, required) and again by the database on save.
 * Amounts accept Indian formats: 25,000 · 25k · 1L · 1.2Cr (NFR-06, PLT-018).
 */
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { parseRupees } from '@keystone/rules';
import { firstValueFrom } from 'rxjs';

export type FieldKind =
  'text' | 'money' | 'count' | 'decimal' | 'date' | 'datetime' | 'choice' | 'choices' | 'toggle';
export type FieldValue = string | number | boolean | string[] | null;

export interface FormField {
  key: string;
  label: string;
  kind: FieldKind;
  value: FieldValue;
  /** Must not be left blank. */
  required?: boolean;
  /** The choices of a 'choice' or 'choices' (several may be picked) field. */
  choices?: { value: string; label: string }[];
  /** A short line under the field. */
  hint?: string;
  /** Shown but not editable. */
  readOnly?: boolean;
  /** A heading shown before this field, to group the fields after it. */
  group?: string;
}

export interface FormDialogData {
  title: string;
  note?: string;
  fields: FormField[];
  saveLabel?: string;
  /** Saves the checked values; returns an error to show, or null. */
  save: (values: Record<string, FieldValue>) => Promise<string | null>;
}

/** What a field holds while the form is open. */
type Typed = string | boolean | string[];

function startValue(field: FormField): Typed {
  if (field.kind === 'toggle') return !!field.value;
  if (field.kind === 'choices') return Array.isArray(field.value) ? field.value : [];
  return field.value === null ? '' : String(field.value);
}

@Component({
  imports: [
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
  ],
  selector: 'ks-form-dialog',
  templateUrl: './form.dialog.html',
  styleUrl: './form.dialog.css',
})
export class FormDialog {
  protected readonly data = inject<FormDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<FormDialog>);

  /** What is typed or picked, by field key. Toggles hold booleans, everything else text. */
  protected readonly typed = signal<Record<string, Typed>>(
    Object.fromEntries(this.data.fields.map((f) => [f.key, startValue(f)])),
  );
  protected readonly error = signal<string | null>(null);
  protected readonly isSaving = signal(false);

  protected set(key: string, value: Typed): void {
    this.typed.update((all) => ({ ...all, [key]: value }));
  }

  protected text(key: string): string {
    return String(this.typed()[key] ?? '');
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const values: Record<string, FieldValue> = {};
    for (const field of this.data.fields) {
      const checked = checkField(field, this.typed()[field.key]);
      if (typeof checked === 'object' && checked && 'problem' in checked) {
        this.error.set(checked.problem);
        return;
      }
      values[field.key] = checked as FieldValue;
    }
    this.isSaving.set(true);
    const problem = await this.data.save(values);
    this.isSaving.set(false);
    if (problem) this.error.set(problem);
    else this.ref.close(true);
  }
}

/** The value of one field, or what is wrong with it. */
function checkField(field: FormField, raw: Typed | undefined): FieldValue | { problem: string } {
  if (field.kind === 'toggle') return !!raw;
  if (field.kind === 'choices') {
    const picked = Array.isArray(raw) ? raw : [];
    return field.required && !picked.length
      ? { problem: `${field.label}: pick at least one.` }
      : picked;
  }
  const text = String(raw ?? '').trim();
  if (!text) return field.required ? { problem: `${field.label}: fill this in.` } : null;
  switch (field.kind) {
    case 'money': {
      const amount = parseRupees(text);
      return amount === null
        ? { problem: `${field.label}: an amount, like 25,000 or 25k or 1L.` }
        : amount;
    }
    case 'count':
      return /^\d+$/.test(text)
        ? Number(text)
        : { problem: `${field.label}: whole numbers only (0, 1, 2 …).` };
    case 'decimal':
      return /^\d+(\.\d+)?$/.test(text)
        ? Number(text)
        : { problem: `${field.label}: a number, like 7 or 0.5.` };
    default:
      return text;
  }
}

/** Opens the form; true when saved. */
export function openForm(dialog: MatDialog, data: FormDialogData): Promise<boolean> {
  return firstValueFrom(
    dialog.open(FormDialog, { data, width: '600px', autoFocus: 'first-tabbable' }).afterClosed(),
  ).then((result) => result === true);
}
