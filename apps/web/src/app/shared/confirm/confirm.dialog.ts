import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

export interface ConfirmData {
  title: string;
  message: string;
  confirm: string;
}

/** The one confirmation used before deleting anything (PLT-014). Cancel is the default. */
@Component({
  imports: [MatDialogModule, MatButtonModule],
  selector: 'ks-confirm',
  templateUrl: './confirm.dialog.html',
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmData>(MAT_DIALOG_DATA);
}

export function confirmAction(dialog: MatDialog, data: ConfirmData): Promise<boolean> {
  return firstValueFrom(
    dialog.open(ConfirmDialog, { data, autoFocus: 'dialog' }).afterClosed(),
  ).then((r) => r === true);
}
