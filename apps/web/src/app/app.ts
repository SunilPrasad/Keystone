import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { workingDaysInMonth } from '@keystone/rules';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  // Temporary: proves the app can use the rules package. Replaced by the shell in the next step.
  protected readonly decemberWorkingDays = workingDaysInMonth('2026-12-01', [2]);
}
