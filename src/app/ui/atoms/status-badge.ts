import { Component, computed, input } from '@angular/core';
import type { RequestStatus } from '../../domain/authorization-request';
import { STATUS_LABEL } from '../shared/format';

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge badge-outline">{{ label() }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<RequestStatus>();
  protected readonly label = computed(() => STATUS_LABEL[this.status()]);
}
