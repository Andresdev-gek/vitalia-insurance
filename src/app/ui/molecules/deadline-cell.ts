import { Component, computed, input } from '@angular/core';
import { expiryOf, type AuthorizationRequest } from '../../domain/authorization-request';
import { formatDateTime } from '../shared/format';

/** Deadline date plus a text tag (never color alone) when the request is overdue or due soon. */
@Component({
  selector: 'app-deadline-cell',
  template: `
    <time [attr.datetime]="request().deadline">{{ formatted() }}</time>
    @switch (expiry()) {
      @case ('OVERDUE') { <span class="badge badge-error ml-1">Vencida</span> }
      @case ('DUE_SOON') { <span class="badge badge-warning ml-1">Por vencer</span> }
    }
  `,
})
export class DeadlineCell {
  readonly request = input.required<Pick<AuthorizationRequest, 'deadline' | 'priority'>>();
  readonly now = input.required<Date>();
  protected readonly formatted = computed(() => formatDateTime(this.request().deadline));
  protected readonly expiry = computed(() => expiryOf(this.request(), this.now()));
}
