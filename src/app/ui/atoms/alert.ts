import { Component, input } from '@angular/core';

/** Message box. `assertive` interrupts screen readers (errors); otherwise it is announced politely. */
@Component({
  selector: 'app-alert',
  template: `
    <div class="alert alert-soft" [class]="variant() === 'error' ? 'alert-error' : variant() === 'warning' ? 'alert-warning' : 'alert-info'"
         [attr.role]="variant() === 'error' ? 'alert' : 'status'">
      <div class="flex flex-col gap-2 items-start">
        <ng-content />
      </div>
    </div>
  `,
})
export class Alert {
  readonly variant = input<'error' | 'warning' | 'info'>('info');
}
