import { Component, computed, input } from '@angular/core';
import type { Priority } from '../../domain/authorization-request';
import { PRIORITY_LABEL } from '../shared/format';

const STYLE: Record<Priority, string> = { URGENT: 'badge-error', PRIORITY: 'badge-warning', SCHEDULED: 'badge-info' };

@Component({
  selector: 'app-priority-badge',
  template: `<span class="badge badge-soft font-semibold" [class]="style()">{{ label() }}</span>`,
})
export class PriorityBadge {
  readonly priority = input.required<Priority>();
  protected readonly label = computed(() => PRIORITY_LABEL[this.priority()]);
  protected readonly style = computed(() => STYLE[this.priority()]);
}
