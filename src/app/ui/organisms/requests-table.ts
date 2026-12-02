import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';
import { Component, computed, effect, input, output, viewChild } from '@angular/core';
import type { AuthorizationRequest } from '../../domain/authorization-request';
import { PriorityBadge } from '../atoms/priority-badge';
import { StatusBadge } from '../atoms/status-badge';
import { DeadlineCell } from '../molecules/deadline-cell';
import { injectNow, siteLabel } from '../shared/format';
import { injectMediaQuery } from '../shared/media-query';

const TABLE_ROW_REM = 5;
const CARD_ROW_REM = 13;

/**
 * Virtualized table: only the rows near the viewport exist in the DOM, so 50,000 requests cost the same
 * as 20. Rows are fixed height (a virtual-scroll requirement) and sized in rem so they follow the user's text size.
 */
@Component({
  selector: 'app-requests-table',
  imports: [ScrollingModule, PriorityBadge, StatusBadge, DeadlineCell],
  templateUrl: './requests-table.html',
})
export class RequestsTable {
  /** One slot per request; `undefined` while its page is still loading. */
  readonly rows = input.required<readonly (AuthorizationRequest | undefined)[]>();
  readonly label = input.required<string>();
  readonly rangeChange = output<{ start: number; end: number }>();

  protected readonly now = injectNow();
  protected readonly isTable = injectMediaQuery('(min-width: 64rem)');
  protected readonly rowRem = computed(() => (this.isTable() ? TABLE_ROW_REM : CARD_ROW_REM));
  protected readonly itemSize = computed(() => this.rowRem() * parseFloat(getComputedStyle(document.documentElement).fontSize));
  protected readonly site = siteLabel;
  private readonly viewport = viewChild(CdkVirtualScrollViewport);

  constructor() {
    effect((onCleanup) => {
      const subscription = this.viewport()?.renderedRangeStream.subscribe(({ start, end }) => this.rangeChange.emit({ start, end }));
      onCleanup(() => subscription?.unsubscribe());
    });
  }

  protected readonly byIndex = (index: number) => index;
}
