import { TestBed } from '@angular/core/testing';
import { StatTileComponent } from './stat-tile.component';

describe('Stat tile (shared)', () => {
  it('PLT-018 shows heading, value and detail, coloured by tone', async () => {
    const fixture = TestBed.createComponent(StatTileComponent);
    fixture.componentRef.setInput('label', 'Pod zone');
    fixture.componentRef.setInput('value', 'Good');
    fixture.componentRef.setInput('detail', 'depth gate open');
    fixture.componentRef.setInput('tone', 'neg');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h4')?.textContent).toBe('Pod zone');
    expect(el.querySelector('.v')?.textContent).toBe('Good');
    expect(el.querySelector('.d')?.textContent).toBe('depth gate open');
    expect(el.classList).toContain('neg');
  });
});
