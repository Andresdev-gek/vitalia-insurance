import { Component, computed, inject } from '@angular/core';
import { InboxStore } from '../../application/inbox.store';
import { userMessage } from '../../domain/api-problem';
import { Alert } from '../atoms/alert';
import { SearchBox } from '../molecules/search-box';
import { RequestsTable } from '../organisms/requests-table';
import { formatNumber, siteLabel } from '../shared/format';

@Component({
  selector: 'app-inbox-page',
  imports: [Alert, SearchBox, RequestsTable],
  providers: [InboxStore],
  templateUrl: './inbox-page.html',
})
export class InboxPage {
  protected readonly store = inject(InboxStore);
  protected readonly state = this.store.state;
  protected readonly message = userMessage;
  protected readonly format = formatNumber;
  protected readonly sites = computed(() => this.state().sitesWithoutResponse.map(siteLabel).join(', '));
  protected readonly tableLabel = computed(() => `Solicitudes abiertas${this.state().query ? ` que coinciden con ${this.state().query}` : ''}`);
}
