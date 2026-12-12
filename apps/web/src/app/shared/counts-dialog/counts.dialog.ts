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
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { firstValueFrom } from 'rxjs';

export interface CountField {
  key: string;
  label: string;
  value: number | null;
  /** Starts a new group with this heading, e.g. "Agent clients". */
  group?: string;
}

export interface CountsDialogData {
  title: string;
  note?: string;
  fields: CountField[];
  /** Shown only to those who may verify (RNT-FUN-001). */
  verified?: boolean | null;
  /** Saves; returns an error to show, or null. */
  save: (values: Record<string, number | null>, verified: boolean | null) => Promise<string | null>;
}

/** The one form for typing a month's counts: whole numbers, 0 or more, blank = not entered.
 *  The database checks everything again. */
@Component({
  imports: [
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    MatButtonModule,
  ],
  selector: 'ks-counts-dialog',
  templateUrl: './counts.dialog.html',
  styleUrl: './counts.dialog.css',
})
export class CountsDialog {
  protected readonly data = inject<CountsDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<CountsDialog>);

  protected readonly text = signal<Record<string, string>>(
    Object.fromEntries(
      this.data.fields.map((f) => [f.key, f.value == null ? '' : String(f.value)]),
    ),
  );
  protected readonly verified = signal(this.data.verified ?? false);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected set(key: string, v: string): void {
    this.text.update((t) => ({ ...t, [key]: v }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const values: Record<string, number | null> = {};
    for (const f of this.data.fields) {
      const t = this.text()[f.key].trim();
      if (t !== '' && !/^\d+$/.test(t)) {
        this.error.set(`${f.label}: whole numbers only (0, 1, 2 …).`);
        return;
      }
      values[f.key] = t === '' ? null : Number(t);
    }
    this.busy.set(true);
    const problem = await this.data.save(
      values,
      this.data.verified == null ? null : this.verified(),
    );
    this.busy.set(false);
    if (problem) this.error.set(problem);
    else this.ref.close(true);
  }
}

/** Opens the counts form; true when saved. */
export function openCounts(dialog: MatDialog, data: CountsDialogData): Promise<boolean> {
  return firstValueFrom(
    dialog.open(CountsDialog, { data, width: '560px', autoFocus: 'first-tabbable' }).afterClosed(),
  ).then((r) => r === true);
}
