import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { type } from '../../testing/fake-session';
import { FormDialog, FormDialogData } from './form.dialog';

describe('Form dialog (NFR-06, PLT-018)', () => {
  async function render(data: Partial<FormDialogData>) {
    const close = vi.fn();
    const save = vi.fn(async (): Promise<string | null> => null);
    TestBed.configureTestingModule({
      imports: [FormDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { title: 'Test', fields: [], save, ...data } },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(FormDialog);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    return { el, close, save, submit, fixture };
  }

  it('PLT-018 NFR-06 reads amounts typed as 25k or 1.2L', async () => {
    const { el, save, close, submit } = await render({
      fields: [{ key: 'fixed', label: 'Fixed', kind: 'money', value: null }],
    });
    type(el.querySelector('input[name="fixed"]')!, '1.2L');
    await submit();
    expect(save).toHaveBeenCalledWith({ fixed: 120000 });
    expect(close).toHaveBeenCalledWith(true);
  });

  it('PLT-018 refuses a count that is not a whole number, and does not save', async () => {
    const { el, save, submit, fixture } = await render({
      fields: [{ key: 'rented', label: 'Rented', kind: 'count', value: null }],
    });
    type(el.querySelector('input[name="rented"]')!, '2.5');
    await submit();
    fixture.detectChanges();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Rented: whole numbers only');
  });

  it('PLT-020 a required field left blank is refused', async () => {
    const { el, save, submit, fixture } = await render({
      fields: [{ key: 'name', label: 'Name', kind: 'text', value: null, required: true }],
    });
    await submit();
    fixture.detectChanges();
    expect(save).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Name: fill this in.');
  });

  it('PLT-020 shows the error the save returns and stays open', async () => {
    const { el, close, submit, fixture } = await render({
      fields: [],
      save: async () => 'Dec-2026 is locked. Ask an admin to unlock it.',
    });
    await submit();
    fixture.detectChanges();
    expect(close).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Dec-2026 is locked');
  });
});
